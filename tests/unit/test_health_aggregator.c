#include "unity.h"
#include "health_aggregator.h"
#include <stdio.h>

/* Dummy variables required by health_aggregator.c */
int g_dash_can_sock = -1;
bool g_verbose = false;

void test_all_ok_returns_vehicle_ok(void) {
    health_aggregator_init();
    for (int i = 0; i < 6; i++) {
        g_health_records[i].status = HEALTH_OK;
    }
    TEST_ASSERT_EQUAL(VEHICLE_OK, health_aggregator_evaluate());
}

void test_one_critical_returns_vehicle_blocked(void) {
    health_aggregator_init();
    for (int i = 0; i < 6; i++) {
        g_health_records[i].status = HEALTH_OK;
    }
    g_health_records[2].status = HEALTH_CRITICAL;
    TEST_ASSERT_EQUAL(VEHICLE_BLOCKED, health_aggregator_evaluate());
}

void test_timeout_ecu_returns_vehicle_blocked(void) {
    health_aggregator_init();
    for (int i = 0; i < 6; i++) {
        g_health_records[i].status = HEALTH_OK;
    }
    g_health_records[0].status = HEALTH_TIMEOUT;
    TEST_ASSERT_EQUAL(VEHICLE_BLOCKED, health_aggregator_evaluate());
}

void test_warning_without_critical_returns_vehicle_warning(void) {
    health_aggregator_init();
    for (int i = 0; i < 6; i++) {
        g_health_records[i].status = HEALTH_OK;
    }
    g_health_records[1].status = HEALTH_WARNING;
    TEST_ASSERT_EQUAL(VEHICLE_WARNING, health_aggregator_evaluate());
}

int main(void) {
    UNITY_BEGIN();
    RUN_TEST(test_all_ok_returns_vehicle_ok);
    RUN_TEST(test_one_critical_returns_vehicle_blocked);
    RUN_TEST(test_timeout_ecu_returns_vehicle_blocked);
    RUN_TEST(test_warning_without_critical_returns_vehicle_warning);
    return UNITY_END();
}
