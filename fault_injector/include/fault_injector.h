#ifndef FAULT_INJECTOR_H
#define FAULT_INJECTOR_H

#include "can_protocol.h"

typedef struct {
    const char *name;
    const char *description;
    uint32_t    default_duration_ms;
    void        (*run)(uint32_t duration_ms);
} FaultScenario_t;

void list_scenarios(void);
void reset_all_faults(void);
void run_demo(void);
void run_scenario(const char *name, uint32_t duration_ms);

#endif /* FAULT_INJECTOR_H */
