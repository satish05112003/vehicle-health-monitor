#include "dashboard_ecu.h"
#include "health_aggregator.h"
#include "report_generator.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <signal.h>
#include <time.h>

static pthread_t t_listen;
static pthread_t t_cycle;
static pthread_t t_timeout;

static void handle_shutdown(int sig) {
    (void)sig;
    LOG_INFO("Shutting down Dashboard ECU...");
    pthread_cancel(t_listen);
    pthread_cancel(t_cycle);
    pthread_cancel(t_timeout);
    can_socket_close(g_dash_can_sock);
    LOG_INFO("Dashboard ECU shut down complete.");
    exit(0);
}

int main(int argc, char *argv[]) {
    bool continuous = false;
    bool single_check = false;
    uint32_t timeout_ms = 500;

    /* Parse command-line args */
    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--continuous") == 0) {
            continuous = true;
        } else if (strcmp(argv[i], "--single-check") == 0) {
            single_check = true;
        } else if (strcmp(argv[i], "--verbose") == 0) {
            g_verbose = true;
        } else if (strcmp(argv[i], "--timeout") == 0 && i + 1 < argc) {
            timeout_ms = (uint32_t)atoi(argv[++i]);
        }
    }

    /* Enforce default mode if none specified */
    if (!continuous && !single_check) {
        single_check = true;
    }

    /* 1. logger_init("DASHBOARD", LOG_INFO) */
    logger_init("DASHBOARD", LOG_INFO);
    LOG_INFO("Dashboard ECU starting...");

    /* 2. health_aggregator_init() */
    const char *can_if = getenv("CAN_INTERFACE");
    if (!can_if) {
        can_if = "vcan0";
    }
    g_dash_can_sock = can_socket_open(can_if);
    if (g_dash_can_sock < 0) {
        LOG_FATAL("Failed to open CAN socket %s", can_if);
    }

    health_aggregator_init();

    /* 3. Subscribe to ECU status CAN IDs
       Since we receive status updates from 0x100, 0x200, 0x300, 0x400, 0x500, 0x600,
       we can accept all or set filter. By default, CAN sockets receive all unless filtered. */

    if (single_check) {
        if (g_verbose) {
            LOG_INFO("Running single health check (timeout: %u ms)...", timeout_ms);
        }

        /* Broadcast health request */
        uint8_t req_data[8] = {0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00};
        can_send_frame(g_dash_can_sock, CAN_ID_HEALTH_REQUEST, req_data, 8);

        /* Collect responses for duration */
        struct timespec start_ts;
        clock_gettime(CLOCK_MONOTONIC, &start_ts);

        while (1) {
            struct timespec now_ts;
            clock_gettime(CLOCK_MONOTONIC, &now_ts);
            double elapsed = (now_ts.tv_sec - start_ts.tv_sec) * 1000.0 +
                             (now_ts.tv_nsec - start_ts.tv_nsec) / 1000000.0;
            if (elapsed >= (double)timeout_ms) {
                break;
            }

            struct can_frame rx;
            int ret = can_recv_frame(g_dash_can_sock, &rx, 10);
            if (ret > 0) {
                parse_ecu_health_frame(&rx);
            }
        }

        /* Post-evaluate missing ECUs (Timeout check) */
        pthread_mutex_lock(&g_records_mutex);
        for (int i = 0; i < 6; i++) {
            EcuHealthRecord_t *rec = &g_health_records[i];
            if (!rec->responded) {
                rec->status = HEALTH_TIMEOUT;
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
        pthread_mutex_unlock(&g_records_mutex);

        /* Evaluate status */
        VehicleHealthResult_t result = health_aggregator_evaluate();

        /* Print report and save to file */
        report_generate_and_print();
        report_save_to_file("/tmp/health_report.txt");

        can_socket_close(g_dash_can_sock);

        /* Exit with appropriate code */
        if (result == VEHICLE_OK) {
            return 0;
        } else if (result == VEHICLE_WARNING) {
            return 1;
        } else {
            return 2;
        }
    }

    if (continuous) {
        LOG_INFO("Running in continuous mode...");
        signal(SIGINT, handle_shutdown);
        signal(SIGTERM, handle_shutdown);

        pthread_create(&t_listen, NULL, vCANListenTask, NULL);
        pthread_create(&t_cycle, NULL, vHealthCycleTask, NULL);
        pthread_create(&t_timeout, NULL, vTimeoutMonitorTask, NULL);

        pthread_join(t_cycle, NULL);
    }

    return 0;
}
