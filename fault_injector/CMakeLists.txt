add_executable(fault_injector src/main.c src/fault_scenarios.c)
target_include_directories(fault_injector PRIVATE include ../common/include)
target_link_libraries(fault_injector PRIVATE common Threads::Threads)
