#include "brake_ecu.h"
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <signal.h>
#include <sys/mman.h>
#include <fcntl.h>

#define QUEUE_CAPACITY 16
static BrakeSensorState_t xSensorDataBuffer[QUEUE_CAPACITY];

SharedFaultState_t *g_shared_faults = NULL;
static int g_shared_faults_fd = -1;

static pthread_t t_watchdog;
static pthread_t t_sensor;
static pthread_t t_fault;
static pthread_t t_tx;
static pthread_t t_rx;
static pthread_t t_selftest;
static pthread_t t_logging;

static void map_shared_faults(void) {
    g_shared_faults_fd = open("/tmp/ecu_faults.bin", O_RDWR | O_CREAT, 0666);
    if (g_shared_faults_fd >= 0) {
        if (ftruncate(g_shared_faults_fd, sizeof(SharedFaultState_t)) == 0) {
            void *addr = mmap(NULL, sizeof(SharedFaultState_t), PROT_READ | PROT_WRITE, MAP_SHARED, g_shared_faults_fd, 0);
            if (addr != MAP_FAILED) {
                g_shared_faults = (SharedFaultState_t *)addr;
            }
        }
    }
}

static void unmap_shared_faults(void) {
    if (g_shared_faults && g_shared_faults != MAP_FAILED) {
        munmap(g_shared_faults, sizeof(SharedFaultState_t));
    }
    if (g_shared_faults_fd >= 0) {
        close(g_shared_faults_fd);
    }
}

static void handle_shutdown(int sig) {
    (void)sig;
    LOG_INFO("Shutting down Brake ECU...");
    
    pthread_cancel(t_watchdog);
    pthread_cancel(t_sensor);
    pthread_cancel(t_fault);
    pthread_cancel(t_tx);
    pthread_cancel(t_rx);
    pthread_cancel(t_selftest);
    pthread_cancel(t_logging);

    unmap_shared_faults();
    can_socket_close(g_can_sock);
    LOG_INFO("Brake ECU shut down complete.");
    exit(0);
}

int main(void) {
    /* 1. logger_init("BRAKE_ECU", LOG_INFO) */
    logger_init("BRAKE_ECU", LOG_INFO);
    LOG_INFO("Brake ECU Starting...");

    /* 2. dtc_manager_init() */
    dtc_manager_init();

    /* 3. can_socket_open("vcan0") */
    const char *can_if = getenv("CAN_INTERFACE");
    if (!can_if) {
        can_if = "vcan0";
    }
    g_can_sock = can_socket_open(can_if);
    if (g_can_sock < 0) {
        LOG_FATAL("Failed to open CAN interface %s", can_if);
    }

    /* 4. ecu_state_machine_init() */
    ecu_state_machine_init();

    /* 5. ecu_state_machine_trigger(EVENT_POWER_ON) */
    ecu_state_machine_trigger(EVENT_POWER_ON);

    /* 6. UDS Server Init */
    uds_server_init(&g_uds_server, ECU_NODE_BRAKE, brake_sensor_get_uds_data, brake_ecu_reset);

    /* 7. Initialize Ring Buffer */
    ring_buffer_init(&xSensorDataQueue, xSensorDataBuffer, QUEUE_CAPACITY, sizeof(BrakeSensorState_t));

    /* 8. Map shared fault state */
    map_shared_faults();

    /* 9. Setup signal handlers */
    signal(SIGINT, handle_shutdown);
    signal(SIGTERM, handle_shutdown);

    /* 10. Start all 7 tasks as pthreads */
    pthread_create(&t_watchdog, NULL, vWatchdogTask, NULL);
    pthread_create(&t_sensor, NULL, vSensorReadTask, NULL);
    pthread_create(&t_fault, NULL, vFaultDetectionTask, NULL);
    pthread_create(&t_tx, NULL, vCANTransmitTask, NULL);
    pthread_create(&t_rx, NULL, vCANReceiveTask, NULL);
    pthread_create(&t_selftest, NULL, vSelfTestTask, NULL);
    pthread_create(&t_logging, NULL, vLoggingTask, NULL);

    /* 11. Join watchdog thread (runs forever) */
    pthread_join(t_watchdog, NULL);

    return 0;
}
