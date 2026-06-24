#include "uds_server.h"
#include "dtc_codes.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

static void send_negative_response(int sock_fd, EcuNodeId_t ecu_id, uint8_t service_id, uint8_t nrc) {
    (void)ecu_id;
    uint8_t tx_data[8];
    memset(tx_data, 0, sizeof(tx_data));
    tx_data[0] = 3;    /* Number of bytes following */
    tx_data[1] = 0x7F; /* Negative Response SID */
    tx_data[2] = service_id;
    tx_data[3] = nrc;
    can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
}

void uds_server_init(UdsServerInstance_t *server, EcuNodeId_t ecu_id,
                     int (*get_sensor_data)(uint8_t *buf, int max_len),
                     void (*trigger_reset)(void)) {
    server->ecu_id = ecu_id;
    server->current_session = 0x01; /* defaultSession */
    server->security_unlocked = false;
    server->security_seed = 0;
    server->security_seed_timestamp = 0;
    server->security_unlocked_timestamp = 0;
    
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    uint32_t now = (uint32_t)(ts.tv_sec * 1000 + ts.tv_nsec / 1000000);
    server->last_tester_present_timestamp = now;

    server->vin = "SALEA123456789012";
    server->serial_num = "ECU123456";
    server->part_num = "PART123";
    server->get_sensor_data = get_sensor_data;
    server->trigger_reset = trigger_reset;
}

