#ifndef DTC_CODES_H
#define DTC_CODES_H

#include <stdint.h>
#include <stdbool.h>
#include "can_protocol.h"

/* DTC CODES (hex values) */
#define DTC_P0220 0x0220 /* Brake pressure sensor circuit fault */
#define DTC_P0571 0x0571 /* Brake pressure too low / fluid leak suspected */
#define DTC_C0040 0xC040 /* ABS right front speed sensor open circuit */
#define DTC_C0041 0xC041 /* ABS left front speed sensor open circuit */
#define DTC_C0044 0xC044 /* ABS right rear speed sensor circuit fault */
#define DTC_C0045 0xC045 /* ABS left rear speed sensor circuit fault */
#define DTC_C0110 0xC110 /* ABS pump motor circuit fault */
#define DTC_B0001 0xB001 /* Driver airbag circuit open (squib) */
#define DTC_B0002 0xB002 /* Passenger airbag circuit fault */
#define DTC_P0115 0x0115 /* Engine coolant temperature sensor circuit */
#define DTC_P0217 0x0217 /* Engine coolant temperature too high */
#define DTC_P0087 0x0087 /* Fuel rail pressure too low */
#define DTC_P0463 0x0463 /* Fuel level sensor high input */
#define DTC_U0100 0xD100 /* Lost communication with Engine ECU */
#define DTC_U0110 0xD110 /* Lost communication with ABS ECU */
#define DTC_U0121 0xD121 /* Lost communication with Brake ECU */
#define DTC_U0140 0xD140 /* Lost communication with Body Control Module */

/* DTC LIFECYCLE */
typedef enum {
    DTC_PENDING,
    DTC_CONFIRMED,
    DTC_STORED,
    DTC_CLEARED
} DtcStatus_t;

/* DTC RECORD STRUCT */
typedef struct {
    uint32_t     code;
    DtcStatus_t  status;
    EcuNodeId_t  source_ecu;
    uint32_t     timestamp_ms;
    uint8_t      occurrence_count;
} DtcRecord_t;

/* FUNCTIONS */
void     dtc_manager_init(void);
int      dtc_store(EcuNodeId_t ecu, uint32_t code, DtcStatus_t status);
int      dtc_clear(uint32_t code);
int      dtc_clear_all(void);
int      dtc_get_confirmed(DtcRecord_t *buf, int max_count);
bool     dtc_is_active(uint32_t code);

/* Helper to convert DTC code to string representation */
const char * dtc_to_string(uint32_t code);

#endif /* DTC_CODES_H */
