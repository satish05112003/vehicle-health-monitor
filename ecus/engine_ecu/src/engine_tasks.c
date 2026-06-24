#include "engine_ecu.h"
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

                uint8_t data[1] = { ECU_NODE_ENGINE };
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

        EngineSensorState_t state;
        state.rpm = engine_sensor_read_rpm();
        state.coolant_temp = engine_sensor_read_coolant_temp();
        state.oil_pressure = engine_sensor_read_oil_pressure();
        state.maf = engine_sensor_read_maf();
        state.lambda = engine_sensor_read_lambda();
        state.throttle = engine_sensor_read_throttle();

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

        EngineSensorState_t state;
        if (ring_buffer_peek(&xSensorDataQueue, &state)) {
            uint8_t fault_mask = ENGINE_OK;

            /* Check engine coolant temperature overheat */
            if (state.coolant_temp > 110.0f) {
                fault_mask |= ENGINE_OVERHEAT;
            }

            /* Check oil pressure low */
            if (state.oil_pressure < 1.5f) {
                fault_mask |= ENGINE_OIL_LOW;
            }

            /* Check sensor bounds */
            if (state.rpm < 0.0f || state.rpm > 9000.0f ||
                state.coolant_temp < -40.0f || state.coolant_temp > 215.0f ||
                state.oil_pressure < 0.0f || state.oil_pressure > 12.0f ||
                state.throttle < 0.0f || state.throttle > 100.0f) {
                fault_mask |= ENGINE_SENSOR_FAULT;
            }

            engine_ecu_process_faults(fault_mask);
        }
    }
    return NULL;
}

void *vCANTransmitTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 100000000}; /* 100ms period */

    while (1) {
        nanosleep(&ts, NULL);

        if (g_shared_faults && g_shared_faults->engine_silence) {
            continue;
        }

        EngineStatusFrame_t frame;
        pthread_mutex_lock(&g_sensor_mutex);
        /* RPM is scaled by 10 */
        frame.rpm_x10 = (uint16_t)(g_sensor_data.rpm * 10.0f);
        
        /* Coolant temperature offset actual = value - 40 -> value = actual + 40 */
        int temp_offset = (int)g_sensor_data.coolant_temp + 40;
        if (temp_offset < 0) temp_offset = 0;
        if (temp_offset > 255) temp_offset = 255;
        frame.coolant_temp_offset = (uint8_t)temp_offset;

        /* Oil pressure is scaled by 10 */
        int oil_x10 = (int)(g_sensor_data.oil_pressure * 10.0f);
        if (oil_x10 < 0) oil_x10 = 0;
        if (oil_x10 > 255) oil_x10 = 255;
        frame.oil_pressure_x10 = (uint8_t)oil_x10;

        frame.throttle_pct = (uint8_t)g_sensor_data.throttle;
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
        frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(EngineStatusFrame_t) - 2);

        can_send_frame(g_can_sock, CAN_ID_ENGINE_STATUS, (const uint8_t *)&frame, sizeof(EngineStatusFrame_t));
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
                EngineStatusFrame_t frame;
                pthread_mutex_lock(&g_sensor_mutex);
                frame.rpm_x10 = (uint16_t)(g_sensor_data.rpm * 10.0f);
                int temp_offset = (int)g_sensor_data.coolant_temp + 40;
                if (temp_offset < 0) temp_offset = 0;
                if (temp_offset > 255) temp_offset = 255;
                frame.coolant_temp_offset = (uint8_t)temp_offset;
                int oil_x10 = (int)(g_sensor_data.oil_pressure * 10.0f);
                if (oil_x10 < 0) oil_x10 = 0;
                if (oil_x10 > 255) oil_x10 = 255;
                frame.oil_pressure_x10 = (uint8_t)oil_x10;
                frame.throttle_pct = (uint8_t)g_sensor_data.throttle;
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
                frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(EngineStatusFrame_t) - 2);

                can_send_frame(g_can_sock, CAN_ID_ENGINE_STATUS, (const uint8_t *)&frame, sizeof(EngineStatusFrame_t));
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

    float coolant = engine_sensor_read_coolant_temp();
    float oil = engine_sensor_read_oil_pressure();

    if (coolant >= -40.0f && coolant <= 215.0f && oil >= 0.0f && oil <= 10.0f) {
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
        EngineSensorState_t data = g_sensor_data;
        pthread_mutex_unlock(&g_sensor_mutex);

        LOG_INFO("State: %s | RPM: %.1f | Coolant: %.1f C | Oil: %.1f bar | MAF: %.1f g/s | Lambda: %.2f | Throttle: %.1f%%",
                 ecu_state_to_string(ecu_get_current_state()),
                 data.rpm,
                 data.coolant_temp,
                 data.oil_pressure,
                 data.maf,
                 data.lambda,
                 data.throttle);
    }
    return NULL;
}
