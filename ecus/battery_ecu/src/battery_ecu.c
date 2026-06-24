#include "battery_ecu.h"
#include <stdio.h>

int g_can_sock = -1;
RingBuffer_t xSensorDataQueue;
BatterySensorState_t g_sensor_data;
pthread_mutex_t g_sensor_mutex = PTHREAD_MUTEX_INITIALIZER;
UdsServerInstance_t g_uds_server;

void battery_ecu_process_faults(uint8_t fault_mask) {
    if (fault_mask == BATTERY_OK) {
        EcuState_t curr = ecu_get_current_state();
        if (curr == ECU_STATE_WARNING || curr == ECU_STATE_CRITICAL) {
            ecu_state_machine_trigger(EVENT_FAULT_CLEARED);
        }
    } else {
        /* Trigger CRITICAL state on low voltage, high temp, or critical SOC */
        if (fault_mask & (BATTERY_VOLTAGE_LOW | BATTERY_TEMP_HIGH | BATTERY_SOC_CRITICAL)) {
            ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
        } else if (fault_mask & BATTERY_VOLTAGE_HIGH) {
            ecu_state_machine_trigger(EVENT_WARNING_FAULT);
        }
    }
}

int battery_sensor_get_uds_data(uint8_t *buf, int max_len) {
    pthread_mutex_lock(&g_sensor_mutex);
    uint16_t volt = (uint16_t)(g_sensor_data.voltage * 100.0f);
    uint8_t soc = (uint8_t)g_sensor_data.soc;
    pthread_mutex_unlock(&g_sensor_mutex);

    if (max_len >= 3) {
        buf[0] = (uint8_t)((volt >> 8) & 0xFF);
        buf[1] = (uint8_t)(volt & 0xFF);
        buf[2] = soc;
        return 3;
    }
    return 0;
}

void battery_ecu_reset(void) {
    ecu_state_machine_trigger(EVENT_RESET);
    ecu_state_machine_trigger(EVENT_POWER_ON);
}
