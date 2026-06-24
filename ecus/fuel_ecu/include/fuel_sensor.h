#ifndef FUEL_SENSOR_H
#define FUEL_SENSOR_H

typedef struct {
    float level;
    float rail_pressure;
    float pump_current;
    float temperature;
} FuelSensorState_t;

void  fuel_sensor_init(void);
float fuel_sensor_read_level(void);
float fuel_sensor_read_rail_pressure(void);
float fuel_sensor_read_pump_current(void);
float fuel_sensor_read_temperature(void);

#endif /* FUEL_SENSOR_H */
