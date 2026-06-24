cmake_minimum_required(VERSION 3.20)
project(SmartVehicleHealthMonitor C)

set(CMAKE_C_STANDARD 11)
set(CMAKE_C_STANDARD_REQUIRED ON)

# Compiler warnings and security hardening flags
set(CMAKE_C_FLAGS "${CMAKE_C_FLAGS} -Wall -Wextra -Wpedantic -Werror -Wstack-usage=4096 -fstack-protector-strong -D_FORTIFY_SOURCE=2")

option(ENABLE_ASAN "Enable AddressSanitizer and UndefinedBehaviorSanitizer" OFF)
if(ENABLE_ASAN)
    set(CMAKE_C_FLAGS "${CMAKE_C_FLAGS} -fsanitize=address,undefined")
    set(CMAKE_EXE_LINKER_FLAGS "${CMAKE_EXE_LINKER_FLAGS} -fsanitize=address,undefined")
endif()

if(WIN32)
    # Define __USE_MINGW_ANSI_STDIO to support %llu format specifiers
    add_compile_definitions(__USE_MINGW_ANSI_STDIO=1)
    # Forced include of win_compat.h
    add_compile_options(-include ${CMAKE_SOURCE_DIR}/common/include/win_compat.h)
endif()

find_package(Threads REQUIRED)

enable_testing()

add_subdirectory(common)
add_subdirectory(ecus/brake_ecu)
add_subdirectory(ecus/abs_ecu)
add_subdirectory(ecus/airbag_ecu)
add_subdirectory(ecus/engine_ecu)
add_subdirectory(ecus/fuel_ecu)
add_subdirectory(ecus/battery_ecu)
add_subdirectory(dashboard_ecu)
add_subdirectory(fault_injector)
add_subdirectory(tests)
