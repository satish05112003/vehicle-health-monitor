#include "airbag_ecu.h"
#include <stdio.h>
#include <unistd.h>
#include <time.h>
#include <stdbool.h>
#include <math.h>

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

                uint8_t data[1] = { ECU_NODE_AIRBAG };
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

        AirbagSensorState_t state;
        airbag_sensor_read_accel(&state.accel_x, &state.accel_y, &state.accel_z);
        state.seatbelts = airbag_sensor_read_seatbelts();
        state.doors = airbag_sensor_read_doors();

        for (int i = 0; i < 8; i++) {
            state.squibs[i] = airbag_sensor_read_squib((uint8_t)i);
        }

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

        AirbagSensorState_t state;
        if (ring_buffer_peek(&xSensorDataQueue, &state)) {
            uint8_t fault_mask = SRS_OK;

            /* Check squibs */
            for (int i = 0; i < 8; i++) {
                if (state.squibs[i].circuit_open || state.squibs[i].resistance_ohm > SQUIB_OPEN_OHM) {
                    fault_mask |= SRS_SQUIB_OPEN;
                }
                if (state.squibs[i].circuit_short || state.squibs[i].resistance_ohm < SQUIB_MIN_OHM) {
                    fault_mask |= SRS_SQUIB_SHORT;
                }
            }

            /* Check accelerometer range */
            if (fabs(state.accel_x) > 5.0f || fabs(state.accel_y) > 5.0f || fabs(state.accel_z) > 5.0f) {
                fault_mask |= SRS_ACCEL_FAULT;
            }

            airbag_ecu_process_faults(fault_mask);
        }
    }
    return NULL;
}

void *vCANTransmitTask(void *arg) {
    (void)arg;
    struct timespec ts = {0, 100000000}; /* 100ms period */

    while (1) {
        nanosleep(&ts, NULL);

        if (g_shared_faults && g_shared_faults->airbag_silence) {
            continue;
        }

        AirbagStatusFrame_t frame;
        pthread_mutex_lock(&g_sensor_mutex);
        frame.airbag_connected_mask = 0xFF; /* default all connected */
        
        /* If driver airbag open fault is active, clear bit 0 */
        bool sq0_open = g_sensor_data.squibs[0].circuit_open;
        if (sq0_open) {
            frame.airbag_connected_mask = 0xFE;
        }

        frame.seatbelt_buckled_mask = g_sensor_data.seatbelts;
        frame.door_closed_mask = g_sensor_data.doors;
        frame.squib_resistance_x100 = (uint16_t)(g_sensor_data.squibs[0].resistance_ohm * 100.0f);
        pthread_mutex_unlock(&g_sensor_mutex);

        uint8_t fault_mask = 0;
        EcuState_t state = ecu_get_current_state();
        if (state == ECU_STATE_WARNING) {
            fault_mask = 0x01;
        } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
            fault_mask = 0x02;
        }
        frame.srs_fault_code = fault_mask;

        frame.crc16 = 0;
        frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(AirbagStatusFrame_t) - 2);

        can_send_frame(g_can_sock, CAN_ID_AIRBAG_STATUS, (const uint8_t *)&frame, sizeof(AirbagStatusFrame_t));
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
                AirbagStatusFrame_t frame;
                pthread_mutex_lock(&g_sensor_mutex);
                frame.airbag_connected_mask = 0xFF;
                bool sq0_open = g_sensor_data.squibs[0].circuit_open;
                if (sq0_open) {
                    frame.airbag_connected_mask = 0xFE;
                }
                frame.seatbelt_buckled_mask = g_sensor_data.seatbelts;
                frame.door_closed_mask = g_sensor_data.doors;
                frame.squib_resistance_x100 = (uint16_t)(g_sensor_data.squibs[0].resistance_ohm * 100.0f);
                pthread_mutex_unlock(&g_sensor_mutex);

                uint8_t fault_mask = 0;
                EcuState_t state = ecu_get_current_state();
                if (state == ECU_STATE_WARNING) {
                    fault_mask = 0x01;
                } else if (state == ECU_STATE_CRITICAL || state == ECU_STATE_SAFE_STATE) {
                    fault_mask = 0x02;
                }
                frame.srs_fault_code = fault_mask;

                frame.crc16 = 0;
                frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(AirbagStatusFrame_t) - 2);

                can_send_frame(g_can_sock, CAN_ID_AIRBAG_STATUS, (const uint8_t *)&frame, sizeof(AirbagStatusFrame_t));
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

    SquibStatus_t sq0 = airbag_sensor_read_squib(0);
    SquibStatus_t sq1 = airbag_sensor_read_squib(1);

    if (sq0.resistance_ohm >= SQUIB_MIN_OHM && sq0.resistance_ohm <= SQUIB_MAX_OHM &&
        sq1.resistance_ohm >= SQUIB_MIN_OHM && sq1.resistance_ohm <= SQUIB_MAX_OHM) {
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
        AirbagSensorState_t data = g_sensor_data;
        pthread_mutex_unlock(&g_sensor_mutex);

        LOG_INFO("State: %s | Squib 0: %.2f ohm | Accel: (%.2f, %.2f, %.2f) G | Seatbelts: 0x%02X | Doors: 0x%02X",
                 ecu_state_to_string(ecu_get_current_state()),
                 data.squibs[0].resistance_ohm,
                 data.accel_x,
                 data.accel_y,
                 data.accel_z,
                 data.seatbelts,
                 data.doors);
    }
    return NULL;
}
