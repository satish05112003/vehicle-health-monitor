#include "engine_ecu.h"
#include <stdio.h>

int g_can_sock = -1;
RingBuffer_t xSensorDataQueue;
EngineSensorState_t g_sensor_data;
pthread_mutex_t g_sensor_mutex = PTHREAD_MUTEX_INITIALIZER;
UdsServerInstance_t g_uds_server;

void engine_ecu_process_faults(uint8_t fault_mask) {
    if (fault_mask == ENGINE_OK) {
        EcuState_t curr = ecu_get_current_state();
        if (curr == ECU_STATE_WARNING || curr == ECU_STATE_CRITICAL) {
            ecu_state_machine_trigger(EVENT_FAULT_CLEARED);
        }
    } else {
        if (fault_mask & ENGINE_OVERHEAT) {
            dtc_store(ECU_NODE_ENGINE, DTC_P0217, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & ENGINE_OIL_LOW) {
            dtc_store(ECU_NODE_ENGINE, DTC_P0115, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & ENGINE_SENSOR_FAULT) {
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
    }
}

int engine_sensor_get_uds_data(uint8_t *buf, int max_len) {
    pthread_mutex_lock(&g_sensor_mutex);
    uint16_t rpm = (uint16_t)(g_sensor_data.rpm / 10.0f);
    uint8_t temp = (uint8_t)g_sensor_data.coolant_temp;
    pthread_mutex_unlock(&g_sensor_mutex);

    if (max_len >= 3) {
        buf[0] = (uint8_t)((rpm >> 8) & 0xFF);
        buf[1] = (uint8_t)(rpm & 0xFF);
        buf[2] = temp;
        return 3;
    }
    return 0;
}

void engine_ecu_reset(void) {
    ecu_state_machine_trigger(EVENT_RESET);
    ecu_state_machine_trigger(EVENT_POWER_ON);
}
