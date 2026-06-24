add_executable(engine_ecu src/main.c src/engine_ecu.c src/engine_sensor.c src/engine_tasks.c)
target_include_directories(engine_ecu PRIVATE include ../../common/include)
target_link_libraries(engine_ecu PRIVATE common Threads::Threads)
