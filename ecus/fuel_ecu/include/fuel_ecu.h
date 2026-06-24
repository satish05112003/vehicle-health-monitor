#ifndef FUEL_ECU_H
#define FUEL_ECU_H

#include "can_protocol.h"
#include "ecu_state_machine.h"
#include "dtc_codes.h"
#include "logger.h"
#include "ring_buffer.h"
#include "watchdog.h"
#include "uds_server.h"
#include "fuel_sensor.h"
#include <pthread.h>

extern int g_can_sock;
extern RingBuffer_t xSensorDataQueue;
extern FuelSensorState_t g_sensor_data;
extern pthread_mutex_t g_sensor_mutex;
extern UdsServerInstance_t g_uds_server;

/* Fault Codes (bitmask) */
typedef enum {
    FUEL_OK              = 0x00,
    FUEL_LEVEL_CRITICAL  = 0x01,  /* < 5% */
    FUEL_PRESSURE_LOW    = 0x02,  /* rail pressure < 200 kPa */
    FUEL_PUMP_FAULT      = 0x04,  /* pump current > 12A or < 2A */
    FUEL_COMM_TIMEOUT    = 0x08
} FuelFaultCode_t;

void fuel_ecu_process_faults(uint8_t fault_mask);
int  fuel_sensor_get_uds_data(uint8_t *buf, int max_len);
void fuel_ecu_reset(void);

/* Task functions */
void *vWatchdogTask(void *arg);
void *vSensorReadTask(void *arg);
void *vFaultDetectionTask(void *arg);
void *vCANTransmitTask(void *arg);
void *vCANReceiveTask(void *arg);
void *vSelfTestTask(void *arg);
void *vLoggingTask(void *arg);

#endif /* FUEL_ECU_H */
