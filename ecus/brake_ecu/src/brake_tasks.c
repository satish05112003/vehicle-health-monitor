#include "brake_ecu.h"
#include <stdio.h>
#include <unistd.h>
#include <time.h>
#include <stdbool.h>

static struct timespec g_sensor_task_last_kick;
static pthread_mutex_t g_kick_mutex = PTHREAD_MUTEX_INITIALIZER;

static void kick_sensor_watchdog(void) {
    pthread_mutex_lock(&g_kick_mutex);
    clock_gettime(CLOCK_MONOTONIC, &g_sensor_task_last_kick);
    pthread_mutex_unlock(&g_kick_mutex);
}

static bool check_sensor_watchdog(void) {
    pthread_mutex_lock(&g_kick_mutex);
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    double elapsed = (now.tv_sec - g_sensor_task_last_kick.tv_sec) * 1000.0 +
                     (now.tv_nsec - g_sensor_task_last_kick.tv_nsec) / 1000000.0;
    pthread_mutex_unlock(&g_kick_mutex);
    return (elapsed < 50.0);
}

void *vWatchdogTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 10000000}; /* 10ms check period */

    kick_sensor_watchdog();

    while (1) {
        nanosleep(&ts, NULL);

        EcuState_t state = ecu_get_current_state();
        if (state == ECU_STATE_OPERATIONAL ||
            state == ECU_STATE_WARNING ||
            state == ECU_STATE_CRITICAL) {

            if (!check_sensor_watchdog()) {
                LOG_ERROR("Watchdog: Sensor task stalled! Transitioning to SAFE_STATE.");
                ecu_state_machine_trigger(EVENT_WATCHDOG_TIMEOUT);

                uint8_t data[1] = { ECU_NODE_BRAKE };
                can_send_frame(g_can_sock, CAN_ID_WATCHDOG_BROADCAST, data, 1);
            }
        }
    }
    return NULL;
}

void *vSensorReadTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 20000000}; /* 20ms period */

    while (1) {
        nanosleep(&ts, NULL);

        BrakeSensorState_t state;
        state.pressure = brake_sensor_read_pressure();
        state.fluid_level = brake_sensor_read_fluid_level();
        state.pad_wear = brake_sensor_read_pad_wear();
        state.pedal_position = brake_sensor_read_pedal_pos();
        state.temperature = brake_sensor_read_temperature();

        pthread_mutex_lock(&g_sensor_mutex);
        g_sensor_data = state;
        pthread_mutex_unlock(&g_sensor_mutex);

        ring_buffer_push(&xSensorDataQueue, &state);
        kick_sensor_watchdog();
    }
    return NULL;
}

void *vFaultDetectionTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 50000000}; /* 50ms period */

    float fluid_history[100];
    int fluid_idx = 0;
    bool history_filled = false;

    for (int i = 0; i < 100; i++) {
        fluid_history[i] = 95.0f;
    }

    while (1) {
        nanosleep(&ts, NULL);

        BrakeSensorState_t state;
        if (ring_buffer_peek(&xSensorDataQueue, &state)) {
            uint8_t fault_mask = BRAKE_OK;

            /* Rule 1: pressure < 80.0 bar */
            if (state.pressure < BRAKE_PRESSURE_MIN_BAR) {
                fault_mask |= BRAKE_PRESSURE_LOW;
            }

            /* Store fluid level in sliding window history */
            float old_fluid = fluid_history[fluid_idx];
            fluid_history[fluid_idx] = state.fluid_level;
            fluid_idx = (fluid_idx + 1) % 100;
            if (fluid_idx == 0) {
                history_filled = true;
            }

            /* Rule 2: fluid drop rate > 5% per minute, active for 5s (0.417% drop in 5s) */
            if (history_filled) {
                if (old_fluid - state.fluid_level > 0.417f) {
                    fault_mask |= BRAKE_FLUID_LEAK;
                }
            }

            /* Rule 3: pad wear > 85% */
            if (state.pad_wear > BRAKE_PAD_CRITICAL_PCT) {
                fault_mask |= BRAKE_PAD_WORN;
            }

            /* ADC sensor check */
            if (state.pressure < 0.0f || state.pressure > 300.0f ||
                state.fluid_level < 0.0f || state.fluid_level > 110.0f) {
                fault_mask |= BRAKE_SENSOR_FAULT;
            }

            brake_ecu_process_faults(fault_mask);
        }
    }
    return NULL;
}

