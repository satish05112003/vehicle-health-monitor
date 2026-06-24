add_library(common STATIC
    src/can_protocol.c
    src/ecu_state_machine.c
    src/watchdog.c
    src/ring_buffer.c
    src/logger.c
    src/dtc_manager.c
    src/uds_server.c
)
target_include_directories(common PUBLIC include)
target_link_libraries(common PRIVATE Threads::Threads)
