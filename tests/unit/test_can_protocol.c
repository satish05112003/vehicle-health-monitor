#include "unity.h"
#include "can_protocol.h"
#include <stdio.h>
#include <string.h>

void test_crc16_known_values(void) {
    const uint8_t data[] = "123456789";
    uint16_t crc = can_compute_crc16(data, 9);
    TEST_ASSERT_EQUAL(0x29B1, crc);
}

void test_brake_frame_pack_unpack_roundtrip(void) {
    BrakeStatusFrame_t frame;
    frame.brake_pressure_bar_x10 = 1500;
    frame.fluid_level_pct = 95;
    frame.fault_code_bitmask = 0;
    frame.pad_wear_pct = 20;
    frame.brake_temp_offset = 65; /* 25°C + 40 offset */
    frame.crc16 = 0;

    frame.crc16 = can_compute_crc16((const uint8_t *)&frame, sizeof(BrakeStatusFrame_t) - 2);

    uint8_t buffer[8];
    memcpy(buffer, &frame, sizeof(BrakeStatusFrame_t));

    BrakeStatusFrame_t unpacked;
    memcpy(&unpacked, buffer, sizeof(BrakeStatusFrame_t));

    uint16_t unpacked_rx_crc = unpacked.crc16;
    unpacked.crc16 = 0;
    uint16_t calc_crc = can_compute_crc16((const uint8_t *)&unpacked, sizeof(BrakeStatusFrame_t) - 2);

    TEST_ASSERT_EQUAL(unpacked_rx_crc, calc_crc);
    TEST_ASSERT_EQUAL(1500, unpacked.brake_pressure_bar_x10);
    TEST_ASSERT_EQUAL(95, unpacked.fluid_level_pct);
}

void test_can_id_priority_ordering(void) {
    TEST_ASSERT_TRUE(CAN_ID_BRAKE_STATUS < CAN_ID_ABS_STATUS);
    TEST_ASSERT_TRUE(CAN_ID_ABS_STATUS < CAN_ID_AIRBAG_STATUS);
    TEST_ASSERT_TRUE(CAN_ID_AIRBAG_STATUS < CAN_ID_ENGINE_STATUS);
}

int main(void) {
    UNITY_BEGIN();
    RUN_TEST(test_crc16_known_values);
    RUN_TEST(test_brake_frame_pack_unpack_roundtrip);
    RUN_TEST(test_can_id_priority_ordering);
    return UNITY_END();
}
