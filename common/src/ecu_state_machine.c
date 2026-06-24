#include "ecu_state_machine.h"
#include <stdio.h>
#include <time.h>
#include <stdbool.h>

static EcuState_t g_current_state = ECU_STATE_INIT;

static const int g_transition_table[ECU_STATE_COUNT][EVENT_COUNT] = {
    [ECU_STATE_INIT] = {
        [EVENT_POWER_ON]         = ECU_STATE_SELF_TEST,
        [EVENT_SELF_TEST_PASS]   = -1,
        [EVENT_SELF_TEST_FAIL]   = -1,
        [EVENT_WARNING_FAULT]    = -1,
        [EVENT_CRITICAL_FAULT]   = -1,
        [EVENT_WATCHDOG_TIMEOUT] = ECU_STATE_SAFE_STATE,
        [EVENT_FAULT_CLEARED]    = -1,
        [EVENT_RESET]            = -1
    },
    [ECU_STATE_SELF_TEST] = {
        [EVENT_POWER_ON]         = -1,
        [EVENT_SELF_TEST_PASS]   = ECU_STATE_OPERATIONAL,
        [EVENT_SELF_TEST_FAIL]   = ECU_STATE_SAFE_STATE,
        [EVENT_WARNING_FAULT]    = -1,
        [EVENT_CRITICAL_FAULT]   = -1,
        [EVENT_WATCHDOG_TIMEOUT] = ECU_STATE_SAFE_STATE,
        [EVENT_FAULT_CLEARED]    = -1,
        [EVENT_RESET]            = -1
    },
    [ECU_STATE_OPERATIONAL] = {
        [EVENT_POWER_ON]         = -1,
        [EVENT_SELF_TEST_PASS]   = -1,
        [EVENT_SELF_TEST_FAIL]   = -1,
        [EVENT_WARNING_FAULT]    = ECU_STATE_WARNING,
        [EVENT_CRITICAL_FAULT]   = ECU_STATE_CRITICAL,
        [EVENT_WATCHDOG_TIMEOUT] = ECU_STATE_SAFE_STATE,
        [EVENT_FAULT_CLEARED]    = -1,
        [EVENT_RESET]            = -1
    },
    [ECU_STATE_WARNING] = {
        [EVENT_POWER_ON]         = -1,
        [EVENT_SELF_TEST_PASS]   = -1,
        [EVENT_SELF_TEST_FAIL]   = -1,
        [EVENT_WARNING_FAULT]    = -1,
        [EVENT_CRITICAL_FAULT]   = ECU_STATE_CRITICAL,
        [EVENT_WATCHDOG_TIMEOUT] = ECU_STATE_SAFE_STATE,
        [EVENT_FAULT_CLEARED]    = ECU_STATE_OPERATIONAL,
        [EVENT_RESET]            = -1
    },
    [ECU_STATE_CRITICAL] = {
        [EVENT_POWER_ON]         = -1,
        [EVENT_SELF_TEST_PASS]   = -1,
        [EVENT_SELF_TEST_FAIL]   = -1,
        [EVENT_WARNING_FAULT]    = -1,
        [EVENT_CRITICAL_FAULT]   = -1,
        [EVENT_WATCHDOG_TIMEOUT] = ECU_STATE_SAFE_STATE,
        [EVENT_FAULT_CLEARED]    = -1,
        [EVENT_RESET]            = ECU_STATE_INIT
    },
    [ECU_STATE_SAFE_STATE] = {
        [EVENT_POWER_ON]         = -1,
        [EVENT_SELF_TEST_PASS]   = -1,
        [EVENT_SELF_TEST_FAIL]   = -1,
        [EVENT_WARNING_FAULT]    = -1,
        [EVENT_CRITICAL_FAULT]   = -1,
        [EVENT_WATCHDOG_TIMEOUT] = -1,
        [EVENT_FAULT_CLEARED]    = -1,
        [EVENT_RESET]            = ECU_STATE_INIT
    }
};

void ecu_state_machine_init(void) {
    g_current_state = ECU_STATE_INIT;
}

void ecu_state_machine_reset(void) {
    g_current_state = ECU_STATE_INIT;
}

EcuState_t ecu_get_current_state(void) {
    return g_current_state;
}

EcuState_t ecu_state_machine_trigger(EcuEvent_t event) {
    if (event >= EVENT_COUNT) {
        return g_current_state;
    }

    int next = g_transition_table[g_current_state][event];
    if (next != -1) {
        EcuState_t old_state = g_current_state;
        g_current_state = (EcuState_t)next;

        struct timespec ts;
        clock_gettime(CLOCK_MONOTONIC, &ts);
        unsigned long long timestamp_ms = (unsigned long long)(ts.tv_sec) * 1000 + 
                                           (unsigned long long)(ts.tv_nsec) / 1000000;

        fprintf(stderr, "[%llu ms] [FSM] Transition: %s -> %s\n",
                timestamp_ms,
                ecu_state_to_string(old_state),
                ecu_state_to_string(g_current_state));
    }
    return g_current_state;
}

const char * ecu_state_to_string(EcuState_t state) {
    switch (state) {
        case ECU_STATE_INIT:        return "INIT";
        case ECU_STATE_SELF_TEST:   return "SELF_TEST";
        case ECU_STATE_OPERATIONAL: return "OPERATIONAL";
        case ECU_STATE_WARNING:     return "WARNING";
        case ECU_STATE_CRITICAL:    return "CRITICAL";
        case ECU_STATE_SAFE_STATE:  return "SAFE_STATE";
        default:                    return "UNKNOWN";
    }
}
