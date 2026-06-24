add_library(unity STATIC unity.c)
target_include_directories(unity PUBLIC .)

# Unit tests
add_executable(test_state_machine unit/test_state_machine.c)
target_link_libraries(test_state_machine PRIVATE unity common Threads::Threads)
add_test(NAME test_state_machine COMMAND test_state_machine)

add_executable(test_ring_buffer unit/test_ring_buffer.c)
target_link_libraries(test_ring_buffer PRIVATE unity common Threads::Threads)
add_test(NAME test_ring_buffer COMMAND test_ring_buffer)

add_executable(test_can_protocol unit/test_can_protocol.c)
target_link_libraries(test_can_protocol PRIVATE unity common Threads::Threads)
add_test(NAME test_can_protocol COMMAND test_can_protocol)

add_executable(test_health_aggregator
    unit/test_health_aggregator.c
    ../dashboard_ecu/src/health_aggregator.c
)
target_include_directories(test_health_aggregator PRIVATE ../dashboard_ecu/include)
target_link_libraries(test_health_aggregator PRIVATE unity common Threads::Threads)
add_test(NAME test_health_aggregator COMMAND test_health_aggregator)

# Integration tests
add_executable(test_brake_to_dashboard integration/test_brake_to_dashboard.c)
target_link_libraries(test_brake_to_dashboard PRIVATE unity common Threads::Threads)
target_compile_definitions(test_brake_to_dashboard PRIVATE
    PATH_BRAKE_ECU="$<TARGET_FILE:brake_ecu>"
    PATH_DASHBOARD_ECU="$<TARGET_FILE:dashboard_ecu>"
)
add_test(NAME test_brake_to_dashboard COMMAND test_brake_to_dashboard)

add_executable(test_full_health_check integration/test_full_health_check.c)
target_link_libraries(test_full_health_check PRIVATE unity common Threads::Threads)
target_compile_definitions(test_full_health_check PRIVATE
    PATH_BRAKE_ECU="$<TARGET_FILE:brake_ecu>"
    PATH_ABS_ECU="$<TARGET_FILE:abs_ecu>"
    PATH_AIRBAG_ECU="$<TARGET_FILE:airbag_ecu>"
    PATH_ENGINE_ECU="$<TARGET_FILE:engine_ecu>"
    PATH_FUEL_ECU="$<TARGET_FILE:fuel_ecu>"
    PATH_BATTERY_ECU="$<TARGET_FILE:battery_ecu>"
    PATH_DASHBOARD_ECU="$<TARGET_FILE:dashboard_ecu>"
    PATH_FAULT_INJECTOR="$<TARGET_FILE:fault_injector>"
)
add_test(NAME test_full_health_check COMMAND test_full_health_check)
