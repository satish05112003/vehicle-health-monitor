"use client";

import React, { useState, useEffect } from "react";
import { useVehicleStore, EcuStatus } from "../store/useVehicleStore";
import { DashboardCar, CarComponentId } from "./DashboardCar";
import { motion, AnimatePresence } from "framer-motion";
import { 
  X, 
  Sliders, 
  Info,
  Power,
  Play,
  CheckCircle,
  Warning,
  Eye,
  ArrowsCounterClockwise,
  Cpu
} from "@phosphor-icons/react";

interface SubsystemMetadata {
  name: string;
  category: CarComponentId;
  ecu: string;
  ecuId: string;
  desc: string;
}

const subsystems: Record<CarComponentId, SubsystemMetadata> = {
  engine: { name: "Engine Core", category: "engine", ecu: "Engine ECU", ecuId: "0x40", desc: "Combustion monitor, core temperature sensor, and camshaft RPM diagnostics." },
  brakes: { name: "Brake System", category: "brakes", ecu: "Brake ECU", ecuId: "0x10", desc: "Brake circuit pressure, brake fluid level, and pad wear indicators." },
  abs: { name: "ABS Controller", category: "abs", ecu: "ABS ECU", ecuId: "0x20", desc: "Anti-lock pump motors, speed sensors, and stability controllers." },
  battery: { name: "Battery Pack (BMS)", category: "battery", ecu: "Battery ECU", ecuId: "0x60", desc: "High-voltage lithium module charge (SoC), voltage logs, and thermal state." },
  fuel: { name: "Fuel Delivery", category: "fuel", ecu: "Fuel ECU", ecuId: "0x50", desc: "Fuel tank level float, injector rail pressure, and pump amperage." },
  airbags: { name: "SRS Airbags", category: "airbags", ecu: "Airbag ECU", ecuId: "0x30", desc: "Squib deployment loops, seatbelt buckle logs, and occupancy sensors." },
  cooling: { name: "Radiator Cooling", category: "cooling", ecu: "Engine ECU", ecuId: "0x40", desc: "Radiator coolant temperature, thermostatic valves, and cooling fans." },
  steering: { name: "Steering Rack", category: "steering", ecu: "Body Control", ecuId: "0x70", desc: "Electric power steering actuators and steering wheel angle sensors." },
  transmission: { name: "Transmission", category: "transmission", ecu: "Engine ECU", ecuId: "0x40", desc: "Gear solenoids, transmission fluid temperature, and clutch slips." },
  tires: { name: "Tire TPMS", category: "tires", ecu: "ABS ECU", ecuId: "0x20", desc: "TPMS tire pressure sensors and internal tire temperatures." },
};

type ViewLayer = "vehicle" | "mechanical" | "electrical" | "can" | "safety";

interface DemoStep {
  text: string;
  action: () => void;
  delay: number;
}