void *vCANTransmitTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 100000000}; /* 100ms period */

    while (1) {
        nanosleep(&ts, NULL);

        /* Handle silent mode fault override */
        if (g_shared_faults && g_shared_faults->brake_silence) {
            continue;
        }

        BrakeStatusFrame_t frame;
        pthread_mutex_lock(&g_sensor_mutex);
        frame.brake_pressure_bar_x10 = (uint16_t)(g_sensor_data.pressure * 10.0f);
        frame.fluid_level_pct = (uint8_t)g_sensor_data.fluid_level;
        frame.pad_wear_pct = (uint8_t)g_sensor_data.pad_wear;

        int temp_offset = (int)g_sensor_data.temperature + 40;
        if (temp_offset < 0) temp_offset = 0;
        if (temp_offset > 255) temp_offset = 255;
        frame.brake_temp_offset = (uint8_t)temp_offset;
        pthread_mutex_unlock(&g_sensor_mutex);

        uint8_t fault_mask = 0;
        EcuState_t state = ecu_get_current_state();
        if (state == ECU_STATE_WARNING) {
            fault_mask = 0x01;
        } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
            fault_mask = 0x02;
        }
        frame.fault_code_bitmask = fault_mask;

        frame.crc16 = 0;
        frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(BrakeStatusFrame_t) - 2);

        can_send_frame(g_can_sock, CAN_ID_BRAKE_STATUS, (const uint8_t *)&frame, sizeof(BrakeStatusFrame_t));

        uint8_t hb_data[1] = { (uint8_t)state };
        can_send_frame(g_can_sock, CAN_ID_BRAKE_HEARTBEAT, hb_data, 1);
    }
    return NULL;
}

void *vCANReceiveTask(void *arg) {
    (void)arg;
    struct can_frame rx_frame;

    while (1) {
        int ret = can_recv_frame(g_can_sock, &rx_frame, 50);
        if (ret > 0) {
            if (rx_frame.can_id == CAN_ID_HEALTH_REQUEST) {
                BrakeStatusFrame_t frame;
                pthread_mutex_lock(&g_sensor_mutex);
                frame.brake_pressure_bar_x10 = (uint16_t)(g_sensor_data.pressure * 10.0f);
                frame.fluid_level_pct = (uint8_t)g_sensor_data.fluid_level;
                frame.pad_wear_pct = (uint8_t)g_sensor_data.pad_wear;
                int temp_offset = (int)g_sensor_data.temperature + 40;
                if (temp_offset < 0) temp_offset = 0;
                if (temp_offset > 255) temp_offset = 255;
                frame.brake_temp_offset = (uint8_t)temp_offset;
                pthread_mutex_unlock(&g_sensor_mutex);

                uint8_t fault_mask = 0;
                EcuState_t state = ecu_get_current_state();
                if (state == ECU_STATE_WARNING) {
                    fault_mask = 0x01;
                } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
                    fault_mask = 0x02;
                }
                frame.fault_code_bitmask = fault_mask;

                frame.crc16 = 0;
                frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(BrakeStatusFrame_t) - 2);

                can_send_frame(g_can_sock, CAN_ID_BRAKE_STATUS, (const uint8_t *)&frame, sizeof(BrakeStatusFrame_t));
            } else if (rx_frame.can_id == CAN_ID_UDS_REQUEST) {
                uds_server_process_frame(&g_uds_server, g_can_sock, &rx_frame);
            }
        }
        uds_server_tick(&g_uds_server);
    }
    return NULL;
}

void *vSelfTestTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 500000000}; /* 500ms self-test */
    nanosleep(&ts, NULL);

    float press = brake_sensor_read_pressure();
    float fluid = brake_sensor_read_fluid_level();

    if (press >= 0.0f && press <= 300.0f && fluid >= 0.0f && fluid <= 100.0f) {
        ecu_state_machine_trigger(EVENT_SELF_TEST_PASS);
    } else {
        ecu_state_machine_trigger(EVENT_SELF_TEST_FAIL);
    }
    return NULL;
}

void *vLoggingTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 500000000}; /* 500ms period */

    while (1) {
        nanosleep(&ts, NULL);

        pthread_mutex_lock(&g_sensor_mutex);
        BrakeSensorState_t data = g_sensor_data;
        pthread_mutex_unlock(&g_sensor_mutex);

        LOG_INFO("State: %s | Press: %.1f bar | Fluid: %.1f%% | Wear: %.1f%% | Temp: %.1f C",
                 ecu_state_to_string(ecu_get_current_state()),
                 data.pressure,
                 data.fluid_level,
                 data.pad_wear,
                 data.temperature);
    }
    return NULL;
}
