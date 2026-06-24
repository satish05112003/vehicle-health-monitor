import { create } from "zustand";

export type IgnitionState = "OFF" | "KEY_INSERTED" | "INSPECTING" | "ENGINE_RUNNING";
export type EcuStatus = "OK" | "WARNING" | "CRITICAL" | "OFFLINE";

export interface EcuRecord {
  name: string;
  id: string;
  status: EcuStatus;
  health: number;
  faultCount: number;
  lastUpdate: string;
}

export interface DtcRecord {
  code: string;
  desc: string;
  severity: "Warning" | "Critical";
  status: "Active" | "History";
  action: string;
  ecu: string;
}

export interface CanFrame {
  timestamp: string;
  id: string;
  src: string;
  dest: string;
  payload: string;
  status: "OK" | "CORRUPTED" | "OVERRIDDEN";
}

export interface UdsState {
  session: "Default" | "Extended";
  securityLocked: boolean;
  seed: number | null;
  logs: string[];
}

interface VehicleState {
  // Vehicle Startup
  ignitionState: IgnitionState;
  keyInserted: boolean;
  healthScore: number;
  safetyCheckProgress: number;
  safetyChecklist: { id: string; name: string; checked: boolean; passed: boolean }[];
  drivingVerdict: "SAFE TO DRIVE" | "DO NOT DRIVE" | "PENDING" | "OFF";

  // ECU Networks
  ecus: Record<string, EcuRecord>;
  
  // DTC & Faults
  activeFaults: Record<string, boolean>;
  criticalFaults: string[];
  warnings: string[];
  dtcs: DtcRecord[];
  
  // Driving Simulation States
  simulationStarted: boolean;
  speed: number;
  rpm: number;
  gear: string;
  distanceTravelled: number;
  driveTime: number;
  vehicleStatus: "READY" | "DRIVING" | "SAFE_MODE" | "STOPPED";
  driveLocked: boolean;

  // CAN Bus
  canTraffic: CanFrame[];
  canPaused: boolean;
  canFilter: string;

  // UDS Interface
  uds: UdsState;
  
  // Sensor Telemetry
  sensors: {
    brakePressure: number;
    brakeFluid: number;
    brakePadWear: number;
    brakeTemp: number;
    wheelSpeedFL: number;
    wheelSpeedFR: number;
    wheelSpeedRL: number;
    wheelSpeedRR: number;
    absActive: boolean;
    airbagsConnected: number;
    seatbeltsBuckled: number;
    doorsClosed: number;
    squibResistance: number;
    engineRpm: number;
    coolantTemp: number;
    oilPressure: number;
    throttlePos: number;
    fuelLevel: number;
    fuelRailPressure: number;
    fuelPumpCurrent: number;
    batteryVoltage: number;
    batteryCurrent: number;
    batterySoc: number;
    batteryTemp: number;
    batteryResistance: number;
  };

  // Actions
  insertKey: () => void;
  removeKey: () => void;
  startPreDrive: () => void;
  startEngine: () => void;
  stopEngine: () => void;
  resetSystem: () => void;
  
  injectFault: (faultId: string) => void;
  clearFault: (faultId: string) => void;
  clearAllFaults: () => void;
  clearDtc: (code: string) => void;

  toggleCanPause: () => void;
  setCanFilter: (filter: string) => void;
  clearCanTraffic: () => void;
  addCanFrame: (frame: CanFrame) => void;

  sendUdsRequest: (payload: string) => void;
  resetUds: () => void;
  tickTelemetry: () => void;

  // New Simulation Actions
  startSimulation: () => void;
  stopSimulation: () => void;
  tickSimulation: () => void;
}

const initialEcus: Record<string, EcuRecord> = {
  brake: { name: "Brake ECU", id: "0x10", status: "OK", health: 100, faultCount: 0, lastUpdate: "N/A" },
  abs: { name: "ABS ECU", id: "0x20", status: "OK", health: 100, faultCount: 0, lastUpdate: "N/A" },
  airbag: { name: "Airbag ECU", id: "0x30", status: "OK", health: 100, faultCount: 0, lastUpdate: "N/A" },
  engine: { name: "Engine ECU", id: "0x40", status: "OK", health: 100, faultCount: 0, lastUpdate: "N/A" },
  fuel: { name: "Fuel ECU", id: "0x50", status: "OK", health: 100, faultCount: 0, lastUpdate: "N/A" },
  battery: { name: "Battery ECU (BMS)", id: "0x60", status: "OK", health: 100, faultCount: 0, lastUpdate: "N/A" },
};

