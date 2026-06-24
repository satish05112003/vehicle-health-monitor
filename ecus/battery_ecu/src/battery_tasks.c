#include "battery_ecu.h"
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

                uint8_t data[1] = { ECU_NODE_BATTERY };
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

        /* Update SOC estimation (dt = 20ms = 0.02s) */
        battery_sensor_update_soc(0.02f);

        BatterySensorState_t state;
        state.voltage = battery_sensor_read_voltage();
        state.current = battery_sensor_read_current();
        state.temperature = battery_sensor_read_temperature();
        state.soc = (float)battery_sensor_read_soc();
        state.resistance = battery_sensor_read_resistance();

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

        BatterySensorState_t state;
        if (ring_buffer_peek(&xSensorDataQueue, &state)) {
            uint8_t fault_mask = BATTERY_OK;

            /* Voltage low (< 11.0V) */
            if (state.voltage < 11.0f) {
                fault_mask |= BATTERY_VOLTAGE_LOW;
            }

            /* Voltage high (> 14.8V) */
            if (state.voltage > 14.8f) {
                fault_mask |= BATTERY_VOLTAGE_HIGH;
            }

            /* Temp high (> 60.0 C) */
            if (state.temperature > 60.0f) {
                fault_mask |= BATTERY_TEMP_HIGH;
            }

            /* SOC critical (< 10%) */
            if (state.soc < 10.0f) {
                fault_mask |= BATTERY_SOC_CRITICAL;
            }

            battery_ecu_process_faults(fault_mask);
        }
    }
    return NULL;
}

void *vCANTransmitTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 100000000}; /* 100ms period */

    while (1) {
        nanosleep(&ts, NULL);

        if (g_shared_faults && g_shared_faults->battery_silence) {
            continue;
        }

        BatteryStatusFrame_t frame;
        pthread_mutex_lock(&g_sensor_mutex);
        frame.voltage_mv = (uint16_t)(g_sensor_data.voltage * 1000.0f);
        frame.current_a_x10 = (int16_t)(g_sensor_data.current * 10.0f);
        frame.soc_pct = (uint8_t)g_sensor_data.soc;

        int temp_offset = (int)g_sensor_data.temperature + 40;
        if (temp_offset < 0) temp_offset = 0;
        if (temp_offset > 255) temp_offset = 255;
        frame.temp_offset = (uint8_t)temp_offset;

        frame.internal_resistance_mohm = g_sensor_data.resistance;
        pthread_mutex_unlock(&g_sensor_mutex);

        uint8_t fault_mask = 0;
        EcuState_t state = ecu_get_current_state();
        if (state == ECU_STATE_WARNING) {
            fault_mask = 0x01;
        } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
            fault_mask = 0x02;
        }
        frame.fault_flags = fault_mask;

        /* Battery frame does NOT have crc16 field as per requirements! 
           Let's send it directly */
        can_send_frame(g_can_sock, CAN_ID_BATTERY_STATUS, (const uint8_t *)&frame, sizeof(BatteryStatusFrame_t));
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
                BatteryStatusFrame_t frame;
                pthread_mutex_lock(&g_sensor_mutex);
                frame.voltage_mv = (uint16_t)(g_sensor_data.voltage * 1000.0f);
                frame.current_a_x10 = (int16_t)(g_sensor_data.current * 10.0f);
                frame.soc_pct = (uint8_t)g_sensor_data.soc;
                int temp_offset = (int)g_sensor_data.temperature + 40;
                if (temp_offset < 0) temp_offset = 0;
                if (temp_offset > 255) temp_offset = 255;
                frame.temp_offset = (uint8_t)temp_offset;
                frame.internal_resistance_mohm = g_sensor_data.resistance;
                pthread_mutex_unlock(&g_sensor_mutex);

                uint8_t fault_mask = 0;
                EcuState_t state = ecu_get_current_state();
                if (state == ECU_STATE_WARNING) {
                    fault_mask = 0x01;
                } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
                    fault_mask = 0x02;
                }
                frame.fault_flags = fault_mask;

                can_send_frame(g_can_sock, CAN_ID_BATTERY_STATUS, (const uint8_t *)&frame, sizeof(BatteryStatusFrame_t));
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

    float volt = battery_sensor_read_voltage();
    float temp = battery_sensor_read_temperature();

    if (volt >= 0.0f && volt <= 20.0f && temp >= -40.0f && temp <= 85.0f) {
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
        BatterySensorState_t data = g_sensor_data;
        pthread_mutex_unlock(&g_sensor_mutex);

        LOG_INFO("State: %s | Volt: %.2f V | Current: %.1f A | SOC: %.1f%% | Temp: %.1f C | Resistance: %u mOhm",
                 ecu_state_to_string(ecu_get_current_state()),
                 data.voltage,
                 data.current,
                 data.soc,
                 data.temperature,
                 data.resistance);
    }
    return NULL;
}
