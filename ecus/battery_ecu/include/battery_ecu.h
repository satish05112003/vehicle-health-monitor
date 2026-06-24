#ifndef BATTERY_ECU_H
#define BATTERY_ECU_H

#include "can_protocol.h"
#include "ecu_state_machine.h"
#include "dtc_codes.h"
#include "logger.h"
#include "ring_buffer.h"
#include "watchdog.h"
#include "uds_server.h"
#include "battery_sensor.h"
#include <pthread.h>

extern int g_can_sock;
extern RingBuffer_t xSensorDataQueue;
extern BatterySensorState_t g_sensor_data;
extern pthread_mutex_t g_sensor_mutex;
extern UdsServerInstance_t g_uds_server;

/* Fault Codes (bitmask) */
typedef enum {
    BATTERY_OK           = 0x00,
    BATTERY_VOLTAGE_LOW  = 0x01,  /* < 11.0V */
    BATTERY_VOLTAGE_HIGH = 0x02,  /* > 14.8V */
    BATTERY_TEMP_HIGH    = 0x04,  /* > 60 C */
    BATTERY_SOC_CRITICAL = 0x08,  /* SOC < 10% */
    BATTERY_COMM_TIMEOUT = 0x10
} BatteryFaultCode_t;

void battery_ecu_process_faults(uint8_t fault_mask);
int  battery_sensor_get_uds_data(uint8_t *buf, int max_len);
void battery_ecu_reset(void);

/* Task functions */
void *vWatchdogTask(void *arg);
void *vSensorReadTask(void *arg);
void *vFaultDetectionTask(void *arg);
void *vCANTransmitTask(void *arg);
void *vCANReceiveTask(void *arg);
void *vSelfTestTask(void *arg);
void *vLoggingTask(void *arg);

#endif /* BATTERY_ECU_H */
