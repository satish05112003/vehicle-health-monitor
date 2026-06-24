#ifndef CAN_PROTOCOL_H
#define CAN_PROTOCOL_H

#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>

#ifdef __linux__
#include <linux/can.h>
#include <linux/can/raw.h>
#else
/* Fallback definitions for non-Linux platforms to allow unit testing and compilation */
struct can_frame {
    uint32_t can_id;
    uint8_t  can_dlc;
    uint8_t  __pad;
    uint8_t  __res0;
    uint8_t  __res1;
    uint8_t  data[8] __attribute__((aligned(8)));
};
#define SOL_CAN_RAW 101
#define CAN_RAW_FILTER 1
#define CAN_RAW_RECV_OWN_MSGS 2
#define CAN_INV_FILTER 0x20000000U
struct can_filter {
    uint32_t can_id;
    uint32_t can_mask;
};
#endif

/* CAN MESSAGE IDs */
#define CAN_ID_HEALTH_REQUEST      0x7DF
#define CAN_ID_BRAKE_STATUS        0x100
#define CAN_ID_BRAKE_HEARTBEAT     0x101
#define CAN_ID_ABS_STATUS          0x200
#define CAN_ID_ABS_HEARTBEAT       0x201
#define CAN_ID_AIRBAG_STATUS       0x300
#define CAN_ID_ENGINE_STATUS       0x400
#define CAN_ID_FUEL_STATUS         0x500
#define CAN_ID_BATTERY_STATUS      0x600
#define CAN_ID_DASHBOARD_STATUS    0x700
#define CAN_ID_UDS_REQUEST         0x7E0
#define CAN_ID_UDS_RESPONSE        0x7E8
#define CAN_ID_WATCHDOG_BROADCAST  0x7FF

/* ECU NODE IDs */
typedef enum {
    ECU_NODE_BRAKE     = 0x10,
    ECU_NODE_ABS       = 0x20,
    ECU_NODE_AIRBAG    = 0x30,
    ECU_NODE_ENGINE    = 0x40,
    ECU_NODE_FUEL      = 0x50,
    ECU_NODE_BATTERY   = 0x60,
    ECU_NODE_DASHBOARD = 0x70
} EcuNodeId_t;

/* HEALTH STATUS CODES */
typedef enum {
    HEALTH_OK       = 0x00,
    HEALTH_WARNING  = 0x01,
    HEALTH_CRITICAL = 0x02,
    HEALTH_TIMEOUT  = 0x03,
    HEALTH_UNKNOWN  = 0xFF
} HealthStatus_t;

#ifndef BRAKE_PAD_CRITICAL_PCT
#define BRAKE_PAD_CRITICAL_PCT        85.0f
#endif

/* PACKED CAN FRAME STRUCTS */

typedef struct __attribute__((packed)) {
    uint16_t brake_pressure_bar_x10; /* 0.1 bar resolution */
    uint8_t  fluid_level_pct;
    uint8_t  fault_code_bitmask;
    uint8_t  pad_wear_pct;
    uint8_t  brake_temp_offset;      /* actual °C = value - 40 */
    uint16_t crc16;
} BrakeStatusFrame_t;

typedef struct __attribute__((packed)) {
    uint16_t wheel_speed_fl_kph_x10;
    uint16_t wheel_speed_fr_kph_x10;
    uint8_t  abs_sensor_fault_mask;  /* bit0=FL, 1=FR, 2=RL, 3=RR */
    uint8_t  abs_active;
    uint16_t crc16;
} AbsStatusFrame_t;

typedef struct __attribute__((packed)) {
    uint8_t  airbag_connected_mask;  /* 8 airbags, 1 bit each */
    uint8_t  seatbelt_buckled_mask;  /* 4 seats */
    uint8_t  door_closed_mask;       /* 4 doors */
    uint8_t  srs_fault_code;
    uint16_t squib_resistance_x100;  /* 0.01 ohm resolution */
    uint16_t crc16;
} AirbagStatusFrame_t;

typedef struct __attribute__((packed)) {
    uint16_t rpm_x10;
    uint8_t  coolant_temp_offset;    /* actual = value - 40 */
    uint8_t  oil_pressure_x10;
    uint8_t  throttle_pct;
    uint8_t  fault_code;
    uint16_t crc16;
} EngineStatusFrame_t;

typedef struct __attribute__((packed)) {
    uint8_t  level_pct;
    uint16_t rail_pressure_kpa;
    uint8_t  pump_current_x10;
    uint8_t  fuel_temp_offset;
    uint8_t  fault_code;
    uint16_t crc16;
} FuelStatusFrame_t;

typedef struct __attribute__((packed)) {
    uint16_t voltage_mv;
    int16_t  current_a_x10;          /* signed, 0.1A resolution */
    uint8_t  soc_pct;
    uint8_t  temp_offset;            /* actual °C = value - 40 */
    uint8_t  fault_flags;
    uint8_t  internal_resistance_mohm;
} BatteryStatusFrame_t;

/* UNPACKED HEALTH REPORT ENTRY */
typedef struct {
    EcuNodeId_t    ecu_id;
    HealthStatus_t status;
    uint32_t       dtc_code;
    char           description[64];
    char           recommended_action[128];
} HealthReportEntry_t;

/* SHARED FAULT STATE STRUCT FOR INTER-PROCESS FAULT INJECTION OVERRIDES */
typedef struct {
    float brake_pressure_override;         /* -1.0 for no override, else value */
    float brake_fluid_override;
    float brake_pad_wear_override;
    float brake_temp_override;
    bool  brake_silence;

    float abs_speed_fl_override;
    float abs_speed_fr_override;
    float abs_speed_rl_override;
    float abs_speed_rr_override;
    bool  abs_pump_fault_override;
    bool  abs_silence;

    bool  airbag_disconnected_override;
    bool  airbag_silence;
    bool  airbag_squib_open_override;

    float engine_rpm_override;
    float engine_coolant_temp_override;
    float engine_oil_pressure_override;
    bool  engine_silence;

    float fuel_level_override;
    float fuel_rail_pressure_override;
    bool  fuel_silence;

    float battery_voltage_override;
    float battery_current_override;
    float battery_temp_override;
    float battery_soc_override;
    bool  battery_silence;
} SharedFaultState_t;

extern SharedFaultState_t *g_shared_faults;

/* FUNCTION DECLARATIONS */
int      can_socket_open(const char *ifname);
int      can_socket_close(int sock_fd);
int      can_send_frame(int sock_fd, uint32_t can_id, const uint8_t *data, uint8_t dlc);
int      can_recv_frame(int sock_fd, struct can_frame *frame, uint32_t timeout_ms);
void     can_set_filter(int sock_fd, uint32_t id, uint32_t mask);
uint16_t can_compute_crc16(const uint8_t *data, size_t len);

#endif /* CAN_PROTOCOL_H */
