# Changelog

All notable changes to this project will be documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] - 2026-06-24

### Added
- Core ECU simulation engine written in ANSI C simulating Engine Core, Brakes, ABS, Airbags, Fuel, and Battery domains.
- Embedded tasks utilizing POSIX threads (`pthread`) for asynchronous sensor polling and cyclic frame broadcasting.
- Controller Area Network (CAN) packet simulation transmitting dynamic status payloads.
- High-fidelity Next.js Digital Twin Cockpit displaying top-down styling for mechanical, electrical, safety, and network layers.
- Real-time diagnostic evaluation checklist for Pre-Drive inspections.
- Unified Diagnostic Services (UDS) Console implementing ISO-14229 services (TesterPresent, SessionControl, SecurityAccess, ReadDTC).
- Safety Decision Engine supporting active warning indicators and safe-stop emergency deceleration down to 0 km/h.
- Real-Time Alert Center displaying severity-based warning/critical DTC alert cards.
- Multi-platform command launchers (`run_demo.bat` and `run_demo.sh`) establishing Node WebSockets and Next.js dev portals natively.

### Changed
- Standardized project branding on "Vehicle Health Monitor / Automotive ECU Digital Twin / Real-Time Safety Diagnostics Platform", removing references to Nexus and Aether.

### Fixed
- Resolved duplicate React mapping key issues within `CockpitView` drawer systems and checkpoints.
- Fixed stack memory usage overflow inside C-based diagnostic report generators by switching from local array buffers to streaming output pipelines.
- Redesigned unit tests validating ring buffers under overwrite-on-full concurrency constraints to ensure thread safety and block deadlock conditions.
- Upgraded CTest integration tests to resolve absolute execution paths using CMake configuration macros.
