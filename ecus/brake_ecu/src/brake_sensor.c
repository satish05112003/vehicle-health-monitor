#include "brake_sensor.h"
#include "can_protocol.h"
#include <stdlib.h>

extern SharedFaultState_t *g_shared_faults;

static BrakeSensorState_t g_brake_sensor_state = {
    .pressure = 150.0f,
    .fluid_level = 95.0f,
    .pad_wear = 20.0f,
    .pedal_position = 0.0f,
    .temperature = 25.0f
};

void brake_sensor_init(void) {
    g_brake_sensor_state.pressure = 150.0f;
    g_brake_sensor_state.fluid_level = 95.0f;
    g_brake_sensor_state.pad_wear = 20.0f;
    g_brake_sensor_state.pedal_position = 0.0f;
    g_brake_sensor_state.temperature = 25.0f;
}

float brake_sensor_read_pressure(void) {
    if (g_shared_faults && g_shared_faults->brake_pressure_override >= 0.0f) {
        return g_shared_faults->brake_pressure_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f; /* -2% to +2% */
    return g_brake_sensor_state.pressure * (1.0f + noise);
}

float brake_sensor_read_fluid_level(void) {
    if (g_shared_faults && g_shared_faults->brake_fluid_override >= 0.0f) {
        return g_shared_faults->brake_fluid_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_brake_sensor_state.fluid_level * (1.0f + noise);
}

float brake_sensor_read_pad_wear(void) {
    if (g_shared_faults && g_shared_faults->brake_pad_wear_override >= 0.0f) {
        return g_shared_faults->brake_pad_wear_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_brake_sensor_state.pad_wear * (1.0f + noise);
}

float brake_sensor_read_pedal_pos(void) {
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_brake_sensor_state.pedal_position * (1.0f + noise);
}

float brake_sensor_read_temperature(void) {
    if (g_shared_faults && g_shared_faults->brake_temp_override >= 0.0f) {
        return g_shared_faults->brake_temp_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_brake_sensor_state.temperature * (1.0f + noise);
}
