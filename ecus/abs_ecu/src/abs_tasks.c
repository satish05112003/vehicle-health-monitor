#include "abs_ecu.h"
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

                uint8_t data[1] = { ECU_NODE_ABS };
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

        AbsSensorState_t state;
        state.fl_speed = abs_sensor_read_wheel_speed_fl();
        state.fr_speed = abs_sensor_read_wheel_speed_fr();
        state.rl_speed = abs_sensor_read_wheel_speed_rl();
        state.rr_speed = abs_sensor_read_wheel_speed_rr();
        state.modulator_status = abs_sensor_read_modulator_status();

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

        AbsSensorState_t state;
        if (ring_buffer_peek(&xSensorDataQueue, &state)) {
            uint8_t fault_mask = ABS_OK;

            /* Check abnormal speed or range out of bounds */
            if (state.fl_speed < 0.0f || state.fl_speed > 350.0f) {
                fault_mask |= ABS_SENSOR_FL_FAULT;
            }
            if (state.fr_speed < 0.0f || state.fr_speed > 350.0f) {
                fault_mask |= ABS_SENSOR_FR_FAULT;
            }
            if (state.rl_speed < 0.0f || state.rl_speed > 350.0f) {
                fault_mask |= ABS_SENSOR_RL_FAULT;
            }
            if (state.rr_speed < 0.0f || state.rr_speed > 350.0f) {
                fault_mask |= ABS_SENSOR_RR_FAULT;
            }

            /* Check pump modulator status */
            if (state.modulator_status == 1) {
                fault_mask |= ABS_PUMP_FAULT;
            }

            abs_ecu_process_faults(fault_mask);
        }
    }
    return NULL;
}

void *vCANTransmitTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 100000000}; /* 100ms period */

    while (1) {
        nanosleep(&ts, NULL);

        if (g_shared_faults && g_shared_faults->abs_silence) {
            continue;
        }

        AbsStatusFrame_t frame;
        pthread_mutex_lock(&g_sensor_mutex);
        frame.wheel_speed_fl_kph_x10 = (uint16_t)(g_sensor_data.fl_speed * 10.0f);
        frame.wheel_speed_fr_kph_x10 = (uint16_t)(g_sensor_data.fr_speed * 10.0f);
        frame.abs_active = g_sensor_data.modulator_status;
        pthread_mutex_unlock(&g_sensor_mutex);

        uint8_t fault_mask = 0;
        EcuState_t state = ecu_get_current_state();
        if (state == ECU_STATE_WARNING) {
            fault_mask = 0x01;
        } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
            fault_mask = 0x02;
        }
        frame.abs_sensor_fault_mask = fault_mask;

        frame.crc16 = 0;
        frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(AbsStatusFrame_t) - 2);

        can_send_frame(g_can_sock, CAN_ID_ABS_STATUS, (const uint8_t *)&frame, sizeof(AbsStatusFrame_t));

        uint8_t hb_data[1] = { (uint8_t)state };
        can_send_frame(g_can_sock, CAN_ID_ABS_HEARTBEAT, hb_data, 1);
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
                AbsStatusFrame_t frame;
                pthread_mutex_lock(&g_sensor_mutex);
                frame.wheel_speed_fl_kph_x10 = (uint16_t)(g_sensor_data.fl_speed * 10.0f);
                frame.wheel_speed_fr_kph_x10 = (uint16_t)(g_sensor_data.fr_speed * 10.0f);
                frame.abs_active = g_sensor_data.modulator_status;
                pthread_mutex_unlock(&g_sensor_mutex);

                uint8_t fault_mask = 0;
                EcuState_t state = ecu_get_current_state();
                if (state == ECU_STATE_WARNING) {
                    fault_mask = 0x01;
                } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
                    fault_mask = 0x02;
                }
                frame.abs_sensor_fault_mask = fault_mask;

                frame.crc16 = 0;
                frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(AbsStatusFrame_t) - 2);

                can_send_frame(g_can_sock, CAN_ID_ABS_STATUS, (const uint8_t *)&frame, sizeof(AbsStatusFrame_t));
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

    float fl = abs_sensor_read_wheel_speed_fl();
    float fr = abs_sensor_read_wheel_speed_fr();

    if (fl >= 0.0f && fl <= 350.0f && fr >= 0.0f && fr <= 350.0f) {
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
        AbsSensorState_t data = g_sensor_data;
        pthread_mutex_unlock(&g_sensor_mutex);

        LOG_INFO("State: %s | FL: %.1f kph | FR: %.1f kph | RL: %.1f kph | RR: %.1f kph | Modulator: %u",
                 ecu_state_to_string(ecu_get_current_state()),
                 data.fl_speed,
                 data.fr_speed,
                 data.rl_speed,
                 data.rr_speed,
                 data.modulator_status);
    }
    return NULL;
}