export function CockpitView() {
  const {
    sensors,
    ecus,
    activeFaults,
    healthScore,
    drivingVerdict,
    ignitionState,
    dtcs,
    insertKey,
    removeKey,
    startPreDrive,
    startEngine,
    stopEngine,
    injectFault,
    clearFault,
    clearAllFaults,
    resetSystem,
    // New simulation fields and actions
    simulationStarted,
    speed,
    rpm,
    gear,
    distanceTravelled,
    driveTime,
    vehicleStatus,
    driveLocked,
    criticalFaults,
    warnings,
    startSimulation,
    stopSimulation,
    tickSimulation,
  } = useVehicleStore();

  const [selectedSys, setSelectedSys] = useState<CarComponentId | null>(null);
  const [hoveredSys, setHoveredSys] = useState<CarComponentId | null>(null);
  const [faultLabOpen, setFaultLabOpen] = useState(false);
  const [activeLayer, setActiveLayer] = useState<ViewLayer>("vehicle");

  // Start simulation tick timer when simulation is running
  useEffect(() => {
    if (!simulationStarted) return;
    const timer = setInterval(() => {
      tickSimulation();
    }, 1000);
    return () => clearInterval(timer);
  }, [simulationStarted, tickSimulation]);

  const getCriticalFaultLabel = (id: string) => {
    const fault = faultList.find(f => f.id === id);
    return fault ? fault.label : id;
  };

  const getCriticalFaultEcu = (id: string) => {
    const fault = faultList.find(f => f.id === id);
    return fault ? `${fault.category} ECU` : "Unknown Node";
  };

  const getCriticalFaultDtc = (id: string) => {
    const category = faultList.find(f => f.id === id)?.category.toLowerCase();
    const mappedCategory = category === "brakes" ? "brake" : category;
    const faultDtc = dtcs.find(d => d.status === "Active" && (d.ecu === mappedCategory || d.ecu === category));
    return faultDtc ? faultDtc.code : "DTC_P0220";
  };

  const getCriticalFaultAction = (id: string) => {
    const category = faultList.find(f => f.id === id)?.category.toLowerCase();
    const mappedCategory = category === "brakes" ? "brake" : category;
    const faultDtc = dtcs.find(d => d.status === "Active" && (d.ecu === mappedCategory || d.ecu === category));
    return faultDtc ? faultDtc.action : "Check wiring harness, inspect connectors, and verify diagnostic signal levels.";
  };

  // Interview Demo Mode States
  const [demoActive, setDemoActive] = useState(false);
  const [demoStepIdx, setDemoStepIdx] = useState(0);
  const [demoStatusText, setDemoStatusText] = useState("");

  // Helper to determine status style using Cerulean variations
  const getSysStatus = (id: CarComponentId): EcuStatus => {
    switch (id) {
      case "brakes":
        if (activeFaults.brake_wire_cut) return "CRITICAL";
        if (activeFaults.brake_pressure_loss || activeFaults.brake_fluid_leak) return "WARNING";
        return ecus.brake?.status || "OK";
      case "abs":
        if (activeFaults.ecu_offline) return "OFFLINE";
        if (activeFaults.abs_pump_fault) return "CRITICAL";
        if (activeFaults.abs_sensor_fail) return "WARNING";
        return ecus.abs?.status || "OK";
      case "airbags":
        if (activeFaults.airbag_disconnected) return "CRITICAL";
        if (activeFaults.seatbelt_sensor_fail) return "WARNING";
        return ecus.airbag?.status || "OK";
      case "engine":
        if (activeFaults.can_timeout_engine) return "OFFLINE";
        if (activeFaults.low_oil_pressure || activeFaults.engine_overheat) return "CRITICAL";
        return ecus.engine?.status || "OK";
      case "fuel":
        if (activeFaults.fuel_pump_fail) return "CRITICAL";
        if (activeFaults.fuel_critical) return "WARNING";
        return ecus.fuel?.status || "OK";
      case "battery":
        if (activeFaults.soc_critical || activeFaults.battery_low) return "CRITICAL";
        return ecus.battery?.status || "OK";
      case "cooling":
        if (activeFaults.engine_overheat) return "CRITICAL";
        return "OK";
      default:
        return "OK";
    }
  };

  const getSysHealth = (id: CarComponentId): number => {
    switch (id) {
      case "brakes": return ecus.brake?.health ?? 100;
      case "abs": return ecus.abs?.health ?? 100;
      case "airbags": return ecus.airbag?.health ?? 100;
      case "engine": return ecus.engine?.health ?? 100;
      case "fuel": return ecus.fuel?.health ?? 100;
      case "battery": return ecus.battery?.health ?? 100;
      case "cooling": return activeFaults.engine_overheat ? 30 : 100;
      default: return 100;
    }
  };

  const currentSelection = selectedSys || hoveredSys;
  const sysData = currentSelection ? subsystems[currentSelection] : null;
  const sysHealth = currentSelection ? getSysHealth(currentSelection) : healthScore;
  const sysStatus = currentSelection ? getSysStatus(currentSelection) : "OK";

  // List of all simulated faults divided by categories
  const faultList = [
    { id: "brake_wire_cut", label: "Brake Wire Cut", category: "Brakes", severity: "Critical" },
    { id: "brake_pressure_loss", label: "Brake Fluid Loss", category: "Brakes", severity: "Critical" },
    { id: "brake_fluid_leak", label: "Brake Fluid Leak", category: "Brakes", severity: "Critical" },
    { id: "abs_sensor_fail", label: "Wheel Speed Fail", category: "ABS", severity: "Critical" },
    { id: "abs_pump_fault", label: "ABS Pump Fault", category: "ABS", severity: "Critical" },
    { id: "airbag_disconnected", label: "Airbag Disconnected", category: "Airbag", severity: "Critical" },
    { id: "seatbelt_sensor_fail", label: "Seatbelt Sensor Fault", category: "Airbag", severity: "Warning" },
    { id: "engine_overheat", label: "Engine Overheat", category: "Engine", severity: "Critical" },
    { id: "low_oil_pressure", label: "Low Oil Pressure", category: "Engine", severity: "Critical" },
    { id: "fuel_critical", label: "Critical Low Fuel", category: "Fuel", severity: "Warning" },
    { id: "fuel_pump_fail", label: "Fuel Pump Failure", category: "Fuel", severity: "Critical" },
    { id: "battery_low", label: "Battery Voltage Low", category: "Battery", severity: "Critical" },
    { id: "soc_critical", label: "SOC Critical Low", category: "Battery", severity: "Critical" },
    { id: "can_timeout_engine", label: "Engine CAN Timeout", category: "Network", severity: "Critical" },
    { id: "ecu_offline", label: "ABS ECU Offline", category: "Network", severity: "Critical" },
  ];

  const handleCascadeFault = () => {
    injectFault("brake_wire_cut");
    injectFault("abs_pump_fault");
    injectFault("airbag_disconnected");
    injectFault("engine_overheat");
    injectFault("ecu_offline");
  };

  // Demo sequences logic
  const runDemoTour = () => {
    setDemoActive(true);
    setDemoStepIdx(1);

    const steps: DemoStep[] = [
      {
        text: "Step 1/9: Initiating Vehicle Boot Sequence... (Inserting Key)",
        action: () => {
          resetSystem();
          insertKey();
        },
        delay: 2000,
      },
      {
        text: "Step 2/9: Booting ECUs & Running Pre-Drive Safety Diagnostics...",
        action: () => {
          startPreDrive();
        },
        delay: 4500, // Wait for inspection timer to finish
      },
      {
        text: "Step 3/9: All Systems Healthy. Starting Engine...",
        action: () => {
          startEngine();
        },
        delay: 2500,
      },
      {
        text: "Step 4/9: Simulating Hardware Fault: Injecting Brake Wire Cut...",
        action: () => {
          setActiveLayer("mechanical");
          injectFault("brake_wire_cut");
        },
        delay: 3000,
      },
      {
        text: "Step 5/9: Brake ECU Fault Detected. Vehicle Wires turn red on Digital Twin.",
        action: () => {
          // Visual warning check
        },
        delay: 2500,
      },
      {
        text: "Step 6/9: Critical Failure blocks startup. Shunting Engine...",
        action: () => {
          stopEngine();
        },
        delay: 2500,
      },
      {
        text: "Step 7/9: Opening Diagnostics HUD automatically to review Brake sensor fault details...",
        action: () => {
          setSelectedSys("brakes");
        },
        delay: 4000,
      },
      {
        text: "Step 8/9: Simulating Service Repair Action. Wiping active DTC code...",
        action: () => {
          clearFault("brake_wire_cut");
          setSelectedSys(null);
          setActiveLayer("vehicle");
        },
        delay: 3500,
      },
      {
        text: "Step 9/9: Diagnostic resolved. Restarting Vehicle Engine. Systems nominal.",
        action: () => {
          startEngine();
        },
        delay: 3000,
      },
    ];

    let currentStep = 0;

    const executeNextStep = () => {
      if (currentStep >= steps.length) {
        setDemoActive(false);
        setDemoStatusText("Demo finished. System returned to nominal.");
        return;
      }

      const step = steps[currentStep];
      setDemoStatusText(step.text);
      setDemoStepIdx(currentStep + 1);
      step.action();

      currentStep++;
      setTimeout(executeNextStep, step.delay);
    };

    executeNextStep();
  };

  return (
    <div className="flex-1 w-full flex flex-col relative h-[calc(100vh-3.5rem)] overflow-hidden bg-[#292823] select-none">
      
      {/* Top-Right Real-Time Alert Center */}
      <div className="absolute top-4 right-4 z-40 flex flex-col gap-2.5 max-w-xs pointer-events-none">
        <AnimatePresence>
          {dtcs.filter(d => d.status === "Active").map((alert, index) => {
            const isCritical = alert.severity === "Critical";
            return (
              <motion.div
                key={alert.code}
                initial={{ opacity: 0, x: 50, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 50, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className={`pointer-events-auto p-3 flex gap-3 rounded-xl border backdrop-blur-xl shadow-xl leading-none text-left ${
                  isCritical 
                    ? "bg-[#292823]/90 border-[#ef4444]/30 shadow-[0_4px_16px_rgba(239,68,68,0.15)] text-white" 
                    : "bg-[#292823]/90 border-[#f59e0b]/30 shadow-[0_4px_16px_rgba(245,158,11,0.1)] text-white"
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  <Warning className={`w-4 h-4 ${isCritical ? "text-[#ef4444] animate-pulse" : "text-[#f59e0b]"}`} />
                </div>
                <div className="flex-1 flex flex-col gap-1">
                  <div className="flex justify-between items-center gap-4">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-white/50">{alert.ecu} ECU</span>
                    <span className="font-mono text-[8px] text-white/30">{new Date().toLocaleTimeString([], { hour12: false })}</span>
                  </div>
                  <span className="text-[11px] font-bold leading-tight">{alert.code}: {alert.desc}</span>
                  <span className={`text-[9.5px] font-sans leading-normal ${isCritical ? "text-[#ef4444]/90" : "text-[#f59e0b]/90"}`}>
                    Action: {alert.action}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Layer selector bar */}
      <div className="w-full bg-[#292823]/50 border-b border-white/5 p-2.5 flex items-center justify-center gap-2.5 z-20">
        {(["vehicle", "mechanical", "electrical", "can", "safety"] as ViewLayer[]).map((layer) => {
          const active = activeLayer === layer;
          const label = layer === "can" ? "CAN NETWORK VIEW" : `${layer.toUpperCase()} VIEW`;
          return (
            <button
              key={layer}
              onClick={() => setActiveLayer(layer)}
              className={`px-3.5 py-1.5 rounded-lg font-mono text-[9.5px] font-bold tracking-wider transition-all duration-300 ${
                active 
                  ? "bg-[#00698C]/15 border border-[#00698C] text-white shadow-[0_0_8px_rgba(0,105,140,0.25)]" 
                  : "bg-transparent border border-white/5 text-white/45 hover:text-white/80"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* ─── WORKSPACE CONTENT AREA ─── */}
      <div className="flex-1 w-full flex items-center justify-center relative py-6">
        
        {/* HUD Real-Time Telemetry Overlay */}
        {simulationStarted && (
          <div className="absolute top-4 bg-[#292823]/80 border border-white/10 backdrop-blur-xl px-5 py-2.5 rounded-2xl flex items-center gap-6 font-mono text-xs z-10 shadow-[0_4px_12px_rgba(0,0,0,0.2)]">
            <div className="flex flex-col">
              <span className="text-white/30 text-[8px] uppercase tracking-wider">SPEED</span>
              <span className="text-[#00698C] font-extrabold text-sm">{speed} <span className="text-[10px] font-normal text-white/50">km/h</span></span>
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div className="flex flex-col">
              <span className="text-white/30 text-[8px] uppercase tracking-wider">RPM</span>
              <span className="text-white font-bold text-sm">{rpm}</span>
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div className="flex flex-col">
              <span className="text-white/30 text-[8px] uppercase tracking-wider">GEAR</span>
              <span className="text-[#00698C] font-bold text-sm">{gear}</span>
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div className="flex flex-col">
              <span className="text-white/30 text-[8px] uppercase tracking-wider">ODOMETER</span>
              <span className="text-white/80 text-sm">{distanceTravelled} <span className="text-[9px] text-white/40">km</span></span>
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div className="flex flex-col">
              <span className="text-white/30 text-[8px] uppercase tracking-wider">TIME</span>
              <span className="text-white/80 text-sm">{Math.floor(driveTime / 60)}m {driveTime % 60}s</span>
            </div>
          </div>
        )}

        {/* Stopped Diagnostic Report Modal */}
        {vehicleStatus === "STOPPED" && (
          <div className="absolute inset-0 bg-[#292823]/95 backdrop-blur-md z-20 flex items-center justify-center p-6 text-left">
            <div className="w-full max-w-md bg-[#292823] border border-[#ef4444]/40 rounded-3xl p-6 shadow-2xl relative">
              <div className="absolute top-4 right-4">
                <button
                  onClick={clearAllFaults}
                  className="p-1 rounded hover:bg-white/5 text-white/40 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-2 mb-4 text-[#ef4444]">
                <Warning className="w-6 h-6 animate-pulse" />
                <h3 className="font-mono text-xs font-bold tracking-[0.25em] uppercase">
                  VEHICLE STOPPED SAFELY
                </h3>
              </div>

              <div className="border-b border-white/5 pb-4 mb-4">
                <span className="text-[10px] text-white/30 uppercase tracking-widest block">Primary Root Cause</span>
                <span className="text-white font-bold text-sm block mt-1">
                  {criticalFaults.length > 0 ? getCriticalFaultLabel(criticalFaults[0]) : "System Safety Deceleration"}
                </span>
              </div>

              <div className="space-y-3 font-mono text-xs">
                <div className="flex justify-between border-b border-white/5 pb-1">
                  <span className="text-white/30 text-[10px]">AFFECTED ECU:</span>
                  <span className="text-white font-semibold">
                    {criticalFaults.length > 0 ? getCriticalFaultEcu(criticalFaults[0]) : "N/A"}
                  </span>
                </div>

                <div className="flex justify-between border-b border-white/5 pb-1">
                  <span className="text-white/30 text-[10px]">DTC TROUBLE CODE:</span>
                  <span className="text-[#00698C] font-bold">
                    {criticalFaults.length > 0 ? getCriticalFaultDtc(criticalFaults[0]) : "N/A"}
                  </span>
                </div>

                <div className="pt-2">
                  <span className="text-white/30 text-[10px] block uppercase tracking-wider">Recommended Action:</span>
                  <p className="text-[#d7d7d7]/80 text-[11px] leading-relaxed mt-1.5 font-sans">
                    {criticalFaults.length > 0 ? getCriticalFaultAction(criticalFaults[0]) : "Perform full vehicle OBD scan."}
                  </p>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={clearAllFaults}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-mono text-[10px] uppercase tracking-wider transition-all"
                >
                  Clear Diagnostics
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* Floating Health Panel (Left side of Car) */}
        <div className="absolute left-6 xl:left-12 flex flex-col gap-6 font-mono text-xs z-10">
          {(["engine", "brakes", "abs"] as CarComponentId[]).map((id) => {
            const status = getSysStatus(id);
            const isCritical = status === "CRITICAL";
            const isWarning = status === "WARNING";
            
            let statusColor = "text-[#00698C]/80";
            let borderStyle = "border-white/5";
            if (isCritical) {
              statusColor = "text-white bg-[#ef4444] px-1.5 py-0.5 rounded text-[8px] font-bold animate-pulse";
              borderStyle = "border-[#ef4444]/40 shadow-[0_0_10px_rgba(239,68,68,0.1)] bg-[#ef4444]/5";
            } else if (isWarning) {
              statusColor = "text-white bg-[#f59e0b] px-1.5 py-0.5 rounded text-[8px] font-bold animate-pulse";
              borderStyle = "border-[#f59e0b]/40 shadow-[0_0_10px_rgba(245,158,11,0.1)] bg-[#f59e0b]/5";
            }

            return (
              <div
                key={id}
                onClick={() => setSelectedSys(id)}
                className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl border transition-all duration-500 bg-[#292823]/60 backdrop-blur-xl ${
                  selectedSys === id 
                    ? "border-[#00698C] shadow-[0_0_10px_rgba(0,105,140,0.25)]" 
                    : borderStyle
                }`}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-white/40 uppercase tracking-wider text-[9px]">{subsystems[id].name}</span>
                  <span className="text-white font-bold">{getSysHealth(id)}%</span>
                </div>
                <span className={`text-[9px] uppercase tracking-widest font-bold ${statusColor}`}>
                  {status === "OK" ? "HEALTHY" : status}
                </span>
              </div>
            );
          })}
        </div>

        {/* Upgraded Vehicle Digital Twin SVG (Center) */}
        <div className="w-full max-w-[290px] h-[460px] flex items-center justify-center">
          <DashboardCar
            activeLayer={activeLayer}
            selectedComponent={selectedSys}
            onSelectComponent={(id) => setSelectedSys(id)}
            hoveredComponent={hoveredSys}
            onHoverComponent={setHoveredSys}
          />
        </div>

        {/* Floating Health Panel (Right side of Car) */}
        <div className="absolute right-6 xl:right-12 flex flex-col gap-6 font-mono text-xs z-10">
          {(["battery", "fuel", "airbags"] as CarComponentId[]).map((id) => {
            const status = getSysStatus(id);
            const isCritical = status === "CRITICAL";
            const isWarning = status === "WARNING";
            
            let statusColor = "text-[#00698C]/80";
            let borderStyle = "border-white/5";
            if (isCritical) {
              statusColor = "text-white bg-[#ef4444] px-1.5 py-0.5 rounded text-[8px] font-bold animate-pulse";
              borderStyle = "border-[#ef4444]/40 shadow-[0_0_10px_rgba(239,68,68,0.1)] bg-[#ef4444]/5";
            } else if (isWarning) {
              statusColor = "text-white bg-[#f59e0b] px-1.5 py-0.5 rounded text-[8px] font-bold animate-pulse";
              borderStyle = "border-[#f59e0b]/40 shadow-[0_0_10px_rgba(245,158,11,0.1)] bg-[#f59e0b]/5";
            }

            return (
              <div
                key={id}
                onClick={() => setSelectedSys(id)}
                className={`flex items-center gap-4 cursor-pointer p-3 rounded-xl border transition-all duration-500 bg-[#292823]/60 backdrop-blur-xl ${
                  selectedSys === id 
                    ? "border-[#00698C] shadow-[0_0_10px_rgba(0,105,140,0.25)]" 
                    : borderStyle
                }`}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-white/40 uppercase tracking-wider text-[9px]">{subsystems[id].name}</span>
                  <span className="text-white font-bold">{getSysHealth(id)}%</span>
                </div>
                <span className={`text-[9px] uppercase tracking-widest font-bold ${statusColor}`}>
                  {status === "OK" ? "HEALTHY" : status}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── BOTTOM COCKPIT SUMMARY PANEL ─── */}
      <div className="w-full bg-[#292823] border-t border-white/5 p-4 flex items-center justify-between z-20">
        <div className="flex items-center gap-5">
          {/* Start / Stop Demo Simulation Button */}
          <button
            onClick={simulationStarted ? stopSimulation : startSimulation}
            disabled={(!simulationStarted && (healthScore < 100 || criticalFaults.length > 0)) || vehicleStatus === "SAFE_MODE" || vehicleStatus === "STOPPED"}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00698C]/15 border border-[#00698C] text-white font-mono text-[10px] uppercase tracking-wider hover:bg-[#00698C]/35 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{simulationStarted ? "Stop Demo" : "Start Demo"}</span>
          </button>

          <button
            onClick={() => setFaultLabOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-white/10 hover:border-white/20 bg-white/5 text-white font-mono text-[10px] uppercase tracking-wider transition-all active:scale-[0.98]"
          >
            <Sliders className="w-3.5 h-3.5 text-[#00698C]" />
            <span>Simulator Lab</span>
          </button>
          
          <div className="h-6 w-px bg-white/5" />

          {/* Quick status report */}
          <div className="font-mono text-xs">
            <span className="text-white/30 block text-[8px] uppercase tracking-wider leading-none">Diagnostic Index</span>
            <span className="text-white font-bold mt-1 block">
              OVERALL: <span className="text-[#00698C] font-extrabold">{healthScore}%</span>
            </span>
          </div>
        </div>

        {/* Engine stop controls when active */}
        {ignitionState === "ENGINE_RUNNING" && (
          <button
            onClick={stopEngine}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white font-mono text-[9px] uppercase tracking-wider active:scale-[0.98] transition-all"
          >
            <Power className="w-3.5 h-3.5 text-[#00698C]" />
            SHUTDOWN ENGINE
          </button>
        )}
      </div>

      {/* ─── SLIDE DRAWERS ─── */}
      <AnimatePresence>
        {/* 1. Left Drawer: Fault Simulator Lab */}
        {faultLabOpen && (
          <motion.div
            key="fault-lab-drawer"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 350, damping: 35 }}
            className="absolute left-0 top-0 bottom-0 w-80 bg-[#292823] border-r border-white/5 z-30 shadow-2xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#00698C]" />
                  <h3 className="font-mono text-xs tracking-widest text-[#d7d7d7]/50 uppercase font-bold">
                    Fault Simulator Lab
                  </h3>
                </div>
                <button
                  onClick={() => setFaultLabOpen(false)}
                  className="p-1 rounded hover:bg-white/5 text-white/50 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex gap-2.5 mb-4">
                <button
                  onClick={handleCascadeFault}
                  className="flex-1 py-1.5 text-[9px] font-mono tracking-wider border border-[#00698C]/50 hover:bg-[#00698C]/15 rounded text-white transition-all"
                >
                  CASCADE FAULTS
                </button>
                <button
                  onClick={clearAllFaults}
                  className="flex-1 py-1.5 text-[9px] font-mono tracking-wider bg-transparent border border-white/10 hover:bg-white/5 rounded text-white/70 hover:text-white transition-all"
                >
                  CLEAR ALL
                </button>
              </div>

              {/* Toggles */}
              <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-16rem)] pr-1 scrollbar-thin">
                {faultList.map((f, index) => {
                  const active = activeFaults[f.id] || false;
                  if (!f.id) {
                    console.warn("Missing ID", f);
                  }
                  return (
                    <div
                      key={f.id || `${f.label}-${index}`}
                      onClick={() => active ? clearFault(f.id) : injectFault(f.id)}
                      className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-300 cursor-pointer ${
                        active
                          ? "bg-[#00698C]/15 border-[#00698C] shadow-[0_0_8px_rgba(0,105,140,0.15)]"
                          : "bg-[#292823]/40 border-white/5 hover:border-white/10"
                      }`}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[11px] font-semibold text-white leading-none">{f.label}</span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="font-mono text-[8px] text-white/30 uppercase">{f.category}</span>
                          <span className={`font-mono text-[7.5px] px-1 rounded ${
                            f.severity === "Critical" ? "bg-[#00698C]/35 text-white" : "bg-white/5 text-white/40"
                          }`}>{f.severity}</span>
                        </div>
                      </div>

                      {/* Pill Switch */}
                      <div className={`w-7 h-3.5 rounded-full p-0.5 transition-colors duration-300 relative ${
                        active ? "bg-[#00698C]" : "bg-white/10"
                      }`}>
                        <div
                          className="w-2.5 h-2.5 rounded-full bg-white shadow-sm transition-transform duration-300"
                          style={{ transform: active ? "translateX(12px)" : "translateX(0px)" }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/5 pt-4 text-[9px] font-mono text-white/20">
              SIMULATION GATEWAY: SocketCAN vcan0
            </div>
          </motion.div>
        )}

        {/* 2. Right Drawer: System Diagnostics Panel */}
        {selectedSys && sysData && (
          <motion.div
            key="system-diagnostics-drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 350, damping: 35 }}
            className="absolute right-0 top-0 bottom-0 w-80 bg-[#292823] border-l border-white/5 z-30 shadow-2xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#00698C]" />
                  <h3 className="font-mono text-xs tracking-widest text-[#d7d7d7]/50 uppercase font-bold">
                    SYSTEM DIAGNOSTICS
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedSys(null)}
                  className="p-1 rounded hover:bg-white/5 text-white/50 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <h4 className="text-md font-bold text-white leading-none">{sysData.name}</h4>
                  <span className="font-mono text-[9px] text-[#00698C] mt-1 block">
                    ECU ASSOCIATION: {sysData.ecu} ({sysData.ecuId})
                  </span>
                </div>

                <p className="text-[11px] text-[#d7d7d7]/60 leading-relaxed font-sans">
                  {sysData.desc}
                </p>

                <div className="space-y-2.5 font-mono text-xs">
                  <div className="flex justify-between border-b border-white/5 pb-1">
                    <span className="text-white/30 text-[10px]">INTEGRITY INDEX:</span>
                    <span className="text-white font-semibold">{sysHealth}%</span>
                  </div>

                  <div className="flex justify-between border-b border-white/5 pb-1">
                    <span className="text-white/30 text-[10px]">STATUS:</span>
                    <span className={sysStatus === "CRITICAL" ? "text-[#00698C] font-bold" : sysStatus === "WARNING" ? "text-[#00698C]" : "text-white/80"}>
                      {sysStatus}
                    </span>
                  </div>

                  {/* Active DTC Filter for this system */}
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[9px] text-white/20 uppercase tracking-widest block">Active Trouble Codes</span>
                    {dtcs.filter(d => d.ecu === sysData.category && d.status === "Active").length > 0 ? (
                      dtcs.filter(d => d.ecu === sysData.category && d.status === "Active").map((d, index) => {
                        if (!d.code) {
                          console.warn("Missing ID", d);
                        }
                        return (
                          <div key={d.code || `${d.desc}-${index}`} className="bg-[#00698C]/5 border border-[#00698C]/30 p-2.5 rounded-lg text-[10.5px]">
                            <div className="flex justify-between font-bold text-white">
                              <span><code>{d.code}</code></span>
                              <span className="text-[9px]">{d.severity}</span>
                            </div>
                            <span className="text-white/70 block mt-1 leading-snug">{d.desc}</span>
                            <span className="text-[#00698C] block mt-1.5 leading-snug font-sans text-[10px]">Action: {d.action}</span>
                          </div>
                        );
                      })
                    ) : (
                      <span className="text-[10px] text-white/20 italic block">No active DTC trouble codes on node.</span>
                    )}
                  </div>

                  {/* Sensor Data Packet list */}
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[9px] text-white/20 uppercase tracking-widest block">Physical Telemetry</span>
                    
                    {sysData.category === "brakes" && (
                      <div className="bg-white/5 border border-white/5 p-2 rounded-xl text-[10.5px] space-y-1">
                        <div className="flex justify-between"><span className="text-white/40">Pressure:</span><span className="text-white">{sensors.brakePressure} bar</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Fluid Level:</span><span className="text-white">{sensors.brakeFluid} %</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Pad Wear:</span><span className="text-white">{sensors.brakePadWear} %</span></div>
                      </div>
                    )}

                    {sysData.category === "abs" && (
                      <div className="bg-white/5 border border-white/5 p-2 rounded-xl text-[10.5px] space-y-1">
                        <div className="flex justify-between"><span className="text-white/40">FL Speed:</span><span className="text-white">{sensors.wheelSpeedFL} RPM</span></div>
                        <div className="flex justify-between"><span className="text-white/40">FR Speed:</span><span className="text-white">{sensors.wheelSpeedFR} RPM</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Pump State:</span><span className="text-white">{sensors.absActive ? "ENGAGED" : "NORMAL"}</span></div>
                      </div>
                    )}

                    {sysData.category === "engine" && (
                      <div className="bg-white/5 border border-white/5 p-2 rounded-xl text-[10.5px] space-y-1">
                        <div className="flex justify-between"><span className="text-white/40">Rumble RPM:</span><span className="text-white">{sensors.engineRpm} RPM</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Coolant Temp:</span><span className="text-white">{sensors.coolantTemp} °C</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Oil Press:</span><span className="text-white">{sensors.oilPressure} bar</span></div>
                      </div>
                    )}

                    {sysData.category === "battery" && (
                      <div className="bg-white/5 border border-white/5 p-2 rounded-xl text-[10.5px] space-y-1">
                        <div className="flex justify-between"><span className="text-white/40">SoC Pack:</span><span className="text-white">{sensors.batterySoc} %</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Voltage:</span><span className="text-white">{sensors.batteryVoltage} V</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Resistance:</span><span className="text-white">{sensors.batteryResistance} mΩ</span></div>
                      </div>
                    )}

                    {sysData.category === "fuel" && (
                      <div className="bg-white/5 border border-white/5 p-2 rounded-xl text-[10.5px] space-y-1">
                        <div className="flex justify-between"><span className="text-white/40">Tank Level:</span><span className="text-white">{sensors.fuelLevel} %</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Rail Press:</span><span className="text-white">{sensors.fuelRailPressure} MPa</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Pump Amp:</span><span className="text-white">{sensors.fuelPumpCurrent} A</span></div>
                      </div>
                    )}

                    {sysData.category === "airbags" && (
                      <div className="bg-white/5 border border-white/5 p-2 rounded-xl text-[10.5px] space-y-1">
                        <div className="flex justify-between"><span className="text-white/40">Deploy Loops:</span><span className="text-white">{sensors.airbagsConnected} / 8</span></div>
                        <div className="flex justify-between"><span className="text-white/40">Squib Res:</span><span className="text-white">{sensors.squibResistance} Ω</span></div>
                      </div>
                    )}

                    {!["brakes", "abs", "engine", "battery", "fuel", "airbags"].includes(sysData.category) && (
                      <div className="text-[10px] text-white/20 italic p-3 text-center border border-dashed border-white/5 rounded-lg">
                        Standard gateway CAN frame broadcast metrics.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-white/5 pt-4 text-[9px] font-mono text-white/20 flex items-center justify-between">
              <span>ECU NODE: {sysData.ecuId}</span>
              <span>COMMUNICATION: UDS SECURE</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
