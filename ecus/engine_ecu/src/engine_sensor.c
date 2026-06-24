#include "engine_sensor.h"
#include "can_protocol.h"
#include <stdlib.h>

extern SharedFaultState_t *g_shared_faults;

static EngineSensorState_t g_engine_sensor_state = {
    .rpm = 2500.0f,
    .coolant_temp = 85.0f,
    .oil_pressure = 4.5f,
    .maf = 30.0f,
    .lambda = 1.0f,
    .throttle = 15.0f
};

void engine_sensor_init(void) {
    g_engine_sensor_state.rpm = 2500.0f;
    g_engine_sensor_state.coolant_temp = 85.0f;
    g_engine_sensor_state.oil_pressure = 4.5f;
    g_engine_sensor_state.maf = 30.0f;
    g_engine_sensor_state.lambda = 1.0f;
    g_engine_sensor_state.throttle = 15.0f;
}

float engine_sensor_read_rpm(void) {
    if (g_shared_faults && g_shared_faults->engine_rpm_override >= 0.0f) {
        return g_shared_faults->engine_rpm_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_engine_sensor_state.rpm * (1.0f + noise);
}

float engine_sensor_read_coolant_temp(void) {
    if (g_shared_faults && g_shared_faults->engine_coolant_temp_override >= -40.0f) {
        return g_shared_faults->engine_coolant_temp_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_engine_sensor_state.coolant_temp * (1.0f + noise);
}

float engine_sensor_read_oil_pressure(void) {
    if (g_shared_faults && g_shared_faults->engine_oil_pressure_override >= 0.0f) {
        return g_shared_faults->engine_oil_pressure_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_engine_sensor_state.oil_pressure * (1.0f + noise);
}

float engine_sensor_read_maf(void) {
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_engine_sensor_state.maf * (1.0f + noise);
}

float engine_sensor_read_lambda(void) {
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_engine_sensor_state.lambda * (1.0f + noise);
}

float engine_sensor_read_throttle(void) {
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_engine_sensor_state.throttle * (1.0f + noise);
}
