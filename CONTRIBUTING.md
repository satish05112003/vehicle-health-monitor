# Contributing to Vehicle Health Monitor

First off, thank you for considering contributing to the **Vehicle Health Monitor (VHM)** platform! VHM is built to simulate realistic automotive architectures, and we welcome contributions to improve the embedded layer, network simulation, safety logic, or Next.js user interfaces.

---

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

---

## How Can I Contribute?

### 1. Reporting Bugs
* Check the existing issues and changelogs to verify the bug hasn't been fixed yet.
* Open an issue with a clear description, details of your execution environment (e.g., Linux SocketCAN vs. Windows emulation), reproduction steps, and diagnostic log snippets.

### 2. Suggesting Enhancements
* Open an issue outlining the proposed feature, the specific ECU or UI component affected, and the automotive use case (e.g., J1939 protocols, extra sensor parameters, OBD-II interfaces).

### 3. Pull Requests
* Fork the repository and create your branch from `main`.
* Ensure that any C code changes compile cleanly with `-Wall -Wextra -Wpedantic -Werror`.
* Follow our coding style standards (outlined below).
* Write and update unit tests for any new protocol parsers or math routines.
* Document new DTCs or UDS commands inside `docs/architecture/ecu-network.md`.

---

## Code Style Guidelines

### Embedded C Layer
We follow a structured, safety-oriented embedded C coding style:
* **Formatting:** Use `.clang-format` rules. Indentation is 4 spaces (no tabs).
* **Naming Conventions:**
  * Type definitions suffix with `_t` (e.g., `EcuNodeId_t`).
  * Variables use snake_case (e.g., `coolant_temp_c`).
  * Constants and macros use UPPERCASE (e.g., `MAX_CAN_PAYLOAD`).
* **Memory Safety:** Avoid stack allocation arrays greater than 256 bytes in cyclic threads. Prefer streaming buffers or heap allocations to prevent stack overflow violations under `-Wstack-usage`.

### Frontend & Gateway Layers
We follow modern web standards for JavaScript, TypeScript, and CSS:
* **Formatting:** Prettier and ESLint configurations.
* **Component standards:** Define responsive, clean JSX components. Theme colors must strictly adhere to the Graphite palette (Graphite `#292823`, Dusty Grey `#d7d7d7`, Cerulean `#00698C`).

---

## Local Development Workflow

1. **Verify C changes compile and pass tests:**
   ```bash
   mkdir build && cd build
   cmake ..
   make
   ctest -V
   ```
2. **Verify Next.js build type-checks cleanly:**
   ```bash
   cd frontend
   npm install
   npm run build
   ```
3. **Launch the unified demo flow to test IPC and Socket connections:**
   * On Windows: `.\run_demo.bat`
   * On Linux: `./run_demo.sh`
