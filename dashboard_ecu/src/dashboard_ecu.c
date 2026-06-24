#include "dashboard_ecu.h"
#include "health_aggregator.h"
#include "report_generator.h"
#include <stdio.h>
#include <unistd.h>
#include <time.h>

int g_dash_can_sock = -1;
bool g_verbose = false;

void *vCANListenTask(void *arg) {
    (void)arg;
    struct can_frame rx;
    while (1) {
        int ret = can_recv_frame(g_dash_can_sock, &rx, 50);
        if (ret > 0) {
            parse_ecu_health_frame(&rx);
        }
    }
    return NULL;
}

void *vHealthCycleTask(void *arg) {
    (void)arg;
    struct timespec ts = {5, 0}; /* 5 seconds */
    while (1) {
        nanosleep(&ts, NULL);

        if (g_verbose) {
            LOG_INFO("Dashboard: Starting health collection cycle...");
        }

        health_aggregator_collect();
        report_generate_and_print();
        report_save_to_file("/tmp/health_report.txt");
    }
    return NULL;
}

void *vTimeoutMonitorTask(void *arg) {
    (void)arg;
    struct timespec ts = {1, 0}; /* 1 second check interval */

    /* Wait for startup */
    sleep(2);

    while (1) {
        nanosleep(&ts, NULL);

        pthread_mutex_lock(&g_records_mutex);
        struct timespec now_ts;
        clock_gettime(CLOCK_MONOTONIC, &now_ts);
        uint32_t now_ms = (uint32_t)(now_ts.tv_sec * 1000 + now_ts.tv_nsec / 1000000);

        for (int i = 0; i < 6; i++) {
            EcuHealthRecord_t *rec = &g_health_records[i];
            
            uint32_t elapsed = now_ms - rec->last_seen_ms;
            if (rec->last_seen_ms == 0 || elapsed > 1500) {
                if (rec->status != HEALTH_TIMEOUT) {
                    rec->status = HEALTH_TIMEOUT;
                    rec->responded = false;
                    rec->dtc_count = 0;

                    if (rec->ecu_id == ECU_NODE_BRAKE) {
                        rec->dtc_codes[rec->dtc_count++] = DTC_U0121;
                    } else if (rec->ecu_id == ECU_NODE_ABS) {
                        rec->dtc_codes[rec->dtc_count++] = DTC_U0110;
                    } else if (rec->ecu_id == ECU_NODE_ENGINE) {
                        rec->dtc_codes[rec->dtc_count++] = DTC_U0100;
                    } else {
                        rec->dtc_codes[rec->dtc_count++] = DTC_U0140;
                    }
                }
            }
        }
        pthread_mutex_unlock(&g_records_mutex);
    }
    return NULL;
}
