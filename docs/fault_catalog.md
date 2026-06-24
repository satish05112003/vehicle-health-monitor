# Fault Catalog

The following table details all the fault injection scenarios, corresponding CAN IDs, local fault flags, Diagnostic Trouble Codes (DTCs), and the resulting vehicle state evaluation by the Dashboard.

| Scenario | CAN ID | Local Fault Flag | Active DTC | Expected Dashboard Response |
|----------|--------|------------------|------------|-----------------------------|
| `brake_pressure_loss` | 0x100 | `BRAKE_PRESSURE_LOW` | `DTC_P0571` | **DRIVING BLOCKED** |
| `brake_fluid_leak` | 0x100 | `BRAKE_FLUID_LEAK` | `DTC_P0571` | **DRIVING BLOCKED** |
| `airbag_disconnected` | 0x300 | `SRS_SQUIB_OPEN` | `DTC_B0001` | **DRIVING BLOCKED** |
| `abs_sensor_fail` | 0x200 | `ABS_SENSOR_XX_FAULT` | `DTC_C0040-45` | **DRIVING BLOCKED** |
| `can_timeout_engine` | 0x400 | - | `DTC_U0100` | **DRIVING BLOCKED** |
| `battery_low` | 0x600 | `BATTERY_VOLTAGE_LOW` | `DTC_U0140` (general warning) | **DRIVING BLOCKED** |
| `fuel_critical` | 0x500 | `FUEL_LEVEL_CRITICAL` | `DTC_P0463` | **DRIVING BLOCKED** |
| `abs_pump_fault` | 0x200 | `ABS_PUMP_FAULT` | `DTC_C0110` | **DRIVING BLOCKED** |
| `engine_overheat` | 0x400 | `ENGINE_OVERHEAT` | `DTC_P0217` | **DRIVING BLOCKED** |
| `multi_fault_demo` | 0x100 / 0x300 | Multiple | `DTC_P0571` & `DTC_B0001` | **DRIVING BLOCKED** |
