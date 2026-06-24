# Repository Summary & Interview Study Guide

This document provides a technical summary of the **Vehicle Health Monitor (VHM)** codebase, designed to serve as an interview preparation guide for roles in Automotive Software Engineering, Embedded Systems, and Connected Diagnostics.

---

## 1. Project Description
**Vehicle Health Monitor (VHM)** is a real-time, distributed automotive digital twin and diagnostic simulation platform. It models a vehicle's local ECU network using standard Controller Area Network (CAN) bus protocols. VHM provides an interactive web-based Cockpit HUD detailing mechanical, electrical, safety, and CAN views, allowing developers to inject hardware faults (e.g. Brake Wire Cuts, Overheating) and observe safety-critical shutdowns and diagnostics in real time.

---

## 2. Platform Architecture

```text
       +---------------------------------------------------------+
       |                  Next.js Web Browser HUD                |
       |                (Zustand State & SVG Twin)               |
       +----------------------------+----------------------------+
                                    ^
                                    | (JSON over WebSockets: Port 4000)
       +----------------------------+----------------------------+
       |                Node.js WebSocket Server                 |
       |          Gateway Router & CAN Heartbeat Generator       |
       +----------------------------+----------------------------+
                                    ^
                                    | (IPC Socket / socketcan / files)
       +----------------------------+----------------------------+
       |                  Virtual CAN Network (vcan0)            |
       +-----+----------------+---------------+----------------+--+
             |                |               |                |
       +-----+----+     +-----+----+    +-----+----+     +-----+----+
       |  ENGINE  |     |  BRAKE   |    |   ABS    |     |   BMS    |
       |   ECU    |     |   ECU    |    |   ECU    |     |   ECU    |
       |  (0x40)  |     |  (0x10)  |    |  (0x20)  |     |  (0x60)  |
       +----------+     +----------+    +----------+     +----------+
```

---

## 3. Technology Stack

### Embedded Systems (C Layer)
* **Standards:** ANSI C (C99) compiling under strict GCC parameters (`-Wall -Wextra -Wpedantic -Werror`).
* **Concurrency:** POSIX threads (`pthread`) running separate cyclic task loops (100ms/500ms intervals).
* **Testing:** Unity Unit Test framework and CTest suite.
* **Hardening:** Static analysis stack protection (`-Wstack-usage=4096`, `-fstack-protector-strong`).

### Network & Diagnostics Protocol
* **Bus Protocol:** Simulated CAN-FD network using loopback sockets.
* **DTC Standard:** Automotive alphanumeric trouble code formats (`P0220`, `C0110`, `U0100`).
* **Diagnostics Protocol:** ISO-14229 Unified Diagnostic Services (UDS) implementing Session Control, Security challenge seeds, and DTC retrieval.

### Digital Twin Interface (Frontend)
* **Framework:** Next.js, React, Zustand state store.
* **Styling:** CSS variables, custom keyframes for tread/lane scrolling.
* **Animation:** Hardware-accelerated SVG layer transforms.

---

## 4. Key Automotive Interview Talking Points

### For Bosch, Continental & Hyundai (Chassis & Body Domain)
* **Safe-Stop Implementation:** Discuss the Safety Engine logic. Explain how the platform handles high-risk failures (e.g. Brake Sensor Wire Cut). The system detects `DTC_P0220`, transitions to `SAFE_MODE`, and decelerates the car by `-10 km/h` per second tick down to a safe stop, preventing system lockouts.
* **DTC Categorization:** Explain how chassis control logic distinguishes between active drivable warnings (e.g. Low Fuel) and critical shutdown triggers (e.g. ABS sensor failure).

### For Qualcomm & Harman (Infotainment & Telematics Gateway)
* **CAN Gateway Translation:** Explain how the central Dashboard ECU (0x70) acts as an OBD gateway, translating raw hex CAN frames from the virtual bus into JSON payloads routed over WebSockets to represent the dashboard's gauges and visual digital twin.
* **UI Responsiveness:** Discuss how wheel spin durations and road scroll frequencies are bound dynamically to CSS variables (`--wheel-speed` and `--road-speed`) mapped to the current speed state.

### For Mercedes-Benz R&D & Tata Technologies (Diagnostics & Security)
* **UDS Session Control & Challenging:** Explain how the virtual UDS console implements ISO-14229 services. Detail how changing sessions (`0x10 03`) and executing privileged resets (`0x11 01`) require completing a challange-response seed key generation (`0x27 01` / `0x27 02`) using atomic bitwise keys.
* **Stack Hardening:** Explain the refactoring of the report generator: how local stack buffers were replaced by streaming file descriptors (`generate_report_stream`), reducing the function stack footprint under 4KB to protect against stack-overflow attacks in resource-constrained embedded systems.
