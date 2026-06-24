#ifndef ENGINE_SENSOR_H
#define ENGINE_SENSOR_H

typedef struct {
    float rpm;
    float coolant_temp;
    float oil_pressure;
    float maf;
    float lambda;
    float throttle;
} EngineSensorState_t;

void  engine_sensor_init(void);
float engine_sensor_read_rpm(void);
float engine_sensor_read_coolant_temp(void);
float engine_sensor_read_oil_pressure(void);
float engine_sensor_read_maf(void);
float engine_sensor_read_lambda(void);
float engine_sensor_read_throttle(void);

#endif /* ENGINE_SENSOR_H */
