#include "unity.h"
#include "ecu_state_machine.h"
#include <stdio.h>

void test_init_state_is_INIT(void) {
    ecu_state_machine_init();
    TEST_ASSERT_EQUAL(ECU_STATE_INIT, ecu_get_current_state());
}

void test_self_test_pass_transitions_to_operational(void) {
    ecu_state_machine_init();
    ecu_state_machine_trigger(EVENT_POWER_ON);
    TEST_ASSERT_EQUAL(ECU_STATE_SELF_TEST, ecu_get_current_state());
    ecu_state_machine_trigger(EVENT_SELF_TEST_PASS);
    TEST_ASSERT_EQUAL(ECU_STATE_OPERATIONAL, ecu_get_current_state());
}

void test_critical_fault_transitions_to_critical(void) {
    ecu_state_machine_init();
    ecu_state_machine_trigger(EVENT_POWER_ON);
    ecu_state_machine_trigger(EVENT_SELF_TEST_PASS);
    ecu_state_machine_trigger(EVENT_CRITICAL_FAULT);
    TEST_ASSERT_EQUAL(ECU_STATE_CRITICAL, ecu_get_current_state());
}

void test_watchdog_timeout_transitions_to_safe_state(void) {
    ecu_state_machine_init();
    ecu_state_machine_trigger(EVENT_WATCHDOG_TIMEOUT);
    TEST_ASSERT_EQUAL(ECU_STATE_SAFE_STATE, ecu_get_current_state());
}

void test_warning_clears_to_operational(void) {
    ecu_state_machine_init();
    ecu_state_machine_trigger(EVENT_POWER_ON);
    ecu_state_machine_trigger(EVENT_SELF_TEST_PASS);
    ecu_state_machine_trigger(EVENT_WARNING_FAULT);
    TEST_ASSERT_EQUAL(ECU_STATE_WARNING, ecu_get_current_state());
    ecu_state_machine_trigger(EVENT_FAULT_CLEARED);
    TEST_ASSERT_EQUAL(ECU_STATE_OPERATIONAL, ecu_get_current_state());
}

void test_invalid_event_is_ignored(void) {
    ecu_state_machine_init();
    ecu_state_machine_trigger(EVENT_SELF_TEST_PASS);
    TEST_ASSERT_EQUAL(ECU_STATE_INIT, ecu_get_current_state());
}

int main(void) {
    UNITY_BEGIN();
    RUN_TEST(test_init_state_is_INIT);
    RUN_TEST(test_self_test_pass_transitions_to_operational);
    RUN_TEST(test_critical_fault_transitions_to_critical);
    RUN_TEST(test_watchdog_timeout_transitions_to_safe_state);
    RUN_TEST(test_warning_clears_to_operational);
    RUN_TEST(test_invalid_event_is_ignored);
    return UNITY_END();
}
