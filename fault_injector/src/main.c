#include "fault_injector.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/mman.h>
#include <fcntl.h>

SharedFaultState_t *g_shared_faults = NULL;
int g_shared_faults_fd = -1;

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

int main(int argc, char *argv[]) {
    map_shared_faults();

    bool list = false;
    bool reset = false;
    bool demo = false;
    const char *scenario = NULL;
    uint32_t duration_ms = 0;

    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--list") == 0) {
            list = true;
        } else if (strcmp(argv[i], "--reset") == 0) {
            reset = true;
        } else if (strcmp(argv[i], "--demo") == 0) {
            demo = true;
        } else if (strcmp(argv[i], "--scenario") == 0 && i + 1 < argc) {
            scenario = argv[++i];
        } else if (strcmp(argv[i], "--duration") == 0 && i + 1 < argc) {
            duration_ms = (uint32_t)atoi(argv[++i]);
        }
    }

    if (list) {
        list_scenarios();
    } else if (reset) {
        reset_all_faults();
    } else if (demo) {
        run_demo();
    } else if (scenario) {
        run_scenario(scenario, duration_ms);
    } else {
        printf("Usage: %s [--list] [--reset] [--demo] [--scenario <name> [--duration <ms>]]\n", argv[0]);
    }

    unmap_shared_faults();
    return 0;
}
