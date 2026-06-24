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

static pid_t brake_pid = 0;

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

void test_brake_to_dashboard_flow(void) {
    bool all_exist = true;
    all_exist &= verify_executable("brake_ecu", PATH_BRAKE_ECU);
    all_exist &= verify_executable("dashboard_ecu", PATH_DASHBOARD_ECU);

    TEST_ASSERT_TRUE(all_exist);

    printf("[INTEGRATION] Starting Brake ECU...\n");
    brake_pid = fork();
    if (brake_pid < 0) {
        perror("fork");
        exit(1);
    } else if (brake_pid == 0) {
        char *args[] = { (char *)PATH_BRAKE_ECU, NULL };
        execv(PATH_BRAKE_ECU, args);
        perror("execv brake_ecu");
        exit(1);
    }

    sleep(1);

    printf("[INTEGRATION] Running Dashboard Check (Expected BLOCKED due to other ECUs missing/timeout)...\n");
    pid_t dash_pid = fork();
    if (dash_pid == 0) {
        char *args[] = { (char *)PATH_DASHBOARD_ECU, "--single-check", "--timeout", "1000", NULL };
        execv(PATH_DASHBOARD_ECU, args);
        perror("execv dashboard");
        exit(1);
    }
    int status = 0;
    waitpid(dash_pid, &status, 0);
    int exit_code = WEXITSTATUS(status);
    printf("[INTEGRATION] Dashboard exit code: %d\n", exit_code);

    TEST_ASSERT_EQUAL(2, exit_code);

    if (brake_pid > 0) {
        kill(brake_pid, SIGTERM);
        waitpid(brake_pid, NULL, 0);
        brake_pid = 0;
    }
}

int main(void) {
    if (!is_socketcan_available()) {
        printf("[INTEGRATION] SocketCAN / vCAN kernel modules not available. Skipping integration test.\n");
        return 0;
    }
    UNITY_BEGIN();
    RUN_TEST(test_brake_to_dashboard_flow);
    return UNITY_END();
}
#else
#include <stdio.h>
int main(void) {
    printf("[INTEGRATION] Integration tests skipped on non-Linux platforms.\n");
    return 0;
}
#endif
