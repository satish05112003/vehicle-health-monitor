# Vehicle Health Monitor
## Automotive ECU Digital Twin & Diagnostics Platform

```text
================================================================================
__     __   _     _      _          _   _                 _ _   _     
\ \   / /__| |__ (_) ___| | ___    | | | | ___  __ _  ___| | |_| |__  
 \ \ / / _ \ '_ \| |/ __| |/ _ \   | |_| |/ _ \/ _` |/ _ \ | __| '_ \ 
  \ V /  __/ | | | | (__| |  __/   |  _  |  __/ (_| |  __/ | |_| | | |
   \_/ \___|_| |_|_|\___|_|\___|   |_| |_|\___|\__,_|\___|_|\__|_| |_|
                                                                      
          ___  _       _ _        _   _____         _      
         |   \|(_)__ _(_) |_ __ _| | |_   _|_ __ _(_)_ _   
         | |) | / _` | |  _/ _` | |   | | \ V  V / | ' \  
         |___/|_\__, |_|\__\__,_|_|   |_|  \_/\_/|_|_||_| 
                |___/                                     
================================================================================
```

## Project Overview

Vehicle Health Monitor is a real-time Automotive Digital Twin and Safety Diagnostics Platform. It simulates a distributed network of Electronic Control Units (ECUs) over a Controller Area Network (CAN) bus. The system validates the pre-drive vehicle safety state, monitors sensor anomalies during active driving, and executes deterministic emergency safe-stops when critical faults are detected.

The platform simulates:
* Engine ECU (0x40)
* Brake ECU (0x10)
* ABS ECU (0x20)
* Airbag ECU (0x30)
* Fuel ECU (0x50)
* Battery ECU (BMS, 0x60)

## Key Features

| Feature | Description |
| ------- | ----------- |
| Digital Twin | High-fidelity top-down SVG rendering representing mechanical, electrical, and CAN wiring topologies. |
| CAN Monitoring | Real-time logging of hexadecimal frame telemetry broadcasts from virtual ECUs to a gateway dashboard node. |
| Fault Injection | Interactive panel simulating active sensor overrides (circuit cuts, oil drops, low voltage, communication timeouts). |
| Health Analytics | Calculated vehicle integrity index dynamically reacting to severity-based DTC alerts. |
| Safety Diagnostics | Unified Pre-Drive Safety Inspection checklists validating safety-critical nodes before ignition is allowed. |
| Multi ECU Simulation | Independent simulation tasks representing individual ECU states and telemetry loops. |
| UDS Diagnostics | Secure diagnostic console utilizing ISO-14229 Standard Services (TesterPresent, SessionControl, SecurityAccess, ReadDTC). |

## System Architecture

```text
  [Physical Sensors] (Brakes, Coolant Temp, Fuel float, Battery Cells)
          │
          ▼
     [ECU Nodes] (Brake ECU, Engine ECU, ABS ECU, BMS, SRS, Fuel)
          │
          ▼ (ISO-11898 CAN-FD Broadcasts)
      [CAN Bus] (Virtual CAN Socket Interface / IPC)
          │
          ▼
 [Diagnostics Engine] (DTC compilation & Health Scoring)
          │
          ▼
   [Safety Engine] (Safe Mode Deceleration or Startup Lockouts)
          │
          ▼
[Digital Twin Dashboard] (Next.js Interactive Visual UI)
```

## ECU Network Diagram

```text
     +------------------------------------------------------------------+
     |                       CAN BUS (500 Kbps)                         |
     +---+------------+------------+------------+------------+-------+--+
         |            |            |            |            |       |
   +-----+----+ +-----+----+ +-----+----+ +-----+----+ +-----+----+   │
   |  ENGINE  | |   BRAKE  | |    ABS   | |  BATTERY | |  AIRBAG  |   │
   |   ECU    | |    ECU   | |    ECU   | |   (BMS)  | |  (SRS)   |   │
   |  (0x40)  | |   (0x10) | |   (0x20) | |   (0x60) | |  (0x30)  |   │
   +----------+ +----------+ +----------+ +----------+ +----------+   │
                                                                     │
         +-----------------------------------------------------------+
         |
         v
   +-----+----+
   |DASHBOARD | (Node Gateway / 0x70)
   |  (UI)    | <---> [ WebSockets (Port 4000) ] <---> Web Browser HUD
   +----------+
```

## Technology Stack

### Embedded Layer
| Technology | Purpose |
| ---------- | ------- |
| ANSI C (C99) | High-performance ECU simulation loops, sensor scaling, and DTC management. |
| POSIX Threads | Concurrency modeling representing parallel, asynchronous ECU task executives. |
| IPC / Sockets | Virtual CAN socket bindings transmitting frame structs on Linux loopback interfaces. |

### Frontend Layer
| Technology | Purpose |
| ---------- | ------- |
| Next.js / React | Component-driven UI structure, layout routing, and client-side states. |
| Tailwind CSS | High-fidelity Graphite dashboard styling and responsive grid layouts. |
| Framer Motion | Fluid micro-animations representing wheel rotations, road lines, and alert transitions. |
| Zustand | Fast, lightweight global state store tracking simulation states. |

### Simulation Layer
| Technology | Purpose |
| ---------- | ------- |
| Node.js | Gateway WebSocket server routing client fault commands and mock CAN payloads. |
| Shell / Batch | Platform launcher automation starting services, loading mock streams, and opening local instances. |

## Project Structure

```text
vehicle-health-monitor/
├── common/                # Shared C modules and headers
│   ├── include/           # Network structures and definitions
│   └── src/               # CAN protocol and UDS server handlers
├── ecus/                  # Independent ECU C simulators
│   ├── engine_ecu/        # Engine core RPM and oil temperature loops
│   ├── brake_ecu/         # Brake line pressure and caliper wear tasks
│   └── abs_ecu/           # Anti-lock brake pump task loop
├── dashboard_ecu/         # C-based Dashboard Diagnostic Gateway node
├── fault_injector/        # Command-line utility to push faults to binary state
├── frontend/              # Next.js Dashboard App
│   ├── app/               # Main layout and CSS globals
│   ├── components/        # Interactive HUD components and Digital Twin SVG
│   └── store/             # Zustand Vehicle State Store
├── scripts/               # Gateway WebSocket relay service
├── tests/                 # Unit and integration test suites
│   ├── unit/              # Ring buffer and protocol parsers
│   └── integration/       # Multi-ECU integration assertions
├── run_demo.bat           # Windows demo launcher script
├── run_demo.sh            # Linux demo launcher script
├── SECURITY_AUDIT.md      # Secret scanning audit report
└── README.md              # Project overview and documentation
```

## Digital Twin Workflow

1. **System Wakeup:** Booting the platform initializes the Next.js dev server and WebSocket server.
2. **Pre-Drive Scan:** The vehicle requires running a sequential safety diagnostic check. The dashboard queries the 6 virtual ECUs.
3. **Ignition Authorization:** If health is 100%, the ignition lock resolves, allowing the user to boot the engine (engine idle RPM runs at 850 RPM).
4. **Cruise Phase:** Starting the driving demo simulates linear acceleration up to 62 km/h. Road lanes scroll, tire treads rotate, and gear ratios shift logically.
5. **Fault Injection:** Inserting a fault (e.g. Brake Wire Cut) instantly drops sensor variables to critical ranges (e.g. pressure = 0.0 bar) and sets a DTC code.
6. **Safety Interception:** The Safety Decision Engine intercepts critical DTCs, triggers a safe-stop sequence (decelerating speed by -10 km/h per second), halts the vehicle safely, and opens an OEM Diagnostic overlay.

## Fault Injection Examples

| Fault | Severity | Safety Engine Response | Result |
| ----- | -------- | ---------------------- | ------ |
| Brake Wire Cut | Critical | safe-stop | Speeds drops to 0 km/h. Ignition lockout. |
| Engine Overheat | Critical | safe-stop | Speeds drops to 0 km/h. Coolant block highlights. |
| ABS Sensor Fail | Critical | safe-stop | Disables stability control. Safe deceleration. |
| Low Fuel | Warning | alert notification | Warning card animates in. Vehicle continues driving. |
| Battery Low | Warning | alert notification | Warning card animates in. Vehicle continues driving. |

## Sample Demo Flow

```text
  [Open Application]
          │ (Health Score = 100%)
          ▼
     [Start Demo]
          │ (linear acceleration 0 -> 62 km/h, Gear D4 active)
          ▼
   [Driving Phase]
          │ (Dynamic CAN bus telemetry broadcasts)
          ▼
[Inject Brake Wire Cut]
          │ (DTC_P0220 Active; Brakes turn red on SVG)
          ▼
  [Safe mode Active]
          │ (Deceleration 62 -> 52 -> 42 -> 32 -> 22 -> 12 -> 0 km/h)
          ▼
   [Vehicle Stops]
          │ (Stopped Diagnostic overlay renders troubleshooting actions)
```

## Testing

Run unit and integration test assertions using CTest:

```bash
# Generate CMake build directory
mkdir build && cd build
cmake ..
make

# Run all test suites
ctest -V
```

## Build Instructions

### Linux (Ubuntu/Debian)
Ensure compiler tools and `libsocketcan-dev` are installed:
```bash
sudo apt-get update
sudo apt-get install build-essential cmake
./run_demo.sh
```

### Windows
Start the system using the batch launcher from a PowerShell prompt:
```powershell
# Installs dependencies and launches Node server and Next.js dev portal
.\run_demo.bat
```

### WSL2 (Windows Subsystem for Linux)
To run SocketCAN integration tests on WSL2, load the virtual CAN kernel modules:
```bash
sudo modprobe vcan
sudo ip link add dev vcan0 type vcan
sudo ip link set up vcan0
```

## Screenshots

*Dashboard View (docs/images/dashboard.png)*
*Fault Injection Interface (docs/images/fault-injection.png)*
*CAN Bus Telemetry Stream (docs/images/can-monitor.png)*

## Future Enhancements
* **AI Diagnostics:** Integration of LLM-based assistants reading raw DTC payloads and drafting immediate workshop repair plans.
* **Predictive Maintenance:** Dynamic battery cell telemetry degradation modeling for early thermal runaway identification.
* **Real CAN Hardware:** Interfacing the simulator with physical OBD-II dongles or CANoe hardware networks.
* **OTA Updates:** Secure, virtual firmware-over-the-air binary signing checks using UDS Extended Sessions.
* **Fleet Analytics:** Centralized logging dashboard aggregating telemetry from multiple mock vehicle twins.

## Author
* **Satish Nagalla**
* B.Tech Electronics and Communication Engineering

## License
Distributed under the MIT License. See [LICENSE](LICENSE) for details.
