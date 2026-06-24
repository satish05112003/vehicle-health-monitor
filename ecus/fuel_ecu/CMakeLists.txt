add_executable(fuel_ecu src/main.c src/fuel_ecu.c src/fuel_sensor.c src/fuel_tasks.c)
target_include_directories(fuel_ecu PRIVATE include ../../common/include)
target_link_libraries(fuel_ecu PRIVATE common Threads::Threads)
