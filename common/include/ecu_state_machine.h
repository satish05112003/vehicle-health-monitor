#ifndef ECU_STATE_MACHINE_H
#define ECU_STATE_MACHINE_H

typedef enum {
    ECU_STATE_INIT = 0,
    ECU_STATE_SELF_TEST,
    ECU_STATE_OPERATIONAL,
    ECU_STATE_WARNING,
    ECU_STATE_CRITICAL,
    ECU_STATE_SAFE_STATE,
    ECU_STATE_COUNT
} EcuState_t;

typedef enum {
    EVENT_POWER_ON = 0,
    EVENT_SELF_TEST_PASS,
    EVENT_SELF_TEST_FAIL,
    EVENT_WARNING_FAULT,
    EVENT_CRITICAL_FAULT,
    EVENT_WATCHDOG_TIMEOUT,
    EVENT_FAULT_CLEARED,
    EVENT_RESET,
    EVENT_COUNT
} EcuEvent_t;

void         ecu_state_machine_init(void);
void         ecu_state_machine_reset(void);
EcuState_t   ecu_get_current_state(void);
EcuState_t   ecu_state_machine_trigger(EcuEvent_t event);
const char * ecu_state_to_string(EcuState_t state);

#endif /* ECU_STATE_MACHINE_H */
