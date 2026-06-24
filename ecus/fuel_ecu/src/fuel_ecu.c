#include "fuel_ecu.h"
#include <stdio.h>

int g_can_sock = -1;
RingBuffer_t xSensorDataQueue;
FuelSensorState_t g_sensor_data;
pthread_mutex_t g_sensor_mutex = PTHREAD_MUTEX_INITIALIZER;
UdsServerInstance_t g_uds_server;

void fuel_ecu_process_faults(uint8_t fault_mask) {
    if (fault_mask == FUEL_OK) {
        EcuState_t curr = ecu_get_current_state();
        if (curr == ECU_STATE_WARNING || curr == ECU_STATE_CRITICAL) {
            ecu_state_machine_trigger(EVENT_FAULT_CLEARED);
        }
    } else {
        if (fault_mask & FUEL_LEVEL_CRITICAL) {
            dtc_store(ECU_NODE_FUEL, DTC_P0463, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & FUEL_PRESSURE_LOW) {
            dtc_store(ECU_NODE_FUEL, DTC_P0087, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & FUEL_PUMP_FAULT) {
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
    }
}

int fuel_sensor_get_uds_data(uint8_t *buf, int max_len) {
    pthread_mutex_lock(&g_sensor_mutex);
    uint8_t level = (uint8_t)g_sensor_data.level;
    uint16_t press = (uint16_t)g_sensor_data.rail_pressure;
    pthread_mutex_unlock(&g_sensor_mutex);

    if (max_len >= 3) {
        buf[0] = level;
        buf[1] = (uint8_t)((press >> 8) & 0xFF);
        buf[2] = (uint8_t)(press & 0xFF);
        return 3;
    }
    return 0;
}

void fuel_ecu_reset(void) {
    ecu_state_machine_trigger(EVENT_RESET);
    ecu_state_machine_trigger(EVENT_POWER_ON);
}
