#ifndef AIRBAG_ECU_H
#define AIRBAG_ECU_H

#include "can_protocol.h"
#include "ecu_state_machine.h"
#include "dtc_codes.h"
#include "logger.h"
#include "ring_buffer.h"
#include "watchdog.h"
#include "uds_server.h"
#include "airbag_sensor.h"
#include <pthread.h>

extern int g_can_sock;
extern RingBuffer_t xSensorDataQueue;
extern AirbagSensorState_t g_sensor_data;
extern pthread_mutex_t g_sensor_mutex;
extern UdsServerInstance_t g_uds_server;

/* Fault Codes (bitmask) */
typedef enum {
    SRS_OK               = 0x00,
    SRS_SQUIB_OPEN       = 0x01,  /* squib open circuit (> 10 ohms) */
    SRS_SQUIB_SHORT      = 0x02,  /* squib short circuit (< 0.5 ohms) */
    SRS_ACCEL_FAULT      = 0x04,  /* accelerometer out of range */
    SRS_COMM_TIMEOUT     = 0x08
} AirbagFaultCode_t;

void airbag_ecu_process_faults(uint8_t fault_mask);
int  airbag_sensor_get_uds_data(uint8_t *buf, int max_len);
void airbag_ecu_reset(void);

/* Task functions */
void *vWatchdogTask(void *arg);
void *vSensorReadTask(void *arg);
void *vFaultDetectionTask(void *arg);
void *vCANTransmitTask(void *arg);
void *vCANReceiveTask(void *arg);
void *vSelfTestTask(void *arg);
void *vLoggingTask(void *arg);

#endif /* AIRBAG_ECU_H */
