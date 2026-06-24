#ifndef BRAKE_ECU_H
#define BRAKE_ECU_H

#include "can_protocol.h"
#include "ecu_state_machine.h"
#include "dtc_codes.h"
#include "logger.h"
#include "ring_buffer.h"
#include "watchdog.h"
#include "uds_server.h"
#include "brake_sensor.h"
#include <pthread.h>

extern int g_can_sock;
extern RingBuffer_t xSensorDataQueue;
extern BrakeSensorState_t g_sensor_data;
extern pthread_mutex_t g_sensor_mutex;
extern UdsServerInstance_t g_uds_server;

/* Fault Codes (bitmask) */
typedef enum {
    BRAKE_OK            = 0x00,
    BRAKE_PRESSURE_LOW  = 0x01,  /* < 80 bar */
    BRAKE_FLUID_LEAK    = 0x02,  /* level dropped > 5% in 60s */
    BRAKE_PAD_WORN      = 0x04,  /* pad wear > 80% */
    BRAKE_SENSOR_FAULT  = 0x08,  /* ADC out of range */
    BRAKE_COMM_TIMEOUT  = 0x10   /* no heartbeat 500ms */
} BrakeFaultCode_t;

#define BRAKE_PRESSURE_MIN_BAR        80.0f
#define BRAKE_PRESSURE_CRITICAL_BAR   40.0f
#define BRAKE_FLUID_LEAK_RATE_PCT     5.0f   /* per minute */
#define BRAKE_PAD_WARN_PCT            70.0f
#define BRAKE_PAD_CRITICAL_PCT        85.0f

void brake_ecu_process_faults(uint8_t fault_mask);
int  brake_sensor_get_uds_data(uint8_t *buf, int max_len);
void brake_ecu_reset(void);

/* Task functions */
void *vWatchdogTask(void *arg);
void *vSensorReadTask(void *arg);
void *vFaultDetectionTask(void *arg);
void *vCANTransmitTask(void *arg);
void *vCANReceiveTask(void *arg);
void *vSelfTestTask(void *arg);
void *vLoggingTask(void *arg);

#endif /* BRAKE_ECU_H */
