add_executable(dashboard_ecu src/main.c src/dashboard_ecu.c src/health_aggregator.c src/report_generator.c)
target_include_directories(dashboard_ecu PRIVATE include ../../common/include)
target_link_libraries(dashboard_ecu PRIVATE common Threads::Threads)
