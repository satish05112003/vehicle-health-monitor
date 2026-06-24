#include "health_aggregator.h"
#include <stdio.h>
#include <string.h>
#include <time.h>

EcuHealthRecord_t g_health_records[6];
pthread_mutex_t g_records_mutex = PTHREAD_MUTEX_INITIALIZER;

void health_aggregator_init(void) {
    pthread_mutex_lock(&g_records_mutex);
    g_health_records[0].ecu_id = ECU_NODE_BRAKE;
    g_health_records[1].ecu_id = ECU_NODE_ABS;
    g_health_records[2].ecu_id = ECU_NODE_AIRBAG;
    g_health_records[3].ecu_id = ECU_NODE_ENGINE;
    g_health_records[4].ecu_id = ECU_NODE_FUEL;
    g_health_records[5].ecu_id = ECU_NODE_BATTERY;

    for (int i = 0; i < 6; i++) {
        g_health_records[i].status = HEALTH_UNKNOWN;
        g_health_records[i].last_seen_ms = 0;
        g_health_records[i].dtc_count = 0;
        g_health_records[i].responded = false;
    }
    pthread_mutex_unlock(&g_records_mutex);
}

void health_aggregator_collect(void) {
    uint8_t req_data[8] = {0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00};
    can_send_frame(g_dash_can_sock, CAN_ID_HEALTH_REQUEST, req_data, 8);

    struct timespec start_ts;
    clock_gettime(CLOCK_MONOTONIC, &start_ts);

    while (1) {
        struct timespec now_ts;
        clock_gettime(CLOCK_MONOTONIC, &now_ts);
        double elapsed = (now_ts.tv_sec - start_ts.tv_sec) * 1000.0 +
                         (now_ts.tv_nsec - start_ts.tv_nsec) / 1000000.0;
        if (elapsed >= 500.0) {
            break;
        }

        struct can_frame rx;
        int ret = can_recv_frame(g_dash_can_sock, &rx, 10);
        if (ret > 0) {
            parse_ecu_health_frame(&rx);
        }
    }
}

VehicleHealthResult_t health_aggregator_evaluate(void) {
    pthread_mutex_lock(&g_records_mutex);
    VehicleHealthResult_t result = VEHICLE_OK;
    for (int i = 0; i < 6; i++) {
        if (g_health_records[i].status == HEALTH_CRITICAL || 
            g_health_records[i].status == HEALTH_TIMEOUT) {
            result = VEHICLE_BLOCKED;
            break;
        } else if (g_health_records[i].status == HEALTH_WARNING) {
            result = VEHICLE_WARNING;
        }
    }
    pthread_mutex_unlock(&g_records_mutex);
    return result;
}

