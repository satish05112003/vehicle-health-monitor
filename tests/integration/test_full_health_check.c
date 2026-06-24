#ifdef __linux__
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <signal.h>
#include <sys/socket.h>
#include <linux/can.h>
#include "../unity.h"

static pid_t pids[6] = {0};

static bool is_socketcan_available(void) {
    int s = socket(PF_CAN, SOCK_RAW, CAN_RAW);
    if (s < 0) {
        return false;
    }
    close(s);
    return true;
}

static bool verify_executable(const char *name, const char *path) {
    if (access(path, F_OK) != 0) {
        fprintf(stderr, "[ERROR] Executable '%s' not found at path: %s\n", name, path);
        return false;
    }
    if (access(path, X_OK) != 0) {
        fprintf(stderr, "[ERROR] Path is not executable for '%s': %s\n", name, path);
        return false;
    }
    return true;
}

static void stop_all_ecus(void) {
    for (int i = 0; i < 6; i++) {
        if (pids[i] > 0) {
            kill(pids[i], SIGTERM);
            waitpid(pids[i], NULL, 0);
            pids[i] = 0;
        }
    }
}

void test_integration_flow(void) {
    const char *ecu_paths[6] = {
        PATH_BRAKE_ECU,
        PATH_ABS_ECU,
        PATH_AIRBAG_ECU,
        PATH_ENGINE_ECU,
        PATH_FUEL_ECU,
        PATH_BATTERY_ECU
    };
    const char *ecu_names[6] = {
        "brake_ecu",
        "abs_ecu",
        "airbag_ecu",
        "engine_ecu",
        "fuel_ecu",
        "battery_ecu"
    };

    bool all_exist = true;
    for (int i = 0; i < 6; i++) {
        all_exist &= verify_executable(ecu_names[i], ecu_paths[i]);
    }
    all_exist &= verify_executable("dashboard_ecu", PATH_DASHBOARD_ECU);
    all_exist &= verify_executable("fault_injector", PATH_FAULT_INJECTOR);

    TEST_ASSERT_TRUE(all_exist);

    printf("[INTEGRATION] Starting all 6 ECUs...\n");
    for (int i = 0; i < 6; i++) {
        pid_t pid = fork();
        if (pid < 0) {
            perror("fork");
            exit(1);
        } else if (pid == 0) {
            char *args[] = { (char *)ecu_paths[i], NULL };
            execv(ecu_paths[i], args);
            perror("execv");
            exit(1);
        } else {
            pids[i] = pid;
        }
    }

    printf("[INTEGRATION] Waiting 2 seconds for startup...\n");
    sleep(2);

    printf("[INTEGRATION] Running Dashboard Check (Expected OK)...\n");
    pid_t dash_pid = fork();
    if (dash_pid == 0) {
        char *args[] = { (char *)PATH_DASHBOARD_ECU, "--single-check", "--timeout", "3000", NULL };
        execv(PATH_DASHBOARD_ECU, args);
        perror("execv dashboard");
        exit(1);
    }
    int status = 0;
    waitpid(dash_pid, &status, 0);
    int exit_code = WEXITSTATUS(status);
    printf("[INTEGRATION] Dashboard exit code: %d\n", exit_code);
    TEST_ASSERT_EQUAL(0, exit_code);

    printf("[INTEGRATION] Forking fault injector: brake_pressure_loss...\n");
    pid_t inj_pid = fork();
    if (inj_pid == 0) {
        char *args[] = { (char *)PATH_FAULT_INJECTOR, "--scenario", "brake_pressure_loss", "--duration", "5000", NULL };
        execv(PATH_FAULT_INJECTOR, args);
        perror("execv fault_injector");
        exit(1);
    }
    sleep(1);

    printf("[INTEGRATION] Running Dashboard Check (Expected BLOCKED)...\n");
    dash_pid = fork();
    if (dash_pid == 0) {
        char *args[] = { (char *)PATH_DASHBOARD_ECU, "--single-check", "--timeout", "3000", NULL };
        execv(PATH_DASHBOARD_ECU, args);
        perror("execv dashboard 2");
        exit(1);
    }
    waitpid(dash_pid, &status, 0);
    exit_code = WEXITSTATUS(status);
    printf("[INTEGRATION] Dashboard exit code under fault: %d\n", exit_code);
    TEST_ASSERT_EQUAL(2, exit_code);

    waitpid(inj_pid, NULL, 0);
    stop_all_ecus();
}

int main(void) {
    if (!is_socketcan_available()) {
        printf("[INTEGRATION] SocketCAN / vCAN kernel modules not available. Skipping integration test.\n");
        return 0;
    }
    UNITY_BEGIN();
    RUN_TEST(test_integration_flow);
    return UNITY_END();
}
#else
#include <stdio.h>
int main(void) {
    printf("[INTEGRATION] Integration tests skipped on non-Linux platforms.\n");
    return 0;
}
#endif
