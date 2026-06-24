add_executable(battery_ecu src/main.c src/battery_ecu.c src/battery_sensor.c src/battery_tasks.c)
target_include_directories(battery_ecu PRIVATE include ../../common/include)
target_link_libraries(battery_ecu PRIVATE common Threads::Threads)