void parse_ecu_health_frame(struct can_frame *frame) {
    pthread_mutex_lock(&g_records_mutex);
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    uint32_t now_ms = (uint32_t)(ts.tv_sec * 1000 + ts.tv_nsec / 1000000);

    EcuHealthRecord_t *rec = NULL;

    if (frame->can_id == CAN_ID_BRAKE_STATUS) {
        rec = &g_health_records[0];
    } else if (frame->can_id == CAN_ID_ABS_STATUS) {
        rec = &g_health_records[1];
    } else if (frame->can_id == CAN_ID_AIRBAG_STATUS) {
        rec = &g_health_records[2];
    } else if (frame->can_id == CAN_ID_ENGINE_STATUS) {
        rec = &g_health_records[3];
    } else if (frame->can_id == CAN_ID_FUEL_STATUS) {
        rec = &g_health_records[4];
    } else if (frame->can_id == CAN_ID_BATTERY_STATUS) {
        rec = &g_health_records[5];
    }

    if (rec != NULL) {
        rec->last_seen_ms = now_ms;
        rec->responded = true;
        rec->dtc_count = 0;

        bool crc_valid = true;
        if (frame->can_id != CAN_ID_BATTERY_STATUS) {
            uint16_t rx_crc = 0;
            size_t frame_sz = 0;
            if (frame->can_id == CAN_ID_BRAKE_STATUS) {
                frame_sz = sizeof(BrakeStatusFrame_t);
                BrakeStatusFrame_t *f = (BrakeStatusFrame_t *)frame->data;
                rx_crc = f->crc16;
            } else if (frame->can_id == CAN_ID_ABS_STATUS) {
                frame_sz = sizeof(AbsStatusFrame_t);
                AbsStatusFrame_t *f = (AbsStatusFrame_t *)frame->data;
                rx_crc = f->crc16;
            } else if (frame->can_id == CAN_ID_AIRBAG_STATUS) {
                frame_sz = sizeof(AirbagStatusFrame_t);
                AirbagStatusFrame_t *f = (AirbagStatusFrame_t *)frame->data;
                rx_crc = f->crc16;
            } else if (frame->can_id == CAN_ID_ENGINE_STATUS) {
                frame_sz = sizeof(EngineStatusFrame_t);
                EngineStatusFrame_t *f = (EngineStatusFrame_t *)frame->data;
                rx_crc = f->crc16;
            } else if (frame->can_id == CAN_ID_FUEL_STATUS) {
                frame_sz = sizeof(FuelStatusFrame_t);
                FuelStatusFrame_t *f = (FuelStatusFrame_t *)frame->data;
                rx_crc = f->crc16;
            }

            uint8_t temp_buf[8];
            memcpy(temp_buf, frame->data, frame_sz);
            memset(temp_buf + frame_sz - 2, 0, 2); /* clear crc field */
            uint16_t calc_crc = can_compute_crc16(temp_buf, frame_sz - 2);

            if (rx_crc != calc_crc) {
                crc_valid = false;
                rec->status = HEALTH_WARNING;
                rec->dtc_codes[rec->dtc_count++] = 0xDEEE; /* custom CRC failure DTC */
            }
        }

        if (crc_valid) {
            if (frame->can_id == CAN_ID_BRAKE_STATUS) {
                BrakeStatusFrame_t *f = (BrakeStatusFrame_t *)frame->data;
                if (f->fault_code_bitmask == 0) rec->status = HEALTH_OK;
                else if (f->fault_code_bitmask == 1) rec->status = HEALTH_WARNING;
                else rec->status = HEALTH_CRITICAL;

                if (f->brake_pressure_bar_x10 < 800) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_P0571;
                }
                if (f->pad_wear_pct > BRAKE_PAD_CRITICAL_PCT) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_P0220;
                }
            } else if (frame->can_id == CAN_ID_ABS_STATUS) {
                AbsStatusFrame_t *f = (AbsStatusFrame_t *)frame->data;
                if (f->abs_sensor_fault_mask == 0) rec->status = HEALTH_OK;
                else if (f->abs_sensor_fault_mask == 1) rec->status = HEALTH_WARNING;
                else rec->status = HEALTH_CRITICAL;

                if (f->abs_active == 1) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_C0110;
                }
                if (f->wheel_speed_fl_kph_x10 > 3500) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_C0041;
                }
                if (f->wheel_speed_fr_kph_x10 > 3500) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_C0040;
                }
            } else if (frame->can_id == CAN_ID_AIRBAG_STATUS) {
                AirbagStatusFrame_t *f = (AirbagStatusFrame_t *)frame->data;
                if (f->srs_fault_code == 0) rec->status = HEALTH_OK;
                else if (f->srs_fault_code == 1) rec->status = HEALTH_WARNING;
                else rec->status = HEALTH_CRITICAL;

                if ((f->airbag_connected_mask & 0x01) == 0) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_B0001;
                }
                if ((f->airbag_connected_mask & 0x02) == 0) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_B0002;
                }
            } else if (frame->can_id == CAN_ID_ENGINE_STATUS) {
                EngineStatusFrame_t *f = (EngineStatusFrame_t *)frame->data;
                if (f->fault_code == 0) rec->status = HEALTH_OK;
                else if (f->fault_code == 1) rec->status = HEALTH_WARNING;
                else rec->status = HEALTH_CRITICAL;

                if (f->coolant_temp_offset > 150) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_P0217;
                }
                if (f->oil_pressure_x10 < 15) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_P0115;
                }
            } else if (frame->can_id == CAN_ID_FUEL_STATUS) {
                FuelStatusFrame_t *f = (FuelStatusFrame_t *)frame->data;
                if (f->fault_code == 0) rec->status = HEALTH_OK;
                else if (f->fault_code == 1) rec->status = HEALTH_WARNING;
                else rec->status = HEALTH_CRITICAL;

                if (f->level_pct < 5) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_P0463;
                }
                if (f->rail_pressure_kpa < 200) {
                    rec->dtc_codes[rec->dtc_count++] = DTC_P0087;
                }
            } else if (frame->can_id == CAN_ID_BATTERY_STATUS) {
                BatteryStatusFrame_t *f = (BatteryStatusFrame_t *)frame->data;
                if (f->fault_flags == 0) rec->status = HEALTH_OK;
                else if (f->fault_flags == 1) rec->status = HEALTH_WARNING;
                else rec->status = HEALTH_CRITICAL;
            }
        }
    }
    pthread_mutex_unlock(&g_records_mutex);
}
