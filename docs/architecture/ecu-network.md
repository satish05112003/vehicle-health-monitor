# ECU Network & CAN Bus Protocol Specification

This document defines the Controller Area Network (CAN) and Unified Diagnostic Services (UDS) specifications for the **Vehicle Health Monitor** distributed system.

---

## 1. Physical Layer & Bus Topology

The virtual network models a high-speed CAN bus operating at **500 Kbps** with 120-ohm termination resistors at both physical ends of the line.

```text
  [120 Ohm]                                                              [120 Ohm]
  Terminator                                                             Terminator
     │                                                                       │
 ────┴───────────┬──────────────┬──────────────┬──────────────┬──────────────┴──── CAN_H
                 │              │              │              │
                ┌┴┐            ┌┴┐            ┌┴┐            ┌┴┐
                │ │ Transceiver│ │ Transceiver│ │ Transceiver│ │ Transceiver
                └┬┘            └┬┘            └┬┘            └┬┘
                 │              │              │              │
             ┌───┴───┐      ┌───┴───┐      ┌───┴───┐      ┌───┴───┐
             │ENGINE │      │ BRAKE │      │  ABS  │      │ BMS   │
             │  ECU  │      │  ECU  │      │  ECU  │      │  ECU  │
             └───────┘      └───────┘      └───────┘      └───────┘
                 │              │              │              │
 ────┬───────────┴──────────────┴──────────────┴──────────────┴──────────────┬──── CAN_L
     │                                                                       │
     +-----------------------------------------------------------------------+
```

---

## 2. CAN Frame ID Allocations

VHM uses standard 11-bit identifiers for regular status broadcasts and diagnostic communication:

| ECU Node | Base CAN ID (Tx) | Diagnostic RX ID | Diagnostic TX ID | Function |
| -------- | ---------------- | ---------------- | ---------------- | -------- |
| Brake ECU | `0x180` | `0x7E0` | `0x7E8` | Dynamic Brake Pressure & Caliper Wear |
| ABS ECU | `0x280` | `0x7E1` | `0x7E9` | Front/Rear Wheel Speeds & Pump status |
| Airbag ECU (SRS) | `0x380` | `0x7E2` | `0x7EA` | Squib loop resistance & Occupancy logs |
| Engine ECU | `0x480` | `0x7E3` | `0x7EB` | Engine Core RPM, Coolant, Oil pressure |
| Fuel ECU | `0x580` | `0x7E4` | `0x7EC` | Fuel level percentage & Rail pressure |
| Battery ECU (BMS)| `0x680` | `0x7E5` | `0x7ED` | Battery State of Charge (SoC) & Volts |
| Dashboard Node | `0x70` (Gateway) | `0x7DF` (Func) | — | Consolidated Gateway Node UI Client |

---

## 3. Diagnostic Trouble Codes (DTC) Specification

All fault diagnostics adhere to the standard automotive alphanumeric format containing 5 characters (e.g. `DTC_P0220`):

* **First Character (Prefix):**
  * `P`: Powertrain (Engine, Transmission, Fuel)
  * `C`: Chassis (Brakes, ABS, Steering)
  * `B`: Body (Airbags, Air conditioning, Seatbelts)
  * `U`: Network Communication (CAN timeouts, ECU offline status)

### Active DTC Directory

| Code | Severity | Affected ECU | Root Cause | OEM Action |
| ---- | -------- | ------------ | ---------- | ---------- |
| **DTC_P0220** | Critical | Brake ECU | Sensor Circuit Open | Inspect brake sensor wiring harness, check ADC inputs. |
| **DTC_P0571** | Critical | Brake ECU | Fluid Pressure Drop | Inspect calipers for leaks, top up brake fluid reservoir. |
| **DTC_C0041** | Critical | ABS ECU | Front Sensor Fault | Clean wheel sensor magnetic ring, check ABS harness. |
| **DTC_C0110** | Critical | ABS ECU | ABS Pump Motor Circuit | Check ABS motor fuse, test pump actuator circuits. |
| **DTC_B0001** | Critical | Airbag ECU | Driver Squib Open | Replace steering wheel clockspring, inspect airbag squib. |
| **DTC_B0002** | Warning | Airbag ECU | Passenger Seatbelt sensor | Inspect occupant classification sensor terminals under seat. |
| **DTC_P0217** | Critical | Engine ECU | Core Overheating | Inspect coolant levels, verify radiatior fan relay operation. |
| **DTC_P0115** | Critical | Engine ECU | Core Oil pressure Low | Verify engine oil levels, check for active sump leaks. |
| **DTC_P0463** | Warning | Fuel ECU | Tank Level Float Low | Refuel vehicle immediately. |
| **DTC_P0087** | Critical | Fuel ECU | Rail Pressure Drop | Inspect fuel pump current draw, replace fuel filter. |
| **DTC_U0140** | Critical | Battery ECU | BMS Communication Loss | Inspect high voltage wiring connectors and pack main fuse. |
| **DTC_U0100** | Critical | Engine ECU | Engine CAN Timeout | Check main engine fuse, verify CAN termination resistor integrity. |
| **DTC_U0110** | Critical | ABS ECU | ABS CAN Timeout | Check ABS connector block, scan for network short circuit. |
