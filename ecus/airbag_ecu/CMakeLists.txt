add_executable(airbag_ecu src/main.c src/airbag_ecu.c src/airbag_sensor.c src/airbag_tasks.c)
target_include_directories(airbag_ecu PRIVATE include ../../common/include)
target_link_libraries(airbag_ecu PRIVATE common Threads::Threads)
