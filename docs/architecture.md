# System Architecture

This document describes the design, task models, network topologies, and fault latency metrics for the multi-ECU Smart Vehicle Health Monitoring & Pre-Drive Safety Inspection System.

## System Overview

The system consists of 6 virtual Electronic Control Units (ECUs) and 1 Dashboard ECU communicating over a Linux SocketCAN virtual interface (`vcan0`). It runs diagnostic routines simulating real-time vehicle checks prior to vehicle departure.

## CAN Bus Topology

```
             +-----------------+
             |  Dashboard ECU  | (Central Aggregator)
             +--------+--------+
                      |
   ===================+=================== vcan0 Bus
    |       |       |        |       |       |
  +-+-+   +-+-+   +-+-+    +-+-+   +-+-+   +-+-+
  |BRK|   |ABS|   |SRS|    |ENG|   |FUL|   |BMS|
  +---+   +---+   +---+    +---+   +---+   +---+
```

- **BRK:** Brake ECU (0x100 / 0x101)
- **ABS:** Anti-lock Braking System ECU (0x200 / 0x201)
- **SRS:** Airbag ECU (0x300)
- **ENG:** Engine Control Unit (0x400)
- **FUL:** Fuel System ECU (0x500)
- **BMS:** Battery ECU (0x600)

## Task Priorities and Rates

| Task Name | Rate (Period) | Priority | Description |
|-----------|---------------|----------|-------------|
| `vWatchdogTask` | 10ms | High | Inspects task scheduling, triggers Safe State on stall |
| `vSensorReadTask` | 20ms | Medium | Reads physical sensors, updates variables, kicks watchdog |
| `vFaultDetectionTask` | 50ms | Medium | Executes fault checks, logs active DTCs |
| `vCANTransmitTask` | 100ms | Medium-Low | Publishes cyclic CAN frames with payload and CRC-16 |
| `vCANReceiveTask` | Event-driven | Medium | Listens for diagnostic requests and handles UDS frames |
| `vSelfTestTask` | Startup only | Medium | Performs initial ADC sensor checking |
| `vLoggingTask` | 500ms | Low | Logs state updates to stderr |

## Latency Targets

- **Local Fault Detection:** < 50ms
- **CAN Bus Transmission Delay:** < 100ms
- **Watchdog Timeout Interruption:** < 50ms (Safe State entered)
- **Dashboard Timeout Monitoring:** < 1500ms (Lost communication registered)

## AUTOSAR Comparison Table

| Attribute | This System | AUTOSAR Classic |
|-----------|-------------|-----------------|
| **Execution Environment** | Linux POSIX Pthreads | Real-Time Operating System (Osek/VDX) |
| **CAN Protocol Layer** | Custom SocketCAN Wrapper | AUTOSAR CanIf / PduR / CanTp |
| **Diagnostics** | Basic UDS Server Implementation | DCM (Diagnostic Communication Manager) |
| **State Management** | Table-driven FSM | BswM (Basic Software Manager) |
| **Fault Storage** | Ring Buffer file persistence | DEM (Diagnostic Event Manager) |
