add_executable(abs_ecu src/main.c src/abs_ecu.c src/abs_sensor.c src/abs_tasks.c)
target_include_directories(abs_ecu PRIVATE include ../../common/include)
target_link_libraries(abs_ecu PRIVATE common Threads::Threads)
