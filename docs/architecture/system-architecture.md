# System Architecture

This document describes the design and software architecture of the **Vehicle Health Monitor (VHM)** platform. The platform is designed to model a vehicle's primary electronic and mechanical domains using a distributed simulation pattern.

---

## Architecture Overview

The platform uses a layered software pattern spanning embedded C simulators, a SocketCAN interface abstraction, a Node.js WebSocket gateway, and a Next.js digital twin frontend dashboard.

```text
+-------------------------------------------------------------------+
|                           Presentation                            |
|       Next.js SPA UI | Zustand State Store | SVG Digital Twin      |
+---------------------------------+---------------------------------+
                                  ^
                                  | (WebSockets - JSON Protocol)
+---------------------------------+---------------------------------+
|                        Middleware Gateway                         |
|         Node.js Relay Service | /tmp/ecu_faults.bin IPC          |
+---------------------------------+---------------------------------+
|                                 | (Localhost CAN / IPC socket)    |
|                                 v                                 |
|                      +-----------------------+                    |
|                      v                       v                    |
|             +--------+--------+    +---------+-------+            |
|             |   Engine ECU    |    |    Brake ECU    |            |
|             |  (ECU_ID: 0x40) |    |  (ECU_ID: 0x10) |            |
|             +--------+--------+    +---------+-------+            |
|                      |                       |                    |
|                      +-----------+-----------+                    |
|                                  | (CAN frames / struct buffers)  |
|                                  v                                |
|                        [ virtual CAN Bus ]                        |
+-------------------------------------------------------------------+
```

---

## 1. Embedded Layer (C Simulation)

Each Electronic Control Unit (ECU) is modeled as a standalone daemon written in C99:
* **Concurrency:** ECUs utilize POSIX threads (`pthread`) to separate task executives (e.g., sensor collection, CAN frame compilation, and UDS response servers).
* **Scheduling:** Tasks are scheduled at cyclic intervals (100ms for high-frequency throttle/brake status, 500ms for temperature and fuel monitoring).
* **Sensor Scaling:** Raw ADC integers are converted into calibrated engineering units (e.g., voltage to pressure bar, resistance to temperature °C).

---

## 2. Network Layer (CAN Protocols)

The virtual ECUs communicate using Controller Area Network (CAN) frames:
* **Frame Structure:** Leverages standard 11-bit identifiers for diagnostic broadcasts and ECU heartbeats.
* **ECU Identifiers:**
  * `0x10`: Brake ECU
  * `0x20`: ABS ECU
  * `0x30`: Airbag ECU (SRS)
  * `0x40`: Engine ECU
  * `0x50`: Fuel ECU
  * `0x60`: Battery ECU (BMS)
  * `0x70`: Central Dashboard Gateway
* **Virtual SocketCAN:** Under Linux, frames are transmitted over raw sockets bound to `vcan0` interface. Under Windows, frames are transmitted to the Node.js middleware gateway using loopback Socket protocols or IPC file writes (`/tmp/ecu_faults.bin`).

---

## 3. Safety & Decision Engine

VHM integrates a deterministic Safety Decision Engine that categorizes fault codes (DTCs) into severity tiers:

### Pre-Drive Diagnostics
1. The Central Gateway broadcasts an inspection request to all nodes.
2. Each node executes self-tests on sensor resistances and wiring loops.
3. If any node returns a **Critical** fault:
   * The Gateway flags the cockpit as `UNSAFE TO DRIVE`.
   * Ignition is locked out, disabling engine starting.

### Active Drive Diagnostics
1. If a **Warning** fault (e.g., Low Fuel) is injected:
   * The dashboard registers the DTC in active history.
   * A warning light glows, but speed remains unconstrained.
2. If a **Critical** fault (e.g., Brake Wire Cut) is injected:
   * The Safety Engine flags the state as `SAFE_MODE`.
   * A cyclic deceleration thread reduces vehicle speed by `-10 km/h` every 1 second.
   * Upon reaching `0 km/h`, the status transitions to `STOPPED` and triggers a diagnostic shutdown overlay.

---

## 4. Diagnostics & UDS Interface

VHM implements the Unified Diagnostic Services (UDS) protocol based on the **ISO-14229 standard**:
* **Service 0x10 (Session Control):** Allows switching from Default Session to Extended Diagnostic Session.
* **Service 0x27 (Security Access):** Protects sensitive operations (like ECU Hard Reset) using a seed-key challenge.
* **Service 0x19 (Read DTC):** Requests list of active and history Diagnostic Trouble Codes (DTCs) from the nodes.
* **Service 0x14 (Clear DTC):** Clears trouble code memory and returns status back to nominal.
