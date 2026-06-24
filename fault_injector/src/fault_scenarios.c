#include "fault_injector.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/mman.h>
#include <fcntl.h>
#include <time.h>
#include <stdbool.h>

extern SharedFaultState_t *g_shared_faults;

static void sleep_ms(uint32_t ms) {
    struct timespec ts;
    ts.tv_sec = (time_t)(ms / 1000);
    ts.tv_nsec = (long)((ms % 1000) * 1000000);
    nanosleep(&ts, NULL);
}

/* CAN-level frame modification tool */
static void run_can_modifier_loop(uint32_t target_id, int byte_offset, int len, uint64_t val, uint32_t duration_ms) {
    const char *can_if = getenv("CAN_INTERFACE");
    if (!can_if) can_if = "vcan0";

    int sock = can_socket_open(can_if);
    if (sock < 0) {
        printf("[FAULT INJECTOR] Failed to open CAN socket for injection.\n");
        return;
    }

    /* Receive only our target ID to avoid processing all frames */
    can_set_filter(sock, target_id, 0x7FF);

    struct timespec start;
    clock_gettime(CLOCK_MONOTONIC, &start);

    while (1) {
        struct timespec now;
        clock_gettime(CLOCK_MONOTONIC, &now);
        double elapsed = (now.tv_sec - start.tv_sec) * 1000.0 + 
                         (now.tv_nsec - start.tv_nsec) / 1000000.0;
        if (elapsed >= (double)duration_ms) {
            break;
        }

        struct can_frame frame;
        int ret = can_recv_frame(sock, &frame, 50);
        if (ret > 0 && frame.can_id == target_id) {
            /* Modify bytes */
            for (int i = 0; i < len; i++) {
                if (byte_offset + i < 8) {
                    frame.data[byte_offset + i] = (uint8_t)((val >> (8 * i)) & 0xFF);
                }
            }

            /* Recalculate CRC-16 (for all status frames except Battery 0x600) */
            if (target_id != CAN_ID_BATTERY_STATUS) {
                memset(frame.data + 6, 0, 2);
                uint16_t crc = can_compute_crc16(frame.data, 6);
                frame.data[6] = crc & 0xFF;
                frame.data[7] = (crc >> 8) & 0xFF;
            }

            /* Retransmit modified frame back immediately */
            can_send_frame(sock, target_id, frame.data, frame.can_dlc);
        }
    }
    can_socket_close(sock);
}

static void run_brake_pressure_loss(uint32_t duration_ms) {
    printf("[FAULT] Injecting Brake Pressure Loss: 1.0 bar (duration: %u ms)\n", duration_ms);
    if (g_shared_faults) g_shared_faults->brake_pressure_override = 1.0f;
    /* Run CAN frame interceptor loop concurrently */
    run_can_modifier_loop(CAN_ID_BRAKE_STATUS, 0, 2, 10, duration_ms); /* 10 * 0.1 bar = 1.0 bar */
    if (g_shared_faults) g_shared_faults->brake_pressure_override = -1.0f;
    printf("[FAULT] Cleared Brake Pressure Loss.\n");
}

static void run_brake_fluid_leak(uint32_t duration_ms) {
    printf("[FAULT] Injecting Brake Fluid Leak: -5%%/s (duration: %u ms)\n", duration_ms);
    float fluid = 95.0f;
    uint32_t elapsed = 0;
    while (elapsed < duration_ms) {
        fluid -= 0.5f; /* 5% per second = 0.5% per 100ms */
        if (fluid < 0.0f) fluid = 0.0f;
        if (g_shared_faults) g_shared_faults->brake_fluid_override = fluid;
        sleep_ms(100);
        elapsed += 100;
    }
    if (g_shared_faults) g_shared_faults->brake_fluid_override = -1.0f;
    printf("[FAULT] Cleared Brake Fluid Leak.\n");
}

static void run_airbag_disconnected(uint32_t duration_ms) {
    (void)duration_ms;
    printf("[FAULT] Injecting Airbag Disconnected: permanent\n");
    if (g_shared_faults) g_shared_faults->airbag_disconnected_override = true;
    /* Retransmit packet override for test completeness */
    run_can_modifier_loop(CAN_ID_AIRBAG_STATUS, 0, 1, 0xFE, 1000);
}

