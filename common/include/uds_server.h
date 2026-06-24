#ifndef UDS_SERVER_H
#define UDS_SERVER_H

#include "can_protocol.h"

typedef struct {
    EcuNodeId_t ecu_id;
    uint8_t     current_session;       /* 0x01 = defaultSession, 0x03 = extendedSession */
    bool        security_unlocked;
    uint32_t    security_seed;
    uint32_t    security_seed_timestamp;
    uint32_t    security_unlocked_timestamp;
    uint32_t    last_tester_present_timestamp;
    const char *vin;
    const char *serial_num;
    const char *part_num;
    int         (*get_sensor_data)(uint8_t *buf, int max_len);
    void        (*trigger_reset)(void);
} UdsServerInstance_t;

void uds_server_init(UdsServerInstance_t *server, EcuNodeId_t ecu_id,
                     int (*get_sensor_data)(uint8_t *buf, int max_len),
                     void (*trigger_reset)(void));

void uds_server_process_frame(UdsServerInstance_t *server, int sock_fd, const struct can_frame *rx_frame);
void uds_server_tick(UdsServerInstance_t *server);

#endif /* UDS_SERVER_H */
