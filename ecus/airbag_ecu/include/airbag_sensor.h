#ifndef AIRBAG_SENSOR_H
#define AIRBAG_SENSOR_H

#include <stdint.h>
#include <stdbool.h>

typedef struct {
    float   resistance_ohm;
    bool    circuit_open;
    bool    circuit_short;
    uint8_t airbag_id;
} SquibStatus_t;

typedef struct {
    float accel_x;
    float accel_y;
    float accel_z;
    uint8_t seatbelts;
    uint8_t doors;
    SquibStatus_t squibs[8];
} AirbagSensorState_t;

#define SQUIB_NOMINAL_OHM  2.0f
#define SQUIB_MAX_OHM      3.5f
#define SQUIB_MIN_OHM      0.5f
#define SQUIB_OPEN_OHM    10.0f

void airbag_sensor_init(void);
SquibStatus_t airbag_sensor_read_squib(uint8_t id);
uint8_t airbag_sensor_read_seatbelts(void);
uint8_t airbag_sensor_read_doors(void);
void airbag_sensor_read_accel(float *x, float *y, float *z);

#endif /* AIRBAG_SENSOR_H */
