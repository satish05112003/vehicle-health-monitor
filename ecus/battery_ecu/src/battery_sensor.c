#include "battery_sensor.h"
#include "can_protocol.h"
#include <stdlib.h>
#include <math.h>

extern SharedFaultState_t *g_shared_faults;

static BatterySensorState_t g_battery_sensor_state;

void battery_sensor_init(void) {
    g_battery_sensor_state.voltage = 12.6f;
    g_battery_sensor_state.current = -2.0f;
    g_battery_sensor_state.temperature = 25.0f;
    g_battery_sensor_state.soc = 80.0f;
    g_battery_sensor_state.resistance = 15;
}

float battery_sensor_read_voltage(void) {
    if (g_shared_faults && g_shared_faults->battery_voltage_override >= 0.0f) {
        return g_shared_faults->battery_voltage_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_battery_sensor_state.voltage * (1.0f + noise);
}

float battery_sensor_read_current(void) {
    if (g_shared_faults && g_shared_faults->battery_current_override >= -500.0f) {
        return g_shared_faults->battery_current_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_battery_sensor_state.current * (1.0f + noise);
}

float battery_sensor_read_temperature(void) {
    if (g_shared_faults && g_shared_faults->battery_temp_override >= -40.0f) {
        return g_shared_faults->battery_temp_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_battery_sensor_state.temperature * (1.0f + noise);
}

uint8_t battery_sensor_read_soc(void) {
    if (g_shared_faults && g_shared_faults->battery_soc_override >= 0.0f) {
        return (uint8_t)g_shared_faults->battery_soc_override;
    }
    return (uint8_t)g_battery_sensor_state.soc;
}

uint8_t battery_sensor_read_resistance(void) {
    return g_battery_sensor_state.resistance;
}

static float voltage_to_soc_lut(float voltage_v) {
    if (voltage_v <= 10.5f) return 0.0f;
    if (voltage_v >= 13.0f) return 100.0f;

    if (voltage_v < 11.0f) {
        return 0.0f + (voltage_v - 10.5f) * (5.0f - 0.0f) / (11.0f - 10.5f);
    } else if (voltage_v < 11.5f) {
        return 5.0f + (voltage_v - 11.0f) * (20.0f - 5.0f) / (11.5f - 11.0f);
    } else if (voltage_v < 12.0f) {
        return 20.0f + (voltage_v - 11.5f) * (50.0f - 20.0f) / (12.0f - 11.5f);
    } else if (voltage_v < 12.5f) {
        return 50.0f + (voltage_v - 12.0f) * (75.0f - 50.0f) / (12.5f - 12.0f);
    } else if (voltage_v < 12.8f) {
        return 75.0f + (voltage_v - 12.5f) * (90.0f - 75.0f) / (12.8f - 12.5f);
    } else {
        return 90.0f + (voltage_v - 12.8f) * (100.0f - 90.0f) / (13.0f - 12.8f);
    }
}

void battery_sensor_update_soc(float dt_s) {
    float current_a = battery_sensor_read_current();
    float voltage_v = battery_sensor_read_voltage();

    /* Coulomb Counting */
    g_battery_sensor_state.soc -= (current_a * dt_s) / (70.0f * 3600.0f) * 100.0f;

    /* OCV blend if current is low */
    if (fabs(current_a) < 1.0f) {
        float soc_ocv = voltage_to_soc_lut(voltage_v);
        g_battery_sensor_state.soc = 0.95f * g_battery_sensor_state.soc + 0.05f * soc_ocv;
    }

    if (g_battery_sensor_state.soc < 0.0f) g_battery_sensor_state.soc = 0.0f;
    if (g_battery_sensor_state.soc > 100.0f) g_battery_sensor_state.soc = 100.0f;
}
