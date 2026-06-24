#ifndef ENGINE_ECU_H
#define ENGINE_ECU_H

#include "can_protocol.h"
#include "ecu_state_machine.h"
#include "dtc_codes.h"
#include "logger.h"
#include "ring_buffer.h"
#include "watchdog.h"
#include "uds_server.h"
#include "engine_sensor.h"
#include <pthread.h>

extern int g_can_sock;
extern RingBuffer_t xSensorDataQueue;
extern EngineSensorState_t g_sensor_data;
extern pthread_mutex_t g_sensor_mutex;
extern UdsServerInstance_t g_uds_server;

/* Fault Codes (bitmask) */
typedef enum {
    ENGINE_OK             = 0x00,
    ENGINE_OVERHEAT       = 0x01,  /* coolant > 110 C */
    ENGINE_OIL_LOW        = 0x02,  /* oil pressure < 1.5 bar */
    ENGINE_SENSOR_FAULT   = 0x04,  /* any sensor out of range */
    ENGINE_COMM_TIMEOUT   = 0x08
} EngineFaultCode_t;

void engine_ecu_process_faults(uint8_t fault_mask);
int  engine_sensor_get_uds_data(uint8_t *buf, int max_len);
void engine_ecu_reset(void);

/* Task functions */
void *vWatchdogTask(void *arg);
void *vSensorReadTask(void *arg);
void *vFaultDetectionTask(void *arg);
void *vCANTransmitTask(void *arg);
void *vCANReceiveTask(void *arg);
void *vSelfTestTask(void *arg);
void *vLoggingTask(void *arg);

#endif /* ENGINE_ECU_H */