const initialSensors = {
  brakePressure: 150.0,
  brakeFluid: 95.0,
  brakePadWear: 20.0,
  brakeTemp: 25.0,
  wheelSpeedFL: 0.0,
  wheelSpeedFR: 0.0,
  wheelSpeedRL: 0.0,
  wheelSpeedRR: 0.0,
  absActive: false,
  airbagsConnected: 8,
  seatbeltsBuckled: 4,
  doorsClosed: 4,
  squibResistance: 2.2, // nominal squib resistance (2.2 ohms)
  engineRpm: 0.0,
  coolantTemp: 25.0,
  oilPressure: 0.0,
  throttlePos: 0.0,
  fuelLevel: 75.0,
  fuelRailPressure: 320.0,
  fuelPumpCurrent: 4.2,
  batteryVoltage: 12.6,
  batteryCurrent: -2.0,
  batterySoc: 80.0,
  batteryTemp: 25.0,
  batteryResistance: 15,
};

const initialChecklist = [
  { id: "brake_pressure_fluid", name: "Brake Pressure & Fluid Check", checked: false, passed: false },
  { id: "abs_component_scan", name: "ABS Component Scan", checked: false, passed: false },
  { id: "airbag_squib_loop", name: "Airbag Squib Loop Diagnostics", checked: false, passed: false },
  { id: "engine_temp_sensor", name: "Engine Core Temperature Sensor", checked: false, passed: false },
  { id: "fuel_rails_pump", name: "Fuel System Rails & Pump Current", checked: false, passed: false },
  { id: "battery_voltage_test", name: "BMS Battery Pack Voltage Test", checked: false, passed: false },
  { id: "can_ecu_communication", name: "CAN Bus ECU Inter-Communication", checked: false, passed: false },
];

