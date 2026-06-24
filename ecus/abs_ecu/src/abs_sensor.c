#include "abs_sensor.h"
#include "can_protocol.h"
#include <stdlib.h>

extern SharedFaultState_t *g_shared_faults;

static AbsSensorState_t g_abs_sensor_state = {
    .fl_speed = 120.0f,
    .fr_speed = 120.0f,
    .rl_speed = 120.0f,
    .rr_speed = 120.0f,
    .modulator_status = 0
};

void abs_sensor_init(void) {
    g_abs_sensor_state.fl_speed = 120.0f;
    g_abs_sensor_state.fr_speed = 120.0f;
    g_abs_sensor_state.rl_speed = 120.0f;
    g_abs_sensor_state.rr_speed = 120.0f;
    g_abs_sensor_state.modulator_status = 0;
}

float abs_sensor_read_wheel_speed_fl(void) {
    if (g_shared_faults && g_shared_faults->abs_speed_fl_override >= 0.0f) {
        return g_shared_faults->abs_speed_fl_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_abs_sensor_state.fl_speed * (1.0f + noise);
}

float abs_sensor_read_wheel_speed_fr(void) {
    if (g_shared_faults && g_shared_faults->abs_speed_fr_override >= 0.0f) {
        return g_shared_faults->abs_speed_fr_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_abs_sensor_state.fr_speed * (1.0f + noise);
}

float abs_sensor_read_wheel_speed_rl(void) {
    if (g_shared_faults && g_shared_faults->abs_speed_rl_override >= 0.0f) {
        return g_shared_faults->abs_speed_rl_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_abs_sensor_state.rl_speed * (1.0f + noise);
}

float abs_sensor_read_wheel_speed_rr(void) {
    if (g_shared_faults && g_shared_faults->abs_speed_rr_override >= 0.0f) {
        return g_shared_faults->abs_speed_rr_override;
    }
    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    return g_abs_sensor_state.rr_speed * (1.0f + noise);
}

uint8_t abs_sensor_read_modulator_status(void) {
    if (g_shared_faults && g_shared_faults->abs_pump_fault_override) {
        return 1;
    }
    return g_abs_sensor_state.modulator_status;
}
