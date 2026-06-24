#ifndef ABS_SENSOR_H
#define ABS_SENSOR_H

#include <stdint.h>

typedef struct {
    float fl_speed;
    float fr_speed;
    float rl_speed;
    float rr_speed;
    uint8_t modulator_status;
} AbsSensorState_t;

void  abs_sensor_init(void);
float abs_sensor_read_wheel_speed_fl(void);
float abs_sensor_read_wheel_speed_fr(void);
float abs_sensor_read_wheel_speed_rl(void);
float abs_sensor_read_wheel_speed_rr(void);
uint8_t abs_sensor_read_modulator_status(void);

#endif /* ABS_SENSOR_H */