void uds_server_process_frame(UdsServerInstance_t *server, int sock_fd, const struct can_frame *rx_frame) {
    if (rx_frame->can_id != CAN_ID_UDS_REQUEST) {
        return;
    }

    /* Byte 0: length of UDS data following
       Byte 1: Service ID
       Byte 2: Target ECU Node ID
       So frame->data[2] contains target ECU. */
    if (rx_frame->data[2] != server->ecu_id) {
        return;
    }

    uint8_t len = rx_frame->data[0];
    if (len < 2) {
        /* Invalid length */
        return;
    }

    uint8_t sid = rx_frame->data[1];
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    uint32_t now = (uint32_t)(ts.tv_sec * 1000 + ts.tv_nsec / 1000000);

    switch (sid) {
        case 0x10: { /* DiagnosticSessionControl */
            uint8_t subfunc = rx_frame->data[3];
            if (subfunc == 0x01 || subfunc == 0x03) {
                server->current_session = subfunc;
                server->security_unlocked = false; /* Lock security on session change */
                server->last_tester_present_timestamp = now;

                uint8_t tx_data[8];
                memset(tx_data, 0, sizeof(tx_data));
                tx_data[0] = 3;
                tx_data[1] = 0x50; /* 0x10 + 0x40 */
                tx_data[2] = server->ecu_id;
                tx_data[3] = subfunc;
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
            } else {
                send_negative_response(sock_fd, server->ecu_id, 0x10, 0x12); /* subFunctionNotSupported */
            }
            break;
        }

        case 0x11: { /* ECUReset */
            uint8_t subfunc = rx_frame->data[3];
            if (server->current_session != 0x03) {
                send_negative_response(sock_fd, server->ecu_id, 0x11, 0x7E); /* subFunctionNotSupportedInActiveSession */
                break;
            }

            if (subfunc == 0x01) { /* hardReset */
                uint8_t tx_data[8];
                memset(tx_data, 0, sizeof(tx_data));
                tx_data[0] = 3;
                tx_data[1] = 0x51; /* 0x11 + 0x40 */
                tx_data[2] = server->ecu_id;
                tx_data[3] = 0x01;
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);

                /* Trigger resetting */
                if (server->trigger_reset) {
                    server->trigger_reset();
                }
            } else {
                send_negative_response(sock_fd, server->ecu_id, 0x11, 0x12); /* subFunctionNotSupported */
            }
            break;
        }

        case 0x14: { /* ClearDiagnosticInformation */
            uint32_t group = ((uint32_t)rx_frame->data[3] << 16) | 
                             ((uint32_t)rx_frame->data[4] << 8) | 
                             (uint32_t)rx_frame->data[5];
            if (group == 0xFFFFFF) {
                dtc_clear_all();
                uint8_t tx_data[8];
                memset(tx_data, 0, sizeof(tx_data));
                tx_data[0] = 2;
                tx_data[1] = 0x54; /* 0x14 + 0x40 */
                tx_data[2] = server->ecu_id;
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
            } else {
                send_negative_response(sock_fd, server->ecu_id, 0x14, 0x31); /* requestOutOfRange */
            }
            break;
        }

        case 0x19: { /* ReadDTCInformation */
            uint8_t subfunc = rx_frame->data[3];
            if (subfunc == 0x02) { /* reportDTCByStatusMask */
                DtcRecord_t confirmed_dtcs[2];
                int count = dtc_get_confirmed(confirmed_dtcs, 2);

                uint8_t tx_data[8];
                memset(tx_data, 0, sizeof(tx_data));
                tx_data[1] = 0x59; /* 0x19 + 0x40 */
                tx_data[2] = server->ecu_id;
                tx_data[3] = 0x02;
                tx_data[4] = 0x08; /* DTC Status Availability Mask */

                if (count == 0) {
                    tx_data[0] = 4; /* data size = SID + ECU + SUB + MASK = 4 */
                } else if (count == 1) {
                    tx_data[0] = 7;
                    tx_data[5] = (confirmed_dtcs[0].code >> 8) & 0xFF;
                    tx_data[6] = confirmed_dtcs[0].code & 0xFF;
                    tx_data[7] = 0x08; /* Confirmed mask */
                } else {
                    tx_data[0] = 7; /* fit as much as we can in 1 frame */
                    tx_data[5] = (confirmed_dtcs[0].code >> 8) & 0xFF;
                    tx_data[6] = confirmed_dtcs[0].code & 0xFF;
                    tx_data[7] = 0x08;
                }
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
            } else {
                send_negative_response(sock_fd, server->ecu_id, 0x19, 0x12); /* subFunctionNotSupported */
            }
            break;
        }

        case 0x22: { /* ReadDataByIdentifier */
            uint16_t did = ((uint16_t)rx_frame->data[3] << 8) | rx_frame->data[4];
            uint8_t tx_data[8];
            memset(tx_data, 0, sizeof(tx_data));

            tx_data[1] = 0x62; /* 0x22 + 0x40 */
            tx_data[2] = server->ecu_id;
            tx_data[3] = (did >> 8) & 0xFF;
            tx_data[4] = did & 0xFF;

            if (did == 0xF190) { /* VIN */
                tx_data[0] = 7;
                memcpy(&tx_data[5], server->vin, 3); /* only 3 bytes fit */
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
            } else if (did == 0xF18C) { /* ECU Serial Number */
                tx_data[0] = 8;
                memcpy(&tx_data[5], server->serial_num, 3);
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
            } else if (did == 0xF187) { /* Vehicle Manufacturer Spare Part Number */
                tx_data[0] = 8;
                memcpy(&tx_data[5], server->part_num, 3);
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
            } else if (did == 0x0100) { /* Current sensor values */
                uint8_t sensor_buf[3];
                int s_len = 0;
                if (server->get_sensor_data) {
                    s_len = server->get_sensor_data(sensor_buf, 3);
                }
                tx_data[0] = (uint8_t)(4 + s_len);
                if (s_len > 0) {
                    memcpy(&tx_data[5], sensor_buf, s_len);
                }
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
            } else {
                send_negative_response(sock_fd, server->ecu_id, 0x22, 0x31); /* requestOutOfRange */
            }
            break;
        }

        case 0x27: { /* SecurityAccess */
            uint8_t subfunc = rx_frame->data[3];
            if (subfunc == 0x01) { /* requestSeed */
                uint32_t seed = (uint32_t)rand();
                if (seed == 0) seed = 1;
                server->security_seed = seed;
                server->security_seed_timestamp = now;

                uint8_t tx_data[8];
                memset(tx_data, 0, sizeof(tx_data));
                tx_data[0] = 7;
                tx_data[1] = 0x67; /* 0x27 + 0x40 */
                tx_data[2] = server->ecu_id;
                tx_data[3] = 0x01;
                tx_data[4] = (seed >> 24) & 0xFF;
                tx_data[5] = (seed >> 16) & 0xFF;
                tx_data[6] = (seed >> 8) & 0xFF;
                tx_data[7] = seed & 0xFF;
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
            } else if (subfunc == 0x02) { /* sendKey */
                uint32_t key = ((uint32_t)rx_frame->data[4] << 24) | 
                               ((uint32_t)rx_frame->data[5] << 16) | 
                               ((uint32_t)rx_frame->data[6] << 8) | 
                               (uint32_t)rx_frame->data[7];
                uint32_t expected = server->security_seed ^ 0xA5A5A5A5;
                if (server->security_seed != 0 && key == expected && (now - server->security_seed_timestamp < 10000)) {
                    server->security_unlocked = true;
                    server->security_unlocked_timestamp = now;
                    server->security_seed = 0; /* Clear seed */

                    uint8_t tx_data[8];
                    memset(tx_data, 0, sizeof(tx_data));
                    tx_data[0] = 4;
                    tx_data[1] = 0x67;
                    tx_data[2] = server->ecu_id;
                    tx_data[3] = 0x02;
                    tx_data[4] = 0x00; /* success */
                    can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
                } else {
                    send_negative_response(sock_fd, server->ecu_id, 0x27, 0x35); /* invalidKey */
                }
            } else {
                send_negative_response(sock_fd, server->ecu_id, 0x27, 0x12); /* subFunctionNotSupported */
            }
            break;
        }

        case 0x3E: { /* TesterPresent */
            uint8_t subfunc = rx_frame->data[3];
            if (subfunc == 0x00) {
                server->last_tester_present_timestamp = now;
                uint8_t tx_data[8];
                memset(tx_data, 0, sizeof(tx_data));
                tx_data[0] = 3;
                tx_data[1] = 0x7E; /* 0x3E + 0x40 */
                tx_data[2] = server->ecu_id;
                tx_data[3] = subfunc;
                can_send_frame(sock_fd, CAN_ID_UDS_RESPONSE, tx_data, 8);
            } else {
                send_negative_response(sock_fd, server->ecu_id, 0x3E, 0x12); /* subFunctionNotSupported */
            }
            break;
        }

        default: {
            send_negative_response(sock_fd, server->ecu_id, sid, 0x11); /* serviceNotSupported */
            break;
        }
    }
}

void uds_server_tick(UdsServerInstance_t *server) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    uint32_t now = (uint32_t)(ts.tv_sec * 1000 + ts.tv_nsec / 1000000);

    /* Unlock security timeout after 30 seconds */
    if (server->security_unlocked) {
        if (now - server->security_unlocked_timestamp > 30000) {
            server->security_unlocked = false;
        }
    }

    /* Session timeout: drop back to default session if no TesterPresent for 5 seconds in extended session */
    if (server->current_session == 0x03) {
        if (now - server->last_tester_present_timestamp > 5000) {
            server->current_session = 0x01;
            server->security_unlocked = false;
        }
    }
}
