#include "dtc_codes.h"
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <time.h>
#include <pthread.h>

#define MAX_DTCS 32

/* Extern global ECU name from logger.c to partition DTC store per ECU */
extern char g_ecu_name[32];

static DtcRecord_t g_dtc_store[MAX_DTCS];
static int g_dtc_count = 0;
static int g_dtc_head = 0;
static pthread_mutex_t g_dtc_mutex = PTHREAD_MUTEX_INITIALIZER;

static void get_store_filename(char *buf, size_t max_len) {
    if (g_ecu_name[0] != '\0') {
        snprintf(buf, max_len, "/tmp/dtc_store_%s.bin", g_ecu_name);
    } else {
        snprintf(buf, max_len, "/tmp/dtc_store.bin");
    }
}

static void dtc_persist(void) {
    char filename[64];
    get_store_filename(filename, sizeof(filename));
    FILE *f = fopen(filename, "wb");
    if (f) {
        fwrite(&g_dtc_count, sizeof(g_dtc_count), 1, f);
        fwrite(&g_dtc_head, sizeof(g_dtc_head), 1, f);
        fwrite(g_dtc_store, sizeof(DtcRecord_t), MAX_DTCS, f);
        fclose(f);
    }
}

static void dtc_reload(void) {
    char filename[64];
    get_store_filename(filename, sizeof(filename));
    FILE *f = fopen(filename, "rb");
    if (f) {
        if (fread(&g_dtc_count, sizeof(g_dtc_count), 1, f) != 1) g_dtc_count = 0;
        if (fread(&g_dtc_head, sizeof(g_dtc_head), 1, f) != 1) g_dtc_head = 0;
        if (fread(g_dtc_store, sizeof(DtcRecord_t), MAX_DTCS, f) != MAX_DTCS) {
            memset(g_dtc_store, 0, sizeof(g_dtc_store));
            g_dtc_count = 0;
            g_dtc_head = 0;
        }
        fclose(f);
    } else {
        memset(g_dtc_store, 0, sizeof(g_dtc_store));
        g_dtc_count = 0;
        g_dtc_head = 0;
    }
}

void dtc_manager_init(void) {
    pthread_mutex_lock(&g_dtc_mutex);
    dtc_reload();
    pthread_mutex_unlock(&g_dtc_mutex);
}

int dtc_store(EcuNodeId_t ecu, uint32_t code, DtcStatus_t status) {
    pthread_mutex_lock(&g_dtc_mutex);

    int found_idx = -1;
    for (int i = 0; i < g_dtc_count; i++) {
        if (g_dtc_store[i].code == code) {
            found_idx = i;
            break;
        }
    }

    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    uint32_t now_ms = (uint32_t)(ts.tv_sec * 1000 + ts.tv_nsec / 1000000);

    if (found_idx != -1) {
        g_dtc_store[found_idx].status = status;
        g_dtc_store[found_idx].occurrence_count++;
        g_dtc_store[found_idx].timestamp_ms = now_ms;
    } else {
        DtcRecord_t rec;
        rec.code = code;
        rec.status = status;
        rec.source_ecu = ecu;
        rec.timestamp_ms = now_ms;
        rec.occurrence_count = 1;

        if (g_dtc_count < MAX_DTCS) {
            g_dtc_store[g_dtc_count] = rec;
            g_dtc_count++;
        } else {
            g_dtc_store[g_dtc_head] = rec;
            g_dtc_head = (g_dtc_head + 1) % MAX_DTCS;
        }
    }

    dtc_persist();
    pthread_mutex_unlock(&g_dtc_mutex);
    return 0;
}

int dtc_clear(uint32_t code) {
    pthread_mutex_lock(&g_dtc_mutex);
    for (int i = 0; i < g_dtc_count; i++) {
        if (g_dtc_store[i].code == code) {
            g_dtc_store[i].status = DTC_CLEARED;
            dtc_persist();
            pthread_mutex_unlock(&g_dtc_mutex);
            return 0;
        }
    }
    pthread_mutex_unlock(&g_dtc_mutex);
    return -1;
}

int dtc_clear_all(void) {
    pthread_mutex_lock(&g_dtc_mutex);
    for (int i = 0; i < g_dtc_count; i++) {
        g_dtc_store[i].status = DTC_CLEARED;
    }
    char filename[64];
    get_store_filename(filename, sizeof(filename));
    unlink(filename);

    memset(g_dtc_store, 0, sizeof(g_dtc_store));
    g_dtc_count = 0;
    g_dtc_head = 0;

    pthread_mutex_unlock(&g_dtc_mutex);
    return 0;
}

int dtc_get_confirmed(DtcRecord_t *buf, int max_count) {
    pthread_mutex_lock(&g_dtc_mutex);
    int idx = 0;
    for (int i = 0; i < g_dtc_count; i++) {
        if ((g_dtc_store[i].status == DTC_CONFIRMED || g_dtc_store[i].status == DTC_STORED) && idx < max_count) {
            buf[idx++] = g_dtc_store[i];
        }
    }
    pthread_mutex_unlock(&g_dtc_mutex);
    return idx;
}

bool dtc_is_active(uint32_t code) {
    pthread_mutex_lock(&g_dtc_mutex);
    for (int i = 0; i < g_dtc_count; i++) {
        if (g_dtc_store[i].code == code) {
            bool active = (g_dtc_store[i].status == DTC_PENDING ||
                           g_dtc_store[i].status == DTC_CONFIRMED ||
                           g_dtc_store[i].status == DTC_STORED);
            pthread_mutex_unlock(&g_dtc_mutex);
            return active;
        }
    }
    pthread_mutex_unlock(&g_dtc_mutex);
    return false;
}

const char * dtc_to_string(uint32_t code) {
    switch (code) {
        case DTC_P0220: return "Brake pressure sensor circuit fault";
        case DTC_P0571: return "Brake pressure too low / fluid leak suspected";
        case DTC_C0040: return "ABS right front speed sensor open circuit";
        case DTC_C0041: return "ABS left front speed sensor open circuit";
        case DTC_C0044: return "ABS right rear speed sensor circuit fault";
        case DTC_C0045: return "ABS left rear speed sensor circuit fault";
        case DTC_C0110: return "ABS pump motor circuit fault";
        case DTC_B0001: return "Driver airbag circuit open (squib)";
        case DTC_B0002: return "Passenger airbag circuit fault";
        case DTC_P0115: return "Engine coolant temperature sensor circuit";
        case DTC_P0217: return "Engine coolant temperature too high";
        case DTC_P0087: return "Fuel rail pressure too low";
        case DTC_P0463: return "Fuel level sensor high input";
        case DTC_U0100: return "Lost communication with Engine ECU";
        case DTC_U0110: return "Lost communication with ABS ECU";
        case DTC_U0121: return "Lost communication with Brake ECU";
        case DTC_U0140: return "Lost communication with Body Control Module";
        default:        return "Unknown DTC";
    }
}
