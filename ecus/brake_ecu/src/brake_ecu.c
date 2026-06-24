#include "brake_ecu.h"
#include <stdio.h>

int g_can_sock = -1;
RingBuffer_t xSensorDataQueue;
BrakeSensorState_t g_sensor_data;
pthread_mutex_t g_sensor_mutex = PTHREAD_MUTEX_INITIALIZER;
UdsServerInstance_t g_uds_server;

void brake_ecu_process_faults(uint8_t fault_mask) {
    if (fault_mask == BRAKE_OK) {
        EcuState_t curr = ecu_get_current_state();
        if (curr == ECU_STATE_WARNING || curr == ECU_STATE_CRITICAL) {
            ecu_state_machine_trigger(EVENT_FAULT_CLEARED);
        }
    } else {
        if ((fault_mask & BRAKE_PRESSURE_LOW) || (fault_mask & BRAKE_FLUID_LEAK)) {
            dtc_store(ECU_NODE_BRAKE, DTC_P0571, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
        if (fault_mask & BRAKE_PAD_WORN) {
            ecu_state_machine_trigger(EVENT_WARNING_FAULT);
        }
        if (fault_mask & BRAKE_SENSOR_FAULT) {
            dtc_store(ECU_NODE_BRAKE, DTC_P0220, DTC_CONFIRMED);
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        }
    }
}

int brake_sensor_get_uds_data(uint8_t *buf, int max_len) {
    pthread_mutex_lock(&g_sensor_mutex);
    uint16_t press = (uint16_t)(g_sensor_data.pressure * 10);
    uint8_t fluid = (uint8_t)g_sensor_data.fluid_level;
    pthread_mutex_unlock(&g_sensor_mutex);

    if (max_len >= 3) {
        buf[0] = (uint8_t)((press >> 8) & 0xFF);
        buf[1] = (uint8_t)(press & 0xFF);
        buf[2] = fluid;
        return 3;
    }
    return 0;
}

void brake_ecu_reset(void) {
    ecu_state_machine_trigger(EVENT_RESET);
    /* Auto trigger power-on after reset to enter self-test */
    ecu_state_machine_trigger(EVENT_POWER_ON);
}
