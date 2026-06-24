#ifndef ABS_ECU_H
#define ABS_ECU_H

#include "can_protocol.h"
#include "ecu_state_machine.h"
#include "dtc_codes.h"
#include "logger.h"
#include "ring_buffer.h"
#include "watchdog.h"
#include "uds_server.h"
#include "abs_sensor.h"
#include <pthread.h>

extern int g_can_sock;
extern RingBuffer_t xSensorDataQueue;
extern AbsSensorState_t g_sensor_data;
extern pthread_mutex_t g_sensor_mutex;
extern UdsServerInstance_t g_uds_server;

/* Fault Codes (bitmask) */
typedef enum {
    ABS_OK                = 0x00,
    ABS_SENSOR_FL_FAULT   = 0x01,
    ABS_SENSOR_FR_FAULT   = 0x02,
    ABS_SENSOR_RL_FAULT   = 0x04,
    ABS_SENSOR_RR_FAULT   = 0x08,
    ABS_PUMP_FAULT        = 0x10,
    ABS_COMM_TIMEOUT      = 0x20
} AbsFaultCode_t;

void abs_ecu_process_faults(uint8_t fault_mask);
int  abs_sensor_get_uds_data(uint8_t *buf, int max_len);
void abs_ecu_reset(void);

/* Task functions */
void *vWatchdogTask(void *arg);
void *vSensorReadTask(void *arg);
void *vFaultDetectionTask(void *arg);
void *vCANTransmitTask(void *arg);
void *vCANReceiveTask(void *arg);
void *vSelfTestTask(void *arg);
void *vLoggingTask(void *arg);

#endif /* ABS_ECU_H */
