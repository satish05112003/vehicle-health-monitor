#include "airbag_ecu.h"
#include <stdio.h>

int g_can_sock = -1;
RingBuffer_t xSensorDataQueue;
AirbagSensorState_t g_sensor_data;
pthread_mutex_t g_sensor_mutex = PTHREAD_MUTEX_INITIALIZER;
UdsServerInstance_t g_uds_server;

void airbag_ecu_process_faults(uint8_t fault_mask) {
    if (fault_mask == SRS_OK) {
        EcuState_t curr = ecu_get_current_state();
        if (curr == ECU_STATE_WARNING || curr == ECU_STATE_CRITICAL) {
            ecu_state_machine_trigger(EVENT_FAULT_CLEARED);
        }
    } else {
        if (fault_mask & SRS_SQUIB_OPEN) {
            pthread_mutex_lock(&g_sensor_mutex);
            bool sq0_open = g_sensor_data.squibs[0].circuit_open;
            bool sq1_open = g_sensor_data.squibs[1].circuit_open;
            pthread_mutex_unlock(&g_sensor_mutex);

            if (sq0_open) {
                dtc_store(ECU_NODE_AIRBAG, DTC_B0001, DTC_CONFIRMED);
            }
            if (sq1_open) {
                dtc_store(ECU_NODE_AIRBAG, DTC_B0002, DTC_CONFIRMED);
            }
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & SRS_SQUIB_SHORT) {
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & SRS_ACCEL_FAULT) {
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
    }
}

int airbag_sensor_get_uds_data(uint8_t *buf, int max_len) {
    pthread_mutex_lock(&g_sensor_mutex);
    uint16_t res_x100 = (uint16_t)(g_sensor_data.squibs[0].resistance_ohm * 100.0f);
    uint8_t seats = g_sensor_data.seatbelts;
    pthread_mutex_unlock(&g_sensor_mutex);

    if (max_len >= 3) {
        buf[0] = (uint8_t)((res_x100 >> 8) & 0xFF);
        buf[1] = (uint8_t)(res_x100 & 0xFF);
        buf[2] = seats;
        return 3;
    }
    return 0;
}

void airbag_ecu_reset(void) {
    ecu_state_machine_trigger(EVENT_RESET);
    ecu_state_machine_trigger(EVENT_POWER_ON);
}