export const useVehicleStore = create<VehicleState>((set, get) => ({
  ignitionState: "OFF",
  keyInserted: false,
  healthScore: 100,
  safetyCheckProgress: 0,
  safetyChecklist: initialChecklist,
  drivingVerdict: "OFF",

  ecus: initialEcus,
  activeFaults: {},
  criticalFaults: [],
  warnings: [],
  dtcs: [],
  canTraffic: [],
  canPaused: false,
  canFilter: "",
  
  simulationStarted: false,
  speed: 0,
  rpm: 0,
  gear: "P",
  distanceTravelled: 0,
  driveTime: 0,
  vehicleStatus: "READY",
  driveLocked: false,

  uds: {
    session: "Default",
    securityLocked: true,
    seed: null,
    logs: ["UDS Diagnostic session initialized on EcuNode 0x70."],
  },

  sensors: initialSensors,

  insertKey: () => set({ keyInserted: true, ignitionState: "KEY_INSERTED", drivingVerdict: "PENDING" }),

  removeKey: () => set({
    keyInserted: false,
    ignitionState: "OFF",
    safetyCheckProgress: 0,
    drivingVerdict: "OFF",
    safetyChecklist: initialChecklist.map(c => ({ ...c, checked: false, passed: false })),
    sensors: { ...get().sensors, engineRpm: 0, oilPressure: 0 }
  }),

  startPreDrive: () => {
    set({ ignitionState: "INSPECTING", safetyCheckProgress: 0 });
    
    // Simulate pre-drive diagnostics sequence
    let progress = 0;
    const interval = setInterval(() => {
      progress += 14.3; // roughly 100 / 7 steps
      const currentStep = Math.min(Math.floor(progress / 14.3), 6);
      
      set((state) => {
        const list = [...state.safetyChecklist];
        if (currentStep >= 0 && currentStep < list.length) {
          list[currentStep].checked = true;
          
          // Determine if step passes based on active faults
          let passed = true;
          if (currentStep === 0 && (state.activeFaults.brake_wire_cut || state.activeFaults.brake_pressure_loss || state.activeFaults.brake_fluid_leak)) passed = false;
          if (currentStep === 1 && (state.activeFaults.abs_sensor_fail || state.activeFaults.abs_pump_fault)) passed = false;
          if (currentStep === 2 && (state.activeFaults.airbag_disconnected || state.activeFaults.seatbelt_sensor_fail)) passed = false;
          if (currentStep === 3 && (state.activeFaults.engine_overheat || state.activeFaults.low_oil_pressure || state.activeFaults.rpm_sensor_fail)) passed = false;
          if (currentStep === 4 && (state.activeFaults.fuel_critical || state.activeFaults.fuel_pump_fail)) passed = false;
          if (currentStep === 5 && (state.activeFaults.battery_low || state.activeFaults.soc_critical)) passed = false;
          if (currentStep === 6 && (state.activeFaults.can_timeout_engine || state.activeFaults.ecu_offline)) passed = false;
          
          list[currentStep].passed = passed;
        }
        
        return {
          safetyCheckProgress: Math.min(progress, 100),
          safetyChecklist: list
        };
      });

      if (progress >= 100) {
        clearInterval(interval);
        
        // Final evaluation
        const failedAny = get().safetyChecklist.some(c => !c.passed);
        set({
          ignitionState: failedAny ? "KEY_INSERTED" : "KEY_INSERTED", // remain key inserted but lock check
          drivingVerdict: failedAny ? "DO NOT DRIVE" : "SAFE TO DRIVE",
          safetyCheckProgress: 100
        });
      }
    }, 400);
  },

  startEngine: () => {
    if (get().drivingVerdict !== "SAFE TO DRIVE") return;
    set({
      ignitionState: "ENGINE_RUNNING",
      sensors: {
        ...get().sensors,
        engineRpm: 850.0, // idle RPM
        oilPressure: 3.5, // nominal oil pressure (3.5 bar)
      }
    });
  },

  stopEngine: () => {
    set({
      ignitionState: "KEY_INSERTED",
      sensors: {
        ...get().sensors,
        engineRpm: 0.0,
        oilPressure: 0.0,
      }
    });
  },

  resetSystem: () => {
    set({
      ignitionState: "OFF",
      keyInserted: false,
      healthScore: 100,
      safetyCheckProgress: 0,
      safetyChecklist: initialChecklist.map(c => ({ ...c, checked: false, passed: false })),
      drivingVerdict: "OFF",
      ecus: initialEcus,
      activeFaults: {},
      criticalFaults: [],
      warnings: [],
      dtcs: [],
      sensors: initialSensors,
      vehicleStatus: "READY",
      driveLocked: false,
      simulationStarted: false,
      speed: 0,
      rpm: 0,
      gear: "P",
      distanceTravelled: 0,
      driveTime: 0,
    });
  },

  injectFault: (faultId: string) => {
    set((state) => {
      const active = { ...state.activeFaults, [faultId]: true };
      
      // Update specific sensors and inject DTCs accordingly
      let sensors = { ...state.sensors };
      let newDtcs = [...state.dtcs];
      let ecus = { ...state.ecus };

      const timeStr = new Date().toLocaleTimeString();

      const addDtc = (code: string, desc: string, sev: "Warning" | "Critical", action: string, ecu: string) => {
        if (!newDtcs.some(d => d.code === code)) {
          newDtcs.push({ code, desc, severity: sev, status: "Active", action, ecu });
        }
      };

      const isCritical = [
        "brake_wire_cut",
        "brake_pressure_loss",
        "brake_fluid_leak",
        "abs_pump_fault",
        "abs_sensor_fail",
        "airbag_disconnected",
        "engine_overheat",
        "low_oil_pressure",
        "can_timeout_engine",
        "ecu_offline"
      ].includes(faultId);

      const criticalFaults = isCritical
        ? [...state.criticalFaults.filter(id => id !== faultId), faultId]
        : state.criticalFaults;

      const warnings = !isCritical
        ? [...state.warnings.filter(id => id !== faultId), faultId]
        : state.warnings;

      if (faultId === "brake_pressure_loss") {
        sensors.brakePressure = 12.0; // drops below 80 bar
        addDtc("DTC_P0571", "Brake pressure too low / fluid leak suspected", "Critical", "Add brake fluid immediately, check for leaks!", "brake");
        ecus.brake = { ...ecus.brake, status: "CRITICAL", health: 15, faultCount: ecus.brake.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "brake_fluid_leak") {
        sensors.brakeFluid = 30.0;
        addDtc("DTC_P0571", "Brake pressure too low / fluid leak suspected", "Critical", "Add brake fluid immediately, check for leaks!", "brake");
        ecus.brake = { ...ecus.brake, status: "CRITICAL", health: 25, faultCount: ecus.brake.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "brake_wire_cut") {
        sensors.brakePressure = 0.0;
        addDtc("DTC_P0220", "Brake pressure sensor circuit fault", "Critical", "Inspect brake sensor wiring and ADC range.", "brake");
        ecus.brake = { ...ecus.brake, status: "CRITICAL", health: 0, faultCount: ecus.brake.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "abs_sensor_fail") {
        sensors.wheelSpeedFL = 360.0; // ADC range fault
        sensors.absActive = true;
        addDtc("DTC_C0041", "ABS left front speed sensor open circuit", "Critical", "Clean or replace ABS wheel speed sensor.", "abs");
        ecus.abs = { ...ecus.abs, status: "CRITICAL", health: 30, faultCount: ecus.abs.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "abs_pump_fault") {
        sensors.absActive = true;
        addDtc("DTC_C0110", "ABS pump motor circuit fault", "Critical", "Check ABS modulator connector and motor circuit.", "abs");
        ecus.abs = { ...ecus.abs, status: "CRITICAL", health: 10, faultCount: ecus.abs.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "airbag_disconnected") {
        sensors.airbagsConnected = 7;
        sensors.squibResistance = 12.5; // squib open circuit (>10 ohms)
        addDtc("DTC_B0001", "Driver airbag circuit open (squib)", "Critical", "Inspect airbag squib connector, DO NOT drive!", "airbag");
        ecus.airbag = { ...ecus.airbag, status: "CRITICAL", health: 0, faultCount: ecus.airbag.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "seatbelt_sensor_fail") {
        sensors.seatbeltsBuckled = 2;
        addDtc("DTC_B0002", "Passenger airbag circuit fault", "Warning", "Inspect passenger seatbelt sensor connectors.", "airbag");
        ecus.airbag = { ...ecus.airbag, status: "WARNING", health: 65, faultCount: ecus.airbag.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "engine_overheat") {
        sensors.coolantTemp = 118.0; // overheat (>110)
        addDtc("DTC_P0217", "Engine coolant temperature too high", "Critical", "Allow engine to cool, inspect radiator coolant.", "engine");
        ecus.engine = { ...ecus.engine, status: "CRITICAL", health: 20, faultCount: ecus.engine.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "low_oil_pressure") {
        sensors.oilPressure = 0.8; // low pressure
        addDtc("DTC_P0115", "Engine coolant temperature sensor circuit", "Critical", "Verify engine oil levels, check for active leaks.", "engine");
        ecus.engine = { ...ecus.engine, status: "CRITICAL", health: 40, faultCount: ecus.engine.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "fuel_critical") {
        sensors.fuelLevel = 2.0; // low fuel
        addDtc("DTC_P0463", "Fuel level sensor high input", "Warning", "Refuel vehicle immediately.", "fuel");
        ecus.fuel = { ...ecus.fuel, status: "WARNING", health: 50, faultCount: ecus.fuel.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "fuel_pump_fail") {
        sensors.fuelPumpCurrent = 14.5; // overcurrent (>12A)
        sensors.fuelRailPressure = 80; // low pressure
        addDtc("DTC_P0087", "Fuel rail pressure too low", "Critical", "Check fuel pump and rail pressure sensor.", "fuel");
        ecus.fuel = { ...ecus.fuel, status: "CRITICAL", health: 15, faultCount: ecus.fuel.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "battery_low") {
        sensors.batteryVoltage = 10.2; // < 11V
        addDtc("DTC_U0140", "Lost communication with Body Control Module", "Critical", "Inspect battery terminals, verify charging circuit.", "battery");
        ecus.battery = { ...ecus.battery, status: "CRITICAL", health: 30, faultCount: ecus.battery.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "soc_critical") {
        sensors.batterySoc = 8.0; // < 10%
        addDtc("DTC_U0140", "Lost communication with Body Control Module", "Critical", "Recharge vehicle high voltage pack immediately.", "battery");
        ecus.battery = { ...ecus.battery, status: "CRITICAL", health: 25, faultCount: ecus.battery.faultCount + 1, lastUpdate: timeStr };
      }
      if (faultId === "can_timeout_engine") {
        ecus.engine = { ...ecus.engine, status: "OFFLINE", health: 0, lastUpdate: timeStr };
        addDtc("DTC_U0100", "Lost communication with Engine ECU", "Critical", "Verify Engine ECU power fuse and CAN connections.", "engine");
      }
      if (faultId === "ecu_offline") {
        ecus.abs = { ...ecus.abs, status: "OFFLINE", health: 0, lastUpdate: timeStr };
        addDtc("DTC_U0110", "Lost communication with ABS ECU", "Critical", "Verify ABS ECU connector and CAN network.", "abs");
      }

      // Calculate health score: start from 100, deduct based on severities
      let score = 100;
      newDtcs.forEach(d => {
        if (d.status === "Active") {
          score -= d.severity === "Critical" ? 25 : 10;
        }
      });
      if (active.can_timeout_engine) score -= 30;
      if (active.ecu_offline) score -= 30;
      
      score = Math.max(score, 10);

      // Trigger automatic Blocks if running
      let verdict = state.drivingVerdict;
      if (verdict !== "OFF") {
        const hasCritical = newDtcs.some(d => d.severity === "Critical" && d.status === "Active") || active.can_timeout_engine || active.ecu_offline;
        verdict = hasCritical ? "DO NOT DRIVE" : "SAFE TO DRIVE";
      }

      // Safety decision engine updates
      let vehicleStatus = state.vehicleStatus;
      let driveLocked = state.driveLocked;
      if (isCritical) {
        if (state.simulationStarted && vehicleStatus === "DRIVING") {
          vehicleStatus = "SAFE_MODE";
        } else {
          driveLocked = true;
        }
      }

      return {
        activeFaults: active,
        sensors,
        dtcs: newDtcs,
        ecus,
        healthScore: score,
        drivingVerdict: verdict,
        criticalFaults,
        warnings,
        vehicleStatus,
        driveLocked,
      };
    });
  },

  clearFault: (faultId: string) => {
    set((state) => {
      const active = { ...state.activeFaults };
      delete active[faultId];

      const criticalFaults = state.criticalFaults.filter(id => id !== faultId);
      const warnings = state.warnings.filter(id => id !== faultId);

      let sensors = { ...state.sensors };
      let newDtcs = state.dtcs.map(d => {
        // Resolve faults to history
        let status = d.status;
        if (faultId === "brake_pressure_loss" && d.code === "DTC_P0571") status = "History";
        if (faultId === "brake_fluid_leak" && d.code === "DTC_P0571") status = "History";
        if (faultId === "brake_wire_cut" && d.code === "DTC_P0220") status = "History";
        if (faultId === "abs_sensor_fail" && d.code === "DTC_C0041") status = "History";
        if (faultId === "abs_pump_fault" && d.code === "DTC_C0110") status = "History";
        if (faultId === "airbag_disconnected" && d.code === "DTC_B0001") status = "History";
        if (faultId === "seatbelt_sensor_fail" && d.code === "DTC_B0002") status = "History";
        if (faultId === "engine_overheat" && d.code === "DTC_P0217") status = "History";
        if (faultId === "low_oil_pressure" && d.code === "DTC_P0115") status = "History";
        if (faultId === "fuel_critical" && d.code === "DTC_P0463") status = "History";
        if (faultId === "fuel_pump_fail" && d.code === "DTC_P0087") status = "History";
        if (faultId === "battery_low" && d.code === "DTC_U0140") status = "History";
        if (faultId === "soc_critical" && d.code === "DTC_U0140") status = "History";
        if (faultId === "can_timeout_engine" && d.code === "DTC_U0100") status = "History";
        if (faultId === "ecu_offline" && d.code === "DTC_U0110") status = "History";
        return { ...d, status };
      });

      // Reset specific metrics to normal if their faults are cleared
      if (faultId === "brake_pressure_loss" || faultId === "brake_wire_cut") sensors.brakePressure = 150.0;
      if (faultId === "brake_fluid_leak") sensors.brakeFluid = 95.0;
      if (faultId === "abs_sensor_fail") {
        sensors.wheelSpeedFL = sensors.engineRpm * 0.04;
        sensors.absActive = false;
      }
      if (faultId === "abs_pump_fault") sensors.absActive = false;
      if (faultId === "airbag_disconnected") {
        sensors.airbagsConnected = 8;
        sensors.squibResistance = 2.2;
      }
      if (faultId === "seatbelt_sensor_fail") sensors.seatbeltsBuckled = 4;
      if (faultId === "engine_overheat") sensors.coolantTemp = 85.0;
      if (faultId === "low_oil_pressure") sensors.oilPressure = 3.5;
      if (faultId === "fuel_critical") sensors.fuelLevel = 75.0;
      if (faultId === "fuel_pump_fail") {
        sensors.fuelPumpCurrent = 4.2;
        sensors.fuelRailPressure = 320.0;
      }
      if (faultId === "battery_low") sensors.batteryVoltage = 12.6;
      if (faultId === "soc_critical") sensors.batterySoc = 80.0;

      // Restore ECU statuses
      let ecus = { ...state.ecus };
      const timeStr = new Date().toLocaleTimeString();

      if (faultId.startsWith("brake") && !active.brake_pressure_loss && !active.brake_fluid_leak && !active.brake_wire_cut) {
        ecus.brake = { ...ecus.brake, status: "OK", health: 100, lastUpdate: timeStr };
      }
      if (faultId.startsWith("abs") && !active.abs_sensor_fail && !active.abs_pump_fault && !active.ecu_offline) {
        ecus.abs = { ...ecus.abs, status: "OK", health: 100, lastUpdate: timeStr };
      }
      if (faultId.startsWith("airbag") && !active.airbag_disconnected && !active.seatbelt_sensor_fail) {
        ecus.airbag = { ...ecus.airbag, status: "OK", health: 100, lastUpdate: timeStr };
      }
      if (faultId.startsWith("engine") && !active.engine_overheat && !active.low_oil_pressure && !active.rpm_sensor_fail && !active.can_timeout_engine) {
        ecus.engine = { ...ecus.engine, status: "OK", health: 100, lastUpdate: timeStr };
      }
      if (faultId.startsWith("fuel") && !active.fuel_critical && !active.fuel_pump_fail) {
        ecus.fuel = { ...ecus.fuel, status: "OK", health: 100, lastUpdate: timeStr };
      }
      if (faultId.startsWith("battery") && !active.battery_low && !active.soc_critical) {
        ecus.battery = { ...ecus.battery, status: "OK", health: 100, lastUpdate: timeStr };
      }
      if (faultId === "can_timeout_engine" && !active.engine_overheat && !active.low_oil_pressure && !active.rpm_sensor_fail) {
        ecus.engine = { ...ecus.engine, status: "OK", health: 100, lastUpdate: timeStr };
      }
      if (faultId === "ecu_offline" && !active.abs_sensor_fail && !active.abs_pump_fault) {
        ecus.abs = { ...ecus.abs, status: "OK", health: 100, lastUpdate: timeStr };
      }

      // Re-evaluate score
      let score = 100;
      newDtcs.forEach(d => {
        if (d.status === "Active") {
          score -= d.severity === "Critical" ? 25 : 10;
        }
      });
      if (active.can_timeout_engine) score -= 30;
      if (active.ecu_offline) score -= 30;
      score = Math.max(score, 10);

      // Re-evaluate verdict
      let verdict = state.drivingVerdict;
      if (verdict !== "OFF") {
        const hasCritical = newDtcs.some(d => d.severity === "Critical" && d.status === "Active") || active.can_timeout_engine || active.ecu_offline;
        verdict = hasCritical ? "DO NOT DRIVE" : "SAFE TO DRIVE";
      }

      const hasCriticalActive = criticalFaults.length > 0;
      let driveLocked = hasCriticalActive;
      let vehicleStatus = state.vehicleStatus;
      let simulationStarted = state.simulationStarted;
      let speed = state.speed;
      let rpm = state.rpm;
      let gear = state.gear;

      if (!hasCriticalActive && (vehicleStatus === "SAFE_MODE" || vehicleStatus === "STOPPED")) {
        vehicleStatus = "READY";
        speed = 0;
        rpm = 0;
        gear = "P";
        simulationStarted = false;
      }

      return {
        activeFaults: active,
        sensors,
        dtcs: newDtcs,
        ecus,
        healthScore: score,
        drivingVerdict: verdict,
        criticalFaults,
        warnings,
        vehicleStatus,
        driveLocked,
        simulationStarted,
        speed,
        rpm,
        gear,
      };
    });
  },

  clearAllFaults: () => {
    set((state) => {
      // Clear faults and resolve all DTCs to history
      const resolvedDtcs = state.dtcs.map(d => ({ ...d, status: "History" as const }));
      
      return {
        activeFaults: {},
        criticalFaults: [],
        warnings: [],
        dtcs: resolvedDtcs,
        sensors: initialSensors,
        ecus: initialEcus,
        healthScore: 100,
        drivingVerdict: state.drivingVerdict !== "OFF" ? "SAFE TO DRIVE" : "OFF",
        vehicleStatus: "READY",
        driveLocked: false,
        simulationStarted: false,
        speed: 0,
        rpm: 0,
        gear: "P",
        distanceTravelled: 0,
        driveTime: 0,
      };
    });
  },

  clearDtc: (code: string) => {
    set((state) => ({
      dtcs: state.dtcs.filter(d => d.code !== code)
    }));
  },

  toggleCanPause: () => set((state) => ({ canPaused: !state.canPaused })),

  setCanFilter: (filter: string) => set({ canFilter: filter }),

  clearCanTraffic: () => set({ canTraffic: [] }),

  addCanFrame: (frame: CanFrame) => set((state) => {
    if (state.canPaused) return {};
    const list = [frame, ...state.canTraffic];
    if (list.length > 50) list.pop(); // clamp to 50 logs
    return { canTraffic: list };
  }),

  sendUdsRequest: (payload: string) => {
    const timeStr = new Date().toLocaleTimeString();
    const cleanPayload = payload.trim().toUpperCase().replace(/\s+/g, "");
    
    set((state) => {
      const logs = [...state.uds.logs];
      logs.push(`[${timeStr}] TX: 02 ${cleanPayload} (UDS Req)`);

      const resLog = (msg: string) => {
        logs.push(`[${timeStr}] RX: ${msg}`);
      };

      let session = state.uds.session;
      let securityLocked = state.uds.securityLocked;
      let seed = state.uds.seed;

      // Handle Service 0x10 (DiagnosticSessionControl)
      if (cleanPayload.startsWith("10")) {
        const sub = cleanPayload.substring(2, 4);
        if (sub === "01") {
          session = "Default";
          securityLocked = true; // relock
          resLog(`50 01 70 (DiagnosticSessionControl Default Session Active)`);
        } else if (sub === "03") {
          session = "Extended";
          resLog(`50 03 70 (DiagnosticSessionControl Extended Session Active)`);
        } else {
          resLog(`7F 10 12 (NRC 0x12: Sub-Function Not Supported)`);
        }
      }
      // Handle Service 0x27 (SecurityAccess)
      else if (cleanPayload.startsWith("27")) {
        const sub = cleanPayload.substring(2, 4);
        if (sub === "01") { // Request Seed
          const newSeed = Math.floor(Math.random() * 0xFFFFFFFF);
          seed = newSeed;
          const seedHex = newSeed.toString(16).toUpperCase().padStart(8, "0");
          resLog(`67 01 70 ${seedHex.match(/.{1,2}/g)?.join(" ")} (Security Seed Generated)`);
        } else if (sub === "02") { // Send Key
          const keyHex = cleanPayload.substring(4, 12);
          const submittedKey = parseInt(keyHex, 16);
          const expectedKey = (seed !== null ? seed ^ 0xA5A5A5A5 : 0) >>> 0;
          
          if (seed !== null && submittedKey === expectedKey) {
            securityLocked = false;
            seed = null; // consume seed
            resLog(`67 02 70 00 (Security Access Unlocked Successfully)`);
          } else {
            resLog(`7F 27 35 (NRC 0x35: Invalid Key / Access Denied)`);
          }
        } else {
          resLog(`7F 27 12 (NRC 0x12: Sub-Function Not Supported)`);
        }
      }
      // Handle Service 0x11 (ECUReset)
      else if (cleanPayload.startsWith("11")) {
        const sub = cleanPayload.substring(2, 4);
        if (sub === "01") { // Hard Reset
          if (session !== "Extended") {
            resLog(`7F 11 7E (NRC 0x7E: Sub-Function Not Supported in Active Session)`);
          } else if (securityLocked) {
            resLog(`7F 11 33 (NRC 0x33: Security Access Required)`);
          } else {
            resLog(`51 01 70 (ECU Hard Reset POSITIVE RESPONSE)`);
            logs.push(`[${timeStr}] SYSTEM: Resetting state machines via UDS event...`);
            // Trigger Reset Action
            setTimeout(() => {
              get().resetSystem();
            }, 100);
          }
        } else {
          resLog(`7F 11 12 (NRC 0x12: Sub-Function Not Supported)`);
        }
      }
      // Handle Service 0x14 (ClearDiagnosticInformation)
      else if (cleanPayload.startsWith("14")) {
        const group = cleanPayload.substring(2, 8);
        if (group === "FFFFFF") {
          resLog(`54 70 (ClearDiagnosticInformation Positive Response)`);
          // clear active and history DTCs
          setTimeout(() => {
            set({ dtcs: [] });
          }, 100);
        } else {
          resLog(`7F 14 31 (NRC 0x31: Request Out Of Range)`);
        }
      }
      // Handle Service 0x19 (ReadDTCInformation)
      else if (cleanPayload.startsWith("19")) {
        const sub = cleanPayload.substring(2, 4);
        if (sub === "02") { // reportDTCByStatusMask
          const activeDtcCodes = state.dtcs.filter(d => d.status === "Active");
          if (activeDtcCodes.length === 0) {
            resLog(`59 02 70 08 (No Active DTCs matching mask)`);
          } else {
            const hexCodes = activeDtcCodes.map(d => {
              // Mock hex value
              if (d.code === "DTC_P0571") return "05 71 08";
              if (d.code === "DTC_P0220") return "02 20 08";
              if (d.code === "DTC_C0041") return "C0 41 08";
              if (d.code === "DTC_C0110") return "C0 10 08";
              if (d.code === "DTC_B0001") return "B0 01 08";
              if (d.code === "DTC_B0002") return "B0 02 08";
              if (d.code === "DTC_P0217") return "02 17 08";
              if (d.code === "DTC_P0115") return "01 15 08";
              if (d.code === "DTC_P0463") return "04 63 08";
              if (d.code === "DTC_P0087") return "00 87 08";
              if (d.code === "DTC_U0140") return "D1 40 08";
              if (d.code === "DTC_U0100") return "D1 00 08";
              if (d.code === "DTC_U0110") return "D1 10 08";
              return "FF FF 08";
            });
            resLog(`59 02 70 08 ${hexCodes.join(" ")}`);
          }
        } else {
          resLog(`7F 19 12 (NRC 0x12: Sub-Function Not Supported)`);
        }
      }
      // Handle Service 0x22 (ReadDataByIdentifier)
      else if (cleanPayload.startsWith("22")) {
        const did = cleanPayload.substring(2, 6);
        if (did === "F190") { // VIN
          resLog(`62 F1 90 53 41 4C 45 41 31 32 33 (VIN POSITIVE: SALEA123...)`);
        } else if (did === "F18C") { // Serial
          resLog(`62 F1 8C 45 43 55 31 32 33 34 35 36 (Serial: ECU123456)`);
        } else if (did === "0100") { // Live Sensor Values
          resLog(`62 01 00 96 5F 14 (Pressure: 150bar, Fluid: 95%, Wear: 20%)`);
        } else {
          resLog(`7F 22 31 (NRC 0x31: Request Out Of Range)`);
        }
      }
      // Handle Service 0x3E (TesterPresent)
      else if (cleanPayload.startsWith("3E")) {
        const sub = cleanPayload.substring(2, 4);
        if (sub === "00") {
          resLog(`7E 00 70 (TesterPresent Positive Response)`);
        } else {
          resLog(`7F 3E 12 (NRC 0x12: Sub-Function Not Supported)`);
        }
      } else {
        resLog(`7F ${cleanPayload.substring(0,2)} 11 (NRC 0x11: Service Not Supported)`);
      }

      return {
        uds: {
          session,
          securityLocked,
          seed,
          logs
        }
      };
    });
  },

  resetUds: () => set({
    uds: {
      session: "Default",
      securityLocked: true,
      seed: null,
      logs: ["UDS Diagnostic session reset to Default."],
    }
  }),

  tickTelemetry: () => {
    set((state) => {
      if (state.ignitionState === "OFF") return {};

      let sensors = { ...state.sensors };

      // Apply subtle gaussian-like noise variation (+/- 1.5%) to live sensors if not overridden
      const vary = (val: number, range: number = 0.015) => {
        const noise = (Math.random() - 0.5) * 2 * range;
        return Number((val * (1 + noise)).toFixed(1));
      };

      if (!state.activeFaults.brake_pressure_loss && !state.activeFaults.brake_wire_cut) {
        // Brake pressure varies based on whether the engine is on or off (idle vs. loaded)
        sensors.brakePressure = state.ignitionState === "ENGINE_RUNNING" ? vary(150.0, 0.005) : vary(0.0, 0);
      }
      if (!state.activeFaults.brake_fluid_leak) {
        sensors.brakeFluid = vary(95.0, 0.001);
      }
      if (!state.activeFaults.brake_pad_wear) {
        sensors.brakePadWear = vary(20.0, 0.0001);
      }
      if (state.ignitionState === "ENGINE_RUNNING") {
        if (!state.activeFaults.engine_overheat) {
          sensors.coolantTemp = vary(85.0, 0.008);
        }
        if (!state.activeFaults.low_oil_pressure) {
          sensors.oilPressure = vary(3.8, 0.02);
        }
        if (!state.activeFaults.rpm_sensor_fail && !state.simulationStarted) {
          // slight idle rumble if not simulating driving
          sensors.engineRpm = vary(850.0, 0.02);
        }
      }

      // BMS Battery SOC & Voltages
      if (!state.activeFaults.battery_low) {
        sensors.batteryVoltage = state.ignitionState === "ENGINE_RUNNING" ? vary(14.2, 0.005) : vary(12.6, 0.005);
      }
      if (!state.activeFaults.soc_critical) {
        // very slow battery SOC drop if running
        if (state.ignitionState === "ENGINE_RUNNING") {
          sensors.batterySoc = Math.max(sensors.batterySoc - 0.01, 5.0);
        }
      }

      return { sensors };
    });
  },

  startSimulation: () => {
    if (get().driveLocked || get().healthScore < 100 || get().criticalFaults.length > 0) return;
    set({
      simulationStarted: true,
      vehicleStatus: "DRIVING",
      speed: 0,
      rpm: 800,
      gear: "D1",
    });
  },

  stopSimulation: () => {
    set({
      simulationStarted: false,
      vehicleStatus: "STOPPED",
      speed: 0,
      rpm: 0,
      gear: "P",
    });
  },

  tickSimulation: () => {
    set((state) => {
      if (!state.simulationStarted) return {};
      let speed = state.speed;
      let rpm = state.rpm;
      let gear = state.gear;
      let distanceTravelled = state.distanceTravelled;
      let driveTime = state.driveTime;
      let vehicleStatus = state.vehicleStatus;
      let simulationStarted: boolean = state.simulationStarted;

      if (vehicleStatus === "DRIVING") {
        if (speed < 62) {
          speed = Math.min(speed + 10, 62);
        }
        if (speed <= 20) {
          gear = "D1";
          rpm = Math.round(800 + (speed / 20) * 1600);
        } else if (speed <= 40) {
          gear = "D2";
          rpm = Math.round(1400 + ((speed - 20) / 20) * 1200);
        } else if (speed <= 60) {
          gear = "D3";
          rpm = Math.round(1500 + ((speed - 40) / 20) * 1100);
        } else {
          gear = "D4";
          rpm = Math.round(2000 + ((speed - 60) / 20) * 4000);
        }
        driveTime += 1;
        distanceTravelled = Number((distanceTravelled + speed / 3600).toFixed(3));
      } else if (vehicleStatus === "SAFE_MODE") {
        if (speed > 0) {
          speed = Math.max(speed - 10, 0);
        }
        if (speed <= 0) {
          speed = 0;
          rpm = 0;
          gear = "P";
          vehicleStatus = "STOPPED";
          simulationStarted = false;
        } else {
          if (speed <= 20) {
            gear = "D1";
            rpm = Math.round(800 + (speed / 20) * 1600);
          } else if (speed <= 40) {
            gear = "D2";
            rpm = Math.round(1400 + ((speed - 20) / 20) * 1200);
          } else if (speed <= 60) {
            gear = "D3";
            rpm = Math.round(1500 + ((speed - 40) / 20) * 1100);
          } else {
            gear = "D4";
            rpm = Math.round(2000 + ((speed - 60) / 20) * 4000);
          }
          driveTime += 1;
          distanceTravelled = Number((distanceTravelled + speed / 3600).toFixed(3));
        }
      }

      const sensors = {
        ...state.sensors,
        engineRpm: rpm,
      };

      return {
        speed,
        rpm,
        gear,
        distanceTravelled,
        driveTime,
        vehicleStatus,
        simulationStarted,
        sensors,
      };
    });
  }
}));
