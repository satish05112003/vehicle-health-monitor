#ifndef BRAKE_SENSOR_H
#define BRAKE_SENSOR_H

typedef struct {
    float pressure;
    float fluid_level;
    float pad_wear;
    float pedal_position;
    float temperature;
} BrakeSensorState_t;

void  brake_sensor_init(void);
float brake_sensor_read_pressure(void);
float brake_sensor_read_fluid_level(void);
float brake_sensor_read_pad_wear(void);
float brake_sensor_read_pedal_pos(void);
float brake_sensor_read_temperature(void);

#endif /* BRAKE_SENSOR_H */
