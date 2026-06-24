#ifndef HEALTH_AGGREGATOR_H
#define HEALTH_AGGREGATOR_H

#include "can_protocol.h"
#include "dashboard_ecu.h"

typedef struct {
    EcuNodeId_t    ecu_id;
    HealthStatus_t status;
    uint32_t       last_seen_ms;
    uint32_t       dtc_codes[8];
    uint8_t        dtc_count;
    bool           responded;
} EcuHealthRecord_t;

extern EcuHealthRecord_t g_health_records[6];
extern pthread_mutex_t g_records_mutex;

void health_aggregator_init(void);
void health_aggregator_collect(void);
VehicleHealthResult_t health_aggregator_evaluate(void);
void parse_ecu_health_frame(struct can_frame *frame);

#endif /* HEALTH_AGGREGATOR_H */
