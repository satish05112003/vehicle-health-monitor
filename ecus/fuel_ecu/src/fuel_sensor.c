#include "fuel_sensor.h"
#include "can_protocol.h"
#include <stdlib.h>

extern SharedFaultState_t *g_shared_faults;

static FuelSensorState_t g_fuel_sensor_state = {
    .level = 70.0f,
    .rail_pressure = 300.0f,
    .pump_current = 5.0f,
    .temperature = 25.0f
};

void fuel_sensor_init(void) {
    g_fuel_sensor_state.level = 70.0f;
    g_fuel_sensor_state.rail_pressure = 300.0f;
    g_fuel_sensor_state.pump_current = 5.0f;
    g_fuel_sensor_state.temperature = 25.0f;
}

float fuel_sensor_read_level(void) {
    if (g_shared_faults && g_shared_faults->fuel_level_override >= 0.0f) {
        return g_shared_faults->fuel_level_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_fuel_sensor_state.level * (1.0f + noise);
}

float fuel_sensor_read_rail_pressure(void) {
    if (g_shared_faults && g_shared_faults->fuel_rail_pressure_override >= 0.0f) {
        return g_shared_faults->fuel_rail_pressure_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_fuel_sensor_state.rail_pressure * (1.0f + noise);
}

float fuel_sensor_read_pump_current(void) {
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_fuel_sensor_state.pump_current * (1.0f + noise);
}

float fuel_sensor_read_temperature(void) {
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_fuel_sensor_state.temperature * (1.0f + noise);
}