static void run_abs_sensor_fail(uint32_t duration_ms) {
    printf("[FAULT] Injecting ABS Sensor Failure (duration: %u ms)\n", duration_ms);
    if (g_shared_faults) {
        g_shared_faults->abs_speed_fl_override = 400.0f;
        g_shared_faults->abs_speed_fr_override = 400.0f;
        g_shared_faults->abs_speed_rl_override = 400.0f;
        g_shared_faults->abs_speed_rr_override = 400.0f;
    }
    run_can_modifier_loop(CAN_ID_ABS_STATUS, 4, 1, 0x0F, duration_ms);
    if (g_shared_faults) {
        g_shared_faults->abs_speed_fl_override = -1.0f;
        g_shared_faults->abs_speed_fr_override = -1.0f;
        g_shared_faults->abs_speed_rl_override = -1.0f;
        g_shared_faults->abs_speed_rr_override = -1.0f;
    }
    printf("[FAULT] Cleared ABS Sensor Failure.\n");
}

static void run_can_timeout_engine(uint32_t duration_ms) {
    printf("[FAULT] Injecting CAN Engine Timeout: silence Engine ECU (duration: %u ms)\n", duration_ms);
    if (g_shared_faults) g_shared_faults->engine_silence = true;
    sleep_ms(duration_ms);
    if (g_shared_faults) g_shared_faults->engine_silence = false;
    printf("[FAULT] Cleared CAN Engine Timeout.\n");
}

static void run_battery_low(uint32_t duration_ms) {
    (void)duration_ms;
    printf("[FAULT] Injecting Low Battery: 10.3V (permanent)\n");
    if (g_shared_faults) g_shared_faults->battery_voltage_override = 10.3f;
    run_can_modifier_loop(CAN_ID_BATTERY_STATUS, 0, 2, 10300, 1000);
}

static void run_fuel_critical(uint32_t duration_ms) {
    (void)duration_ms;
    printf("[FAULT] Injecting Fuel Critical: 3%% level (permanent)\n");
    if (g_shared_faults) g_shared_faults->fuel_level_override = 3.0f;
    run_can_modifier_loop(CAN_ID_FUEL_STATUS, 0, 1, 3, 1000);
}

static void run_abs_pump_fault(uint32_t duration_ms) {
    (void)duration_ms;
    printf("[FAULT] Injecting ABS Pump Fault: permanent\n");
    if (g_shared_faults) g_shared_faults->abs_pump_fault_override = true;
    run_can_modifier_loop(CAN_ID_ABS_STATUS, 4, 1, 0x10, 1000);
}

static void run_engine_overheat(uint32_t duration_ms) {
    printf("[FAULT] Injecting Engine Overheat: 115 C (duration: %u ms)\n", duration_ms);
    if (g_shared_faults) g_shared_faults->engine_coolant_temp_override = 115.0f;
    run_can_modifier_loop(CAN_ID_ENGINE_STATUS, 2, 1, 155, duration_ms); /* 155 - 40 = 115 C */
    if (g_shared_faults) g_shared_faults->engine_coolant_temp_override = -999.0f;
    printf("[FAULT] Cleared Engine Overheat.\n");
}

static void run_multi_fault_demo(uint32_t duration_ms) {
    printf("[FAULT] Injecting Multi-Fault Demo: Brake pressure loss + Airbag disconnected (duration: %u ms)\n", duration_ms);
    if (g_shared_faults) {
        g_shared_faults->brake_pressure_override = 1.0f;
        g_shared_faults->airbag_disconnected_override = true;
    }
    sleep_ms(duration_ms);
    if (g_shared_faults) {
        g_shared_faults->brake_pressure_override = -1.0f;
    }
    printf("[FAULT] Multi-Fault Demo completed (Brake pressure restored, Airbag disconnected remains).\n");
}

