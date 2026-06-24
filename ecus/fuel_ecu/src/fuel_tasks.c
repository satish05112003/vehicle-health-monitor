#include "fuel_ecu.h"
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
                LOG_ERROR("Watchdog: Sensor task stalled! Entering SAFE_STATE.");
                ecu_state_machine_trigger(EVENT_WATCHDOG_TIMEOUT);

                uint8_t data[1] = { ECU_NODE_FUEL };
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

        FuelSensorState_t state;
        state.level = fuel_sensor_read_level();
        state.rail_pressure = fuel_sensor_read_rail_pressure();
        state.pump_current = fuel_sensor_read_pump_current();
        state.temperature = fuel_sensor_read_temperature();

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

    while (1) {
        nanosleep(&ts, NULL);

        FuelSensorState_t state;
        if (ring_buffer_peek(&xSensorDataQueue, &state)) {
            uint8_t fault_mask = FUEL_OK;

            /* Check level critical (< 5%) */
            if (state.level < 5.0f) {
                fault_mask |= FUEL_LEVEL_CRITICAL;
            }

            /* Check rail pressure low (< 200 kPa) */
            if (state.rail_pressure < 200.0f) {
                fault_mask |= FUEL_PRESSURE_LOW;
            }

            /* Check pump current fault */
            if (state.pump_current > 12.0f || state.pump_current < 2.0f) {
                fault_mask |= FUEL_PUMP_FAULT;
            }

            fuel_ecu_process_faults(fault_mask);
        }
    }
    return NULL;
}

void *vCANTransmitTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 100000000}; /* 100ms period */

    while (1) {
        nanosleep(&ts, NULL);

        if (g_shared_faults && g_shared_faults->fuel_silence) {
            continue;
        }

        FuelStatusFrame_t frame;
        pthread_mutex_lock(&g_sensor_mutex);
        frame.level_pct = (uint8_t)g_sensor_data.level;
        frame.rail_pressure_kpa = (uint16_t)g_sensor_data.rail_pressure;
        
        int curr_x10 = (int)(g_sensor_data.pump_current * 10.0f);
        if (curr_x10 < 0) curr_x10 = 0;
        if (curr_x10 > 255) curr_x10 = 255;
        frame.pump_current_x10 = (uint8_t)curr_x10;

        int temp_offset = (int)g_sensor_data.temperature + 40;
        if (temp_offset < 0) temp_offset = 0;
        if (temp_offset > 255) temp_offset = 255;
        frame.fuel_temp_offset = (uint8_t)temp_offset;
        pthread_mutex_unlock(&g_sensor_mutex);

        uint8_t fault_mask = 0;
        EcuState_t state = ecu_get_current_state();
        if (state == ECU_STATE_WARNING) {
            fault_mask = 0x01;
        } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
            fault_mask = 0x02;
        }
        frame.fault_code = fault_mask;

        frame.crc16 = 0;
        frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(FuelStatusFrame_t) - 2);

        can_send_frame(g_can_sock, CAN_ID_FUEL_STATUS, (const uint8_t *)&frame, sizeof(FuelStatusFrame_t));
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
                FuelStatusFrame_t frame;
                pthread_mutex_lock(&g_sensor_mutex);
                frame.level_pct = (uint8_t)g_sensor_data.level;
                frame.rail_pressure_kpa = (uint16_t)g_sensor_data.rail_pressure;
                int curr_x10 = (int)(g_sensor_data.pump_current * 10.0f);
                if (curr_x10 < 0) curr_x10 = 0;
                if (curr_x10 > 255) curr_x10 = 255;
                frame.pump_current_x10 = (uint8_t)curr_x10;
                int temp_offset = (int)g_sensor_data.temperature + 40;
                if (temp_offset < 0) temp_offset = 0;
                if (temp_offset > 255) temp_offset = 255;
                frame.fuel_temp_offset = (uint8_t)temp_offset;
                pthread_mutex_unlock(&g_sensor_mutex);

                uint8_t fault_mask = 0;
                EcuState_t state = ecu_get_current_state();
                if (state == ECU_STATE_WARNING) {
                    fault_mask = 0x01;
                } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
                    fault_mask = 0x02;
                }
                frame.fault_code = fault_mask;

                frame.crc16 = 0;
                frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(FuelStatusFrame_t) - 2);

                can_send_frame(g_can_sock, CAN_ID_FUEL_STATUS, (const uint8_t *)&frame, sizeof(FuelStatusFrame_t));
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

    float level = fuel_sensor_read_level();
    float press = fuel_sensor_read_rail_pressure();

    if (level >= 0.0f && level <= 100.0f && press >= 0.0f && press <= 500.0f) {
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
        FuelSensorState_t data = g_sensor_data;
        pthread_mutex_unlock(&g_sensor_mutex);

        LOG_INFO("State: %s | Level: %.1f%% | Pressure: %.1f kPa | Pump Current: %.2f A | Temp: %.1f C",
                 ecu_state_to_string(ecu_get_current_state()),
                 data.level,
                 data.rail_pressure,
                 data.pump_current,
                 data.temperature);
    }
    return NULL;
}
