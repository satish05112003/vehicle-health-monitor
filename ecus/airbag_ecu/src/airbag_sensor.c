#include "airbag_sensor.h"
#include "can_protocol.h"
#include <stdlib.h>

extern SharedFaultState_t *g_shared_faults;

static AirbagSensorState_t g_airbag_sensor_state;

void airbag_sensor_init(void) {
    g_airbag_sensor_state.accel_x = 0.0f;
    g_airbag_sensor_state.accel_y = 0.0f;
    g_airbag_sensor_state.accel_z = 1.0f; /* 1G gravitational pull downward */
    g_airbag_sensor_state.seatbelts = 0x0F; /* 4 seats buckled */
    g_airbag_sensor_state.doors = 0x0F;      /* 4 doors closed */

    for (int i = 0; i < 8; i++) {
        g_airbag_sensor_state.squibs[i].resistance_ohm = SQUIB_NOMINAL_OHM;
        g_airbag_sensor_state.squibs[i].circuit_open = false;
        g_airbag_sensor_state.squibs[i].circuit_short = false;
        g_airbag_sensor_state.squibs[i].airbag_id = (uint8_t)i;
    }
}

SquibStatus_t airbag_sensor_read_squib(uint8_t id) {
    SquibStatus_t sq = g_airbag_sensor_state.squibs[id];

    if (g_shared_faults) {
        if (id == 0 && g_shared_faults->airbag_disconnected_override) {
            sq.resistance_ohm = 12.0f;
            sq.circuit_open = true;
            sq.circuit_short = false;
            return sq;
        }
        if (g_shared_faults->airbag_squib_open_override) {
            sq.resistance_ohm = 12.0f;
            sq.circuit_open = true;
            sq.circuit_short = false;
            return sq;
        }
    }

    float noise = (float)((rand() % 40) - 20) / 1000.0f;
    sq.resistance_ohm *= (1.0f + noise);

    return sq;
}

uint8_t airbag_sensor_read_seatbelts(void) {
    return g_airbag_sensor_state.seatbelts;
}

uint8_t airbag_sensor_read_doors(void) {
    return g_airbag_sensor_state.doors;
}

void airbag_sensor_read_accel(float *x, float *y, float *z) {
    float noise_x = (float)((rand() % 40) - 20) / 1000.0f;
    float noise_y = (float)((rand() % 40) - 20) / 1000.0f;
    float noise_z = (float)((rand() % 40) - 20) / 1000.0f;
    *x = g_airbag_sensor_state.accel_x + noise_x;
    *y = g_airbag_sensor_state.accel_y + noise_y;
    *z = g_airbag_sensor_state.accel_z + noise_z;
}
