"use client";

import React from "react";
import { useVehicleStore } from "../store/useVehicleStore";
import { DoubleBezelCard } from "./DoubleBezelCard";
import { 
  Key, 
  Power, 
  Warning, 
  CheckCircle, 
  ArrowsCounterClockwise, 
  Wrench,
  Gauge
} from "@phosphor-icons/react";
import { motion, AnimatePresence } from "framer-motion";

export function ControlCenter() {
  const {
    ignitionState,
    keyInserted,
    safetyCheckProgress,
    safetyChecklist,
    drivingVerdict,
    activeFaults,
    insertKey,
    removeKey,
    startPreDrive,
    startEngine,
    stopEngine,
    resetSystem,
    injectFault,
    clearFault,
    clearAllFaults,
  } = useVehicleStore();

  const handleKeyToggle = () => {
    if (keyInserted) {
      removeKey();
    } else {
      insertKey();
    }
  };

  const handleStartStop = () => {
    if (ignitionState === "ENGINE_RUNNING") {
      stopEngine();
    } else if (drivingVerdict === "SAFE TO DRIVE") {
      startEngine();
    }
  };

  const handleMultiFault = () => {
    // Inject multiple severe faults simultaneously to trigger a cascade failure
    injectFault("brake_wire_cut");
    injectFault("abs_pump_fault");
    injectFault("airbag_disconnected");
    injectFault("engine_overheat");
    injectFault("ecu_offline");
  };

  // List of all simulated faults with details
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
    { id: "can_timeout_engine", label: "Engine CAN Timeout", category: "Comm", severity: "Critical" },
    { id: "ecu_offline", label: "ABS ECU Offline", category: "Comm", severity: "Critical" },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
      {/* Ignition & Pre-Drive Screen (Left) */}
      <div className="lg:col-span-5 flex flex-col gap-6">
        <DoubleBezelCard className="flex flex-col gap-6 items-center justify-center min-h-[300px]">
          <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40 w-full text-left">
            VEHICLE POWER & STARTUP
          </h2>

          <div className="flex flex-row items-center gap-12 py-6 w-full justify-around">
            {/* Key Slot */}
            <div className="flex flex-col items-center gap-3">
              <span className="font-mono text-[10px] tracking-wider text-[#d7d7d7]/40 uppercase">
                Ignition Key
              </span>
              <motion.button
                onClick={handleKeyToggle}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`w-16 h-16 rounded-full border flex items-center justify-center transition-colors duration-500 ${
                  keyInserted
                    ? "bg-[#00698C]/20 border-[#00698C] text-[#00698C] shadow-[0_0_20px_rgba(0,105,140,0.4)]"
                    : "bg-[#292823] border-white/10 text-white/30 hover:border-white/20"
                }`}
              >
                <Key className="w-8 h-8" weight="light" />
              </motion.button>
              <span className="font-mono text-[10px] text-white/60">
                {keyInserted ? "INSERTED" : "SLOT EMPTY"}
              </span>
            </div>

            {/* Engine Start/Stop */}
            <div className="flex flex-col items-center gap-3">
              <span className="font-mono text-[10px] tracking-wider text-[#d7d7d7]/40 uppercase">
                Engine Control
              </span>
              <motion.button
                disabled={!keyInserted || (drivingVerdict !== "SAFE TO DRIVE" && ignitionState !== "ENGINE_RUNNING")}
                onClick={handleStartStop}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`w-20 h-20 rounded-full border-2 flex flex-col items-center justify-center transition-all duration-500 ${
                  ignitionState === "ENGINE_RUNNING"
                    ? "bg-transparent border-[#00698C] text-white shadow-[0_0_25px_rgba(0,105,140,0.6)] animate-pulse"
                    : keyInserted && drivingVerdict === "SAFE TO DRIVE"
                    ? "bg-[#00698C]/20 border-[#00698C] text-[#00698C] hover:bg-[#00698C]/30 hover:text-white cursor-pointer"
                    : "bg-[#292823] border-white/5 text-white/10 cursor-not-allowed"
                }`}
              >
                <Power className="w-8 h-8" weight="bold" />
                <span className="text-[9px] font-sans font-bold tracking-widest mt-1 block leading-none">
                  {ignitionState === "ENGINE_RUNNING" ? "STOP" : "START"}
                </span>
              </motion.button>
              <span className="font-mono text-[10px] text-white/60">
                {ignitionState === "ENGINE_RUNNING" ? "RUNNING" : "OFF"}
              </span>
            </div>
          </div>

          {/* Action Trigger / Pre-drive Progress bar */}
          <div className="w-full border-t border-white/5 pt-4">
            {keyInserted && ignitionState === "KEY_INSERTED" && drivingVerdict === "PENDING" && (
              <motion.button
                onClick={startPreDrive}
                className="w-full py-2.5 rounded-lg bg-[#00698C] hover:bg-[#00698C]/80 text-white font-mono text-xs tracking-widest transition-all duration-300"
              >
                RUN PRE-DRIVE SAFETY INSPECTION
              </motion.button>
            )}

            {ignitionState === "INSPECTING" && (
              <div className="space-y-2">
                <div className="flex justify-between font-mono text-[10px] text-[#d7d7d7]/60">
                  <span>SAFETY DIAGNOSTICS IN PROGRESS...</span>
                  <span>{Math.round(safetyCheckProgress)}%</span>
                </div>
                <div className="w-full bg-white/5 rounded-full h-1 overflow-hidden">
                  <motion.div
                    className="bg-[#00698C] h-full"
                    style={{ width: `${safetyCheckProgress}%` }}
                  />
                </div>
              </div>
            )}

            {drivingVerdict !== "OFF" && drivingVerdict !== "PENDING" && ignitionState !== "INSPECTING" && (
              <div className="flex items-center justify-between font-mono text-xs bg-[#292823] border border-white/5 rounded-lg p-3">
                <span className="text-[#d7d7d7]/50">INSPECTION RESULT:</span>
                <span className={`font-bold flex items-center gap-1.5 ${
                  drivingVerdict === "SAFE TO DRIVE" ? "text-white" : "text-[#00698C] animate-pulse"
                }`}>
                  {drivingVerdict === "SAFE TO DRIVE" ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-[#00698C]" />
                      SAFE TO DRIVE
                    </>
                  ) : (
                    <>
                      <Warning className="w-4 h-4 text-[#00698C]" />
                      DO NOT DRIVE
                    </>
                  )}
                </span>
              </div>
            )}
          </div>
        </DoubleBezelCard>

        {/* Pre-Drive Checklist Summary Card */}
        <DoubleBezelCard className="flex flex-col gap-4">
          <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40">
            SYSTEM CHECKS STATUS
          </h2>
          <div className="space-y-2.5 max-h-[170px] overflow-y-auto pr-1">
            {safetyChecklist.map((check, i) => {
              if (!check.id) {
                console.warn("Missing ID", check);
              }
              return (
                <div
                  key={check.id || `${check.name}-${i}`}
                  className="flex items-center justify-between font-mono text-[11px] border-b border-white/5 pb-1.5"
                >
                  <span className="text-[#d7d7d7]/60">{check.name}</span>
                <span className={
                  !check.checked 
                    ? "text-white/20" 
                    : check.passed 
                    ? "text-[#00698C]" 
                    : "text-[#00698C] underline decoration-[#00698C]/40 font-semibold"
                }>
                  {!check.checked ? "PENDING" : check.passed ? "PASSED" : "FAILED"}
                </span>
              </div>
            );
          })}
          </div>
        </DoubleBezelCard>
      </div>

      {/* Fault Injector Panel (Right) */}
      <div className="lg:col-span-7">
        <DoubleBezelCard className="h-full flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#00698C]" />
              <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40">
                REAL VEHICLE FAILURE SIMULATOR
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleMultiFault}
                className="px-2.5 py-1 text-[10px] font-mono tracking-wider bg-transparent border border-white/10 rounded text-white hover:bg-white/5 active:scale-95 transition-all"
              >
                CASCADE FAULT
              </button>
              <button
                onClick={clearAllFaults}
                className="px-2.5 py-1 text-[10px] font-mono tracking-wider bg-[#00698C]/20 border border-[#00698C]/50 rounded text-white hover:bg-[#00698C]/40 active:scale-95 transition-all flex items-center gap-1"
              >
                <ArrowsCounterClockwise className="w-3.5 h-3.5" />
                RESET FAULTS
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto max-h-[360px] pr-2 scrollbar-thin">
            {faultList.map((fault, i) => {
              const active = activeFaults[fault.id] || false;
              if (!fault.id) {
                console.warn("Missing ID", fault);
              }
              return (
                <div
                  key={fault.id || `${fault.label}-${i}`}
                  onClick={() => active ? clearFault(fault.id) : injectFault(fault.id)}
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all duration-300 cursor-pointer ${
                    active
                      ? "bg-[#00698C]/15 border-[#00698C] shadow-[0_0_10px_rgba(0,105,140,0.2)]"
                      : "bg-[#292823]/40 border-white/5 hover:border-white/10 hover:bg-[#292823]/60"
                  }`}
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-sans text-xs font-semibold text-white">
                      {fault.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[9px] text-white/30 uppercase">
                        {fault.category}
                      </span>
                      <span className={`font-mono text-[8px] px-1 rounded ${
                        fault.severity === "Critical" 
                          ? "bg-[#00698C]/30 text-white font-bold" 
                          : "bg-white/5 text-white/60"
                      }`}>
                        {fault.severity}
                      </span>
                    </div>
                  </div>

                  {/* Glassmorphic Switch */}
                  <div className={`w-8 h-4 rounded-full p-0.5 transition-colors duration-300 relative ${
                    active ? "bg-[#00698C]" : "bg-white/10"
                  }`}>
                    <motion.div
                      layout
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      className="w-3 h-3 rounded-full bg-white shadow-sm"
                      style={{ x: active ? 16 : 0 }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </DoubleBezelCard>
      </div>
    </div>
  );
}