static const FaultScenario_t scenarios[] = {
    { "brake_pressure_loss", "Inject low brake pressure (1.0 bar)", 5000, run_brake_pressure_loss },
    { "brake_fluid_leak",    "Inject fluid leak (-5%/s rate)", 10000, run_brake_fluid_leak },
    { "airbag_disconnected", "Disconnect driver airbag (squib 0 open)", 0, run_airbag_disconnected },
    { "abs_sensor_fail",     "Disconnect all ABS wheel speed sensors", 3000, run_abs_sensor_fail },
    { "can_timeout_engine",  "Silence Engine ECU CAN communication", 2000, run_can_timeout_engine },
    { "battery_low",         "Inject low battery voltage (10.3V)", 0, run_battery_low },
    { "fuel_critical",       "Inject critical fuel level (3%)", 0, run_fuel_critical },
    { "abs_pump_fault",      "Inject ABS Modulator Pump motor fault", 0, run_abs_pump_fault },
    { "engine_overheat",     "Overheat engine coolant (115 C)", 5000, run_engine_overheat },
    { "multi_fault_demo",    "Trigger brake_pressure_loss + airbag_disconnected", 5000, run_multi_fault_demo }
};

#define SCENARIO_COUNT (sizeof(scenarios) / sizeof(scenarios[0]))

void list_scenarios(void) {
    printf("Available Fault Scenarios:\n");
    printf("------------------------------------------------------------\n");
    for (size_t i = 0; i < SCENARIO_COUNT; i++) {
        printf("  %-25s - %s\n", scenarios[i].name, scenarios[i].description);
    }
    printf("------------------------------------------------------------\n");
}

void reset_all_faults(void) {
    printf("Resetting all fault injection overrides...\n");
    if (g_shared_faults) {
        g_shared_faults->brake_pressure_override = -1.0f;
        g_shared_faults->brake_fluid_override = -1.0f;
        g_shared_faults->brake_pad_wear_override = -1.0f;
        g_shared_faults->brake_temp_override = -1.0f;
        g_shared_faults->brake_silence = false;

        g_shared_faults->abs_speed_fl_override = -1.0f;
        g_shared_faults->abs_speed_fr_override = -1.0f;
        g_shared_faults->abs_speed_rl_override = -1.0f;
        g_shared_faults->abs_speed_rr_override = -1.0f;
        g_shared_faults->abs_pump_fault_override = false;
        g_shared_faults->abs_silence = false;

        g_shared_faults->airbag_disconnected_override = false;
        g_shared_faults->airbag_silence = false;
        g_shared_faults->airbag_squib_open_override = false;

        g_shared_faults->engine_rpm_override = -1.0f;
        g_shared_faults->engine_coolant_temp_override = -999.0f;
        g_shared_faults->engine_oil_pressure_override = -1.0f;
        g_shared_faults->engine_silence = false;

        g_shared_faults->fuel_level_override = -1.0f;
        g_shared_faults->fuel_rail_pressure_override = -1.0f;
        g_shared_faults->fuel_silence = false;

        g_shared_faults->battery_voltage_override = -1.0f;
        g_shared_faults->battery_current_override = -999.0f;
        g_shared_faults->battery_temp_override = -999.0f;
        g_shared_faults->battery_soc_override = -1.0f;
        g_shared_faults->battery_silence = false;
    }
    printf("All overrides cleared.\n");
}

void run_scenario(const char *name, uint32_t duration_ms) {
    for (size_t i = 0; i < SCENARIO_COUNT; i++) {
        if (strcmp(scenarios[i].name, name) == 0) {
            uint32_t dur = (duration_ms > 0) ? duration_ms : scenarios[i].default_duration_ms;
            scenarios[i].run(dur);
            return;
        }
    }
    printf("Error: Scenario '%s' not found.\n", name);
}

void run_demo(void) {
    printf("Running Demo: Executing scenarios sequentially...\n");
    for (size_t i = 0; i < SCENARIO_COUNT; i++) {
        printf("\n=== DEMO: SCENARIO %s ===\n", scenarios[i].name);
        scenarios[i].run(scenarios[i].default_duration_ms > 0 ? scenarios[i].default_duration_ms : 3000);
        sleep_ms(3000);
    }
    reset_all_faults();
    printf("Demo finished.\n");
}
