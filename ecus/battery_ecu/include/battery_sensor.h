#ifndef BATTERY_SENSOR_H
#define BATTERY_SENSOR_H

#include <stdint.h>

typedef struct {
    float voltage;
    float current;
    float temperature;
    float soc;
    uint8_t resistance;
} BatterySensorState_t;

void  battery_sensor_init(void);
float battery_sensor_read_voltage(void);
float battery_sensor_read_current(void);
float battery_sensor_read_temperature(void);
uint8_t battery_sensor_read_soc(void);
uint8_t battery_sensor_read_resistance(void);
void  battery_sensor_update_soc(float dt_s);

#endif /* BATTERY_SENSOR_H */
