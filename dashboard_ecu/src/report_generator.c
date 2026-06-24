#include "report_generator.h"
#include "health_aggregator.h"
#include "dtc_codes.h"
#include <stdio.h>
#include <time.h>
#include <string.h>

static const char *status_to_str(HealthStatus_t status) {
    switch (status) {
        case HEALTH_OK:       return "OK";
        case HEALTH_WARNING:  return "WARNING";
        case HEALTH_CRITICAL: return "CRITICAL";
        case HEALTH_TIMEOUT:  return "TIMEOUT";
        default:              return "UNKNOWN";
    }
}

static const char *status_to_symbol(HealthStatus_t status) {
    switch (status) {
        case HEALTH_OK:       return "✓";
        case HEALTH_WARNING:  return "!";
        case HEALTH_CRITICAL: return "✗";
        case HEALTH_TIMEOUT:  return "✗";
        default:              return "?";
    }
}

static const char *get_ecu_name(EcuNodeId_t id) {
    switch (id) {
        case ECU_NODE_BRAKE:   return "Brake System     ";
        case ECU_NODE_ABS:     return "ABS System       ";
        case ECU_NODE_AIRBAG:  return "Airbag System    ";
        case ECU_NODE_ENGINE:  return "Engine System    ";
        case ECU_NODE_FUEL:    return "Fuel System      ";
        case ECU_NODE_BATTERY: return "Battery System   ";
        default:               return "Unknown System   ";
    }
}

static const char *get_recommended_action(uint32_t code) {
    switch (code) {
        case DTC_P0220: return "Inspect brake sensor wiring and ADC range.";
        case DTC_P0571: return "Add brake fluid immediately, check for leaks!";
        case DTC_C0040:
        case DTC_C0041:
        case DTC_C0044:
        case DTC_C0045: return "Clean or replace ABS wheel speed sensor.";
        case DTC_C0110: return "Check ABS modulator connector and motor circuit.";
        case DTC_B0001:
        case DTC_B0002: return "Inspect airbag squib connector, DO NOT drive!";
        case DTC_P0115:
        case DTC_P0217: return "Allow engine to cool, inspect radiator coolant.";
        case DTC_P0087: return "Check fuel pump and rail pressure sensor.";
        case DTC_P0463: return "Refuel vehicle immediately.";
        case DTC_U0100: return "Verify Engine ECU power fuse and CAN connections.";
        case DTC_U0110: return "Verify ABS ECU connector and CAN network.";
        case DTC_U0121: return "Verify Brake ECU fuse and CAN bus.";
        case DTC_U0140: return "Check BCM controller and wiring harness.";
        case 0xDEEE:    return "Verify network noise and CAN terminations.";
        default:        return "Service required.";
    }
}

static void get_iso8601_time(char *buf, size_t max_len) {
    time_t now = time(NULL);
    struct tm *tm_info = localtime(&now);
    if (tm_info) {
        strftime(buf, max_len, "%Y-%m-%dT%H:%M:%S%z", tm_info);
    } else {
        strncpy(buf, "UNKNOWN_TIME", max_len);
    }
}

static void generate_report_stream(FILE *stream) {
    char time_str[64];
    get_iso8601_time(time_str, sizeof(time_str));

    fprintf(stream, "╔══════════════════════════════════════════╗\n");
    fprintf(stream, "║        VEHICLE HEALTH REPORT             ║\n");
    fprintf(stream, "╠══════════════════════════════════════════╣\n");
    fprintf(stream, "║  Timestamp: %-28s ║\n", time_str);
    fprintf(stream, "╠══════════════════════════════════════════╣\n");

    pthread_mutex_lock(&g_records_mutex);
    for (int i = 0; i < 6; i++) {
        EcuHealthRecord_t rec = g_health_records[i];
        fprintf(stream, "║  %s %-9s %s              ║\n",
                get_ecu_name(rec.ecu_id),
                status_to_str(rec.status),
                status_to_symbol(rec.status));

        for (int j = 0; j < rec.dtc_count; j++) {
            uint32_t code = rec.dtc_codes[j];
            fprintf(stream, "║    ↳ DTC: %04X (%s) ║\n",
                    code, dtc_to_string(code));
            fprintf(stream, "║      REC: %-30s ║\n",
                    get_recommended_action(code));
        }
    }
    pthread_mutex_unlock(&g_records_mutex);

    fprintf(stream, "╠══════════════════════════════════════════╣\n");

    VehicleHealthResult_t res = health_aggregator_evaluate();
    if (res == VEHICLE_BLOCKED) {
        fprintf(stream, "║  ✗ DRIVING BLOCKED — SERVICE REQUIRED    ║\n");
    } else if (res == VEHICLE_WARNING) {
        fprintf(stream, "║  ! DRIVING WARNING — CHECK SYSTEM        ║\n");
    } else {
        fprintf(stream, "║  ✓ DRIVE SAFE — ALL SYSTEMS OK           ║\n");
    }

    fprintf(stream, "╚══════════════════════════════════════════╝\n");
}

void report_generate_and_print(void) {
    generate_report_stream(stdout);
    fflush(stdout);
}

void report_save_to_file(const char *path) {
    FILE *f = fopen(path, "w");
    if (f) {
        generate_report_stream(f);
        fclose(f);
    }
}
