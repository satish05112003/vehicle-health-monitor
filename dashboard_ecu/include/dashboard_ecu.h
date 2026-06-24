#ifndef DASHBOARD_ECU_H
#define DASHBOARD_ECU_H

#include "can_protocol.h"
#include "ecu_state_machine.h"
#include "dtc_codes.h"
#include "logger.h"
#include <pthread.h>

typedef enum {
    VEHICLE_OK,
    VEHICLE_WARNING,
    VEHICLE_BLOCKED
} VehicleHealthResult_t;

extern int g_dash_can_sock;
extern bool g_verbose;

/* Task functions */
void *vCANListenTask(void *arg);
void *vHealthCycleTask(void *arg);
void *vTimeoutMonitorTask(void *arg);

#endif /* DASHBOARD_ECU_H */
