add_executable(brake_ecu src/main.c src/brake_ecu.c src/brake_sensor.c src/brake_tasks.c)
target_include_directories(brake_ecu PRIVATE include ../../common/include)
target_link_libraries(brake_ecu PRIVATE common Threads::Threads)
