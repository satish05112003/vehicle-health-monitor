#include "abs_ecu.h"
#include <stdio.h>

int g_can_sock = -1;
RingBuffer_t xSensorDataQueue;
AbsSensorState_t g_sensor_data;
pthread_mutex_t g_sensor_mutex = PTHREAD_MUTEX_INITIALIZER;
UdsServerInstance_t g_uds_server;

void abs_ecu_process_faults(uint8_t fault_mask) {
    if (fault_mask == ABS_OK) {
        EcuState_t curr = ecu_get_current_state();
        if (curr == ECU_STATE_WARNING || curr == ECU_STATE_CRITICAL) {
            ecu_state_machine_trigger(EVENT_FAULT_CLEARED);
        }
    } else {
        /* Confirmed faults */
        if (fault_mask & ABS_SENSOR_FL_FAULT) {
            dtc_store(ECU_NODE_ABS, DTC_C0041, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & ABS_SENSOR_FR_FAULT) {
            dtc_store(ECU_NODE_ABS, DTC_C0040, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & ABS_SENSOR_RL_FAULT) {
            dtc_store(ECU_NODE_ABS, DTC_C0045, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & ABS_SENSOR_RR_FAULT) {
            dtc_store(ECU_NODE_ABS, DTC_C0044, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & ABS_PUMP_FAULT) {
            dtc_store(ECU_NODE_ABS, DTC_C0110, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
    }
}

int abs_sensor_get_uds_data(uint8_t *buf, int max_len) {
    pthread_mutex_lock(&g_sensor_mutex);
    uint16_t fl = (uint16_t)(g_sensor_data.fl_speed * 10.0f);
    uint8_t active = g_sensor_data.modulator_status;
    pthread_mutex_unlock(&g_sensor_mutex);

    if (max_len >= 3) {
        buf[0] = (uint8_t)((fl >> 8) & 0xFF);
        buf[1] = (uint8_t)(fl & 0xFF);
        buf[2] = active;
        return 3;
    }
    return 0;
}

void abs_ecu_reset(void) {
    ecu_state_machine_trigger(EVENT_RESET);
    ecu_state_machine_trigger(EVENT_POWER_ON);
}
