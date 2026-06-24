"use client";

import React, { useState } from "react";
import { useVehicleStore, EcuStatus } from "../store/useVehicleStore";
import { DoubleBezelCard } from "./DoubleBezelCard";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Wrench, 
  Pulse, 
  Info,
  CircleNotch,
  Warning
} from "@phosphor-icons/react";

type SubsystemId = 
  | "engine"
  | "brakes"
  | "abs"
  | "airbags"
  | "fuel"
  | "battery"
  | "cooling"
  | "steering"
  | "transmission"
  | "tires"
  | "sensors"
  | "ecu_network";

interface SubsystemData {
  name: string;
  ecu: string;
  ecuId: string;
  description: string;
}

const subsystems: Record<SubsystemId, SubsystemData> = {
  engine: { name: "Engine Core", ecu: "Engine ECU", ecuId: "0x40", description: "V6 Twin-Turbo simulation engine and combustion monitors." },
  brakes: { name: "Brake System", ecu: "Brake ECU", ecuId: "0x10", description: "Brake pressure sensors, fluid monitors, and pad wear diagnostics." },
  abs: { name: "Anti-lock Braking (ABS)", ecu: "ABS ECU", ecuId: "0x20", description: "Wheel speeds sensors, pump motor circuits, and traction controls." },
  airbags: { name: "SRS Airbag System", ecu: "Airbag ECU", ecuId: "0x30", description: "Driver and passenger squib resistance loops and seatbelt locks." },
  fuel: { name: "Fuel & Delivery", ecu: "Fuel ECU", ecuId: "0x50", description: "Fuel level sensor, fuel rail pressure, and pump current." },
  battery: { name: "Battery & BMS", ecu: "Battery ECU (BMS)", ecuId: "0x60", description: "High-voltage battery pack state of charge, temp, and resistance." },
  cooling: { name: "Cooling Circuit", ecu: "Engine ECU", ecuId: "0x40", description: "Radiator, coolant temp sensors, and electric fan diagnostics." },
  steering: { name: "Steering System", ecu: "Body Control", ecuId: "0x70", description: "Steering rack angle sensors and power steering electric motor feedback." },
  transmission: { name: "Drivetrain & Gearbox", ecu: "Engine ECU", ecuId: "0x40", description: "Torque converter, gear selector solenoids, and clutch slips." },
  tires: { name: "Tire Pressure (TPMS)", ecu: "ABS ECU", ecuId: "0x20", description: "TPMS wireless sensors monitoring tire air pressures and temp." },
  sensors: { name: "ADAS Sensor Suite", ecu: "Body Control", ecuId: "0x70", description: "Ultrasonic sensors, front-facing radar, and camera diagnostics." },
  ecu_network: { name: "ECU CAN Network", ecu: "Central Manager", ecuId: "0x70", description: "High-speed CAN bus routing logs and telemetry packets." },
};

export function VehicleHologram() {
  const { activeFaults, sensors, ecus, healthScore } = useVehicleStore();
  const [selectedSubsystem, setSelectedSubsystem] = useState<SubsystemId | null>(null);
  const [hoveredSubsystem, setHoveredSubsystem] = useState<SubsystemId | null>(null);

  // Helper to determine active status of subsystem based on faults
  const getSubsystemStatus = (id: SubsystemId): EcuStatus => {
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
      case "ecu_network":
        if (activeFaults.ecu_offline || activeFaults.can_timeout_engine) return "WARNING";
        return "OK";
      default:
        return "OK";
    }
  };

  // Helper to retrieve status color palette (Cerulean derivations)
  const getStatusColor = (status: EcuStatus, isText = false) => {
    switch (status) {
      case "CRITICAL":
        return isText ? "text-[#00698C] font-bold" : "#00698C"; // Bright blinking Cerulean
      case "WARNING":
        return isText ? "text-[#00698C]" : "#005977"; // Standard Cerulean
      case "OFFLINE":
        return isText ? "text-white/20" : "#292823"; // Dimmed graphite
      default:
        return isText ? "text-white/80" : "#003b4f"; // Soft background Cerulean
    }
  };

  const getSubsystemHealth = (id: SubsystemId): number => {
    switch (id) {
      case "brakes":
        return ecus.brake?.health ?? 100;
      case "abs":
        return ecus.abs?.health ?? 100;
      case "airbags":
        return ecus.airbag?.health ?? 100;
      case "engine":
        return ecus.engine?.health ?? 100;
      case "fuel":
        return ecus.fuel?.health ?? 100;
      case "battery":
        return ecus.battery?.health ?? 100;
      case "cooling":
        return activeFaults.engine_overheat ? 30 : 100;
      default:
        return 100;
    }
  };

  const currentSelection = selectedSubsystem || hoveredSubsystem;
  const sysData = currentSelection ? subsystems[currentSelection] : null;
  const sysStatus = currentSelection ? getSubsystemStatus(currentSelection) : "OK";
  const sysHealth = currentSelection ? getSubsystemHealth(currentSelection) : healthScore;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full">
      {/* Hologram Box (Left) */}
      <div className="xl:col-span-8">
        <DoubleBezelCard className="flex flex-col items-center justify-between min-h-[480px] relative overflow-hidden">
          <div className="flex justify-between items-start w-full">
            <div>
              <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40 leading-none">
                INTERACTIVE VEHICLE WIREFRAME
              </h2>
              <span className="font-sans text-[11px] text-[#d7d7d7]/50 mt-1 block">
                Hover or click components for detailed diagnostic reports
              </span>
            </div>
            <div className="flex items-center gap-1 font-mono text-[10px] bg-[#292823] px-2 py-1 border border-white/5 rounded">
              <Pulse className="w-3.5 h-3.5 text-[#00698C] animate-pulse" />
              <span>3D蓝图 SCAN ACTIVE</span>
            </div>
          </div>

          {/* SVG Vehicle Hologram */}
          <div className="w-full max-w-lg h-96 relative flex items-center justify-center my-4 select-none">
            {/* Background scanner sweep */}
            <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_45%,rgba(0,105,140,0.05)_50%,transparent_55%)] bg-[size:100%_20px] pointer-events-none animate-[scan_6s_linear_infinite]" />

            <svg
              viewBox="0 0 400 200"
              className="w-full h-full text-[#d7d7d7]/20 stroke-1 fill-none stroke-current"
            >
              {/* CHASSIS BLUEPRINT GRID lines */}
              <line x1="200" y1="10" x2="200" y2="190" strokeDasharray="3 3" strokeOpacity="0.3" />
              <line x1="50" y1="100" x2="350" y2="100" strokeDasharray="3 3" strokeOpacity="0.3" />

              {/* Vehicle Body Contour */}
              <path
                d="M 80 70 
                   C 100 40, 160 30, 200 30 
                   C 240 30, 300 40, 320 70 
                   L 330 90 
                   C 345 90, 350 95, 350 100 
                   C 350 105, 345 110, 330 110 
                   L 320 130 
                   C 300 160, 240 170, 200 170 
                   C 160 170, 100 160, 80 130 
                   L 70 110 
                   C 55 110, 50 105, 50 100 
                   C 50 95, 55 90, 70 90 
                   Z"
                strokeWidth="1.5"
                stroke="#d7d7d7"
                strokeOpacity="0.15"
              />

              {/* WINDSHIELD */}
              <path d="M 120 70 C 130 65, 170 65, 180 70 L 190 95 C 190 95, 150 100, 120 95 Z" strokeOpacity="0.2" />

              {/* ECU Network CAN Wires */}
              <g strokeOpacity="0.25" strokeDasharray="4 2">
                <line x1="110" y1="65" x2="160" y2="100" stroke="#00698C" />
                <line x1="110" y1="135" x2="160" y2="100" stroke="#00698C" />
                <line x1="280" y1="65" x2="210" y2="100" stroke="#00698C" />
                <line x1="280" y1="135" x2="210" y2="100" stroke="#00698C" />
                <line x1="160" y1="100" x2="210" y2="100" stroke="#00698C" strokeWidth="1.5" />
              </g>

              {/* 1. ENGINE BLOCK */}
              <g
                className="cursor-pointer pointer-events-auto"
                onMouseEnter={() => setHoveredSubsystem("engine")}
                onMouseLeave={() => setHoveredSubsystem(null)}
                onClick={() => setSelectedSubsystem("engine")}
              >
                <motion.rect
                  x="75"
                  y="75"
                  width="45"
                  height="50"
                  rx="6"
                  fill={hoveredSubsystem === "engine" || selectedSubsystem === "engine" ? "rgba(0,105,140,0.1)" : "transparent"}
                  stroke={getSubsystemStatus("engine") === "CRITICAL" ? "#00698C" : "#00698C"}
                  strokeWidth={hoveredSubsystem === "engine" || selectedSubsystem === "engine" ? 2 : 1}
                  className={getSubsystemStatus("engine") === "CRITICAL" ? "animate-pulse" : ""}
                />
                <text x="83" y="104" fontSize="8" fill="#d7d7d7" fillOpacity="0.5" className="font-mono pointer-events-none select-none">
                  ENG 0x40
                </text>
              </g>

              {/* 2. TRANSMISSION */}
              <g
                className="cursor-pointer pointer-events-auto"
                onMouseEnter={() => setHoveredSubsystem("transmission")}
                onMouseLeave={() => setHoveredSubsystem(null)}
                onClick={() => setSelectedSubsystem("transmission")}
              >
                <motion.rect
                  x="125"
                  y="85"
                  width="35"
                  height="30"
                  rx="4"
                  fill={hoveredSubsystem === "transmission" || selectedSubsystem === "transmission" ? "rgba(0,105,140,0.1)" : "transparent"}
                  stroke="#d7d7d7"
                  strokeOpacity="0.25"
                  strokeWidth={hoveredSubsystem === "transmission" || selectedSubsystem === "transmission" ? 2 : 1}
                />
                <text x="130" y="103" fontSize="7" fill="#d7d7d7" fillOpacity="0.4" className="font-mono pointer-events-none">
                  TRANS
                </text>
              </g>

              {/* 3. BATTERY SYSTEM */}
              <g
                className="cursor-pointer pointer-events-auto"
                onMouseEnter={() => setHoveredSubsystem("battery")}
                onMouseLeave={() => setHoveredSubsystem(null)}
                onClick={() => setSelectedSubsystem("battery")}
              >
                <motion.rect
                  x="165"
                  y="60"
                  width="70"
                  height="80"
                  rx="8"
                  fill={hoveredSubsystem === "battery" || selectedSubsystem === "battery" ? "rgba(0,105,140,0.1)" : "transparent"}
                  stroke={getSubsystemStatus("battery") === "CRITICAL" ? "#00698C" : "#d7d7d7"}
                  strokeOpacity={getSubsystemStatus("battery") === "CRITICAL" ? 1 : 0.25}
                  strokeWidth={hoveredSubsystem === "battery" || selectedSubsystem === "battery" ? 2 : 1}
                  className={getSubsystemStatus("battery") === "CRITICAL" ? "animate-pulse" : ""}
                />
                <text x="180" y="104" fontSize="8" fill="#d7d7d7" fillOpacity="0.5" className="font-mono pointer-events-none">
                  BMS 0x60
                </text>
              </g>

              {/* 4. FUEL SYSTEM */}
              <g
                className="cursor-pointer pointer-events-auto"
                onMouseEnter={() => setHoveredSubsystem("fuel")}
                onMouseLeave={() => setHoveredSubsystem(null)}
                onClick={() => setSelectedSubsystem("fuel")}
              >
                <motion.rect
                  x="245"
                  y="65"
                  width="40"
                  height="70"
                  rx="6"
                  fill={hoveredSubsystem === "fuel" || selectedSubsystem === "fuel" ? "rgba(0,105,140,0.1)" : "transparent"}
                  stroke={getSubsystemStatus("fuel") === "CRITICAL" ? "#00698C" : "#d7d7d7"}
                  strokeOpacity={getSubsystemStatus("fuel") === "CRITICAL" ? 1 : 0.25}
                  strokeWidth={hoveredSubsystem === "fuel" || selectedSubsystem === "fuel" ? 2 : 1}
                  className={getSubsystemStatus("fuel") === "CRITICAL" ? "animate-pulse" : ""}
                />
                <text x="253" y="104" fontSize="8" fill="#d7d7d7" fillOpacity="0.5" className="font-mono pointer-events-none">
                  FUEL 0x50
                </text>
              </g>

              {/* 5. TIRES & TPMS (Four Circles around wheels) */}
              {/* Wheel FL */}
              <g
                className="cursor-pointer pointer-events-auto"
                onMouseEnter={() => setHoveredSubsystem("tires")}
                onMouseLeave={() => setHoveredSubsystem(null)}
                onClick={() => setSelectedSubsystem("tires")}
              >
                <motion.rect x="90" y="30" width="30" height="15" rx="3" fill="transparent" stroke="#d7d7d7" strokeOpacity="0.4" />
                <motion.rect x="90" y="155" width="30" height="15" rx="3" fill="transparent" stroke="#d7d7d7" strokeOpacity="0.4" />
                <motion.rect x="270" y="30" width="30" height="15" rx="3" fill="transparent" stroke="#d7d7d7" strokeOpacity="0.4" />
                <motion.rect x="270" y="155" width="30" height="15" rx="3" fill="transparent" stroke="#d7d7d7" strokeOpacity="0.4" />
              </g>

              {/* 6. BRAKE SYSTEM / ABS */}
              <g
                className="cursor-pointer pointer-events-auto"
                onMouseEnter={() => setHoveredSubsystem("brakes")}
                onMouseLeave={() => setHoveredSubsystem(null)}
                onClick={() => setSelectedSubsystem("brakes")}
              >
                {/* Brake FL brake calliper zone */}
                <path d="M 85 37 L 85 45" stroke={getSubsystemStatus("brakes") === "CRITICAL" ? "#00698C" : "#00698C"} strokeWidth="3" />
                <path d="M 85 162 L 85 170" stroke={getSubsystemStatus("brakes") === "CRITICAL" ? "#00698C" : "#00698C"} strokeWidth="3" />
                <path d="M 265 37 L 265 45" stroke={getSubsystemStatus("brakes") === "CRITICAL" ? "#00698C" : "#00698C"} strokeWidth="3" />
                <path d="M 265 162 L 265 170" stroke={getSubsystemStatus("brakes") === "CRITICAL" ? "#00698C" : "#00698C"} strokeWidth="3" />
              </g>

              {/* 7. AIRBAG SYSTEM */}
              <g
                className="cursor-pointer pointer-events-auto"
                onMouseEnter={() => setHoveredSubsystem("airbags")}
                onMouseLeave={() => setHoveredSubsystem(null)}
                onClick={() => setSelectedSubsystem("airbags")}
              >
                <circle cx="130" cy="80" r="4" fill={hoveredSubsystem === "airbags" ? "#00698C" : "#00698C"} fillOpacity={getSubsystemStatus("airbags") === "CRITICAL" ? 0.9 : 0.3} className={getSubsystemStatus("airbags") === "CRITICAL" ? "animate-pulse" : ""} />
                <circle cx="130" cy="120" r="4" fill={hoveredSubsystem === "airbags" ? "#00698C" : "#00698C"} fillOpacity={getSubsystemStatus("airbags") === "CRITICAL" ? 0.9 : 0.3} className={getSubsystemStatus("airbags") === "CRITICAL" ? "animate-pulse" : ""} />
              </g>

              {/* 8. COOLING SYSTEM (Front radiator) */}
              <g
                className="cursor-pointer pointer-events-auto"
                onMouseEnter={() => setHoveredSubsystem("cooling")}
                onMouseLeave={() => setHoveredSubsystem(null)}
                onClick={() => setSelectedSubsystem("cooling")}
              >
                <path d="M 60 70 L 60 130" stroke="#d7d7d7" strokeWidth="2.5" strokeOpacity="0.3" />
                <path d="M 57 75 L 57 125" stroke="#d7d7d7" strokeWidth="1" strokeOpacity="0.2" />
              </g>
            </svg>
          </div>

          <div className="flex gap-4 w-full border-t border-white/5 pt-4">
            <span className="font-mono text-[10px] text-white/40">SYSTEM HEALTH SUMMARY:</span>
            <div className="flex flex-wrap gap-2.5">
              {(Object.keys(subsystems) as SubsystemId[]).map((key) => {
                const stat = getSubsystemStatus(key);
                return (
                  <span
                    key={key}
                    className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${
                      stat === "CRITICAL" 
                        ? "bg-[#00698C] text-white font-bold" 
                        : stat === "WARNING"
                        ? "bg-[#00698C]/20 border border-[#00698C]/60 text-white"
                        : "bg-white/5 text-[#d7d7d7]/40"
                    }`}
                  >
                    {subsystems[key].name.substring(0, 8)}
                  </span>
                );
              })}
            </div>
          </div>
        </DoubleBezelCard>
      </div>

      {/* HUD System Detail Sidebar (Right) */}
      <div className="xl:col-span-4">
        <DoubleBezelCard className="h-full flex flex-col justify-between min-h-[480px]">
          <div>
            <div className="flex items-center gap-2 border-b border-white/5 pb-4 mb-4">
              <Info className="w-5 h-5 text-[#00698C]" />
              <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40">
                DIAGNOSTIC H.U.D.
              </h2>
            </div>

            <AnimatePresence mode="wait">
              {sysData ? (
                <motion.div
                  key={currentSelection}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div>
                    <h3 className="text-lg font-sans font-bold text-white leading-none">
                      {sysData.name}
                    </h3>
                    <span className="font-mono text-[10px] text-[#00698C] mt-1 block">
                      ECU NODE: {sysData.ecu} ({sysData.ecuId})
                    </span>
                  </div>

                  <p className="text-xs text-[#d7d7d7]/70 leading-relaxed font-sans">
                    {sysData.description}
                  </p>

                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between border-b border-white/5 pb-1.5">
                      <span className="text-[#d7d7d7]/40">STATUS:</span>
                      <span className={getStatusColor(sysStatus, true)}>
                        {sysStatus}
                      </span>
                    </div>

                    <div className="flex justify-between border-b border-white/5 pb-1.5">
                      <span className="text-[#d7d7d7]/40">INTEGRITY INDEX:</span>
                      <span className="text-white font-semibold">
                        {sysHealth}%
                      </span>
                    </div>

                    {/* Subsystem Telemetry Details */}
                    <div className="space-y-2 pt-2">
                      <span className="text-[10px] text-white/30 uppercase tracking-widest block">
                        Live Bus Packets
                      </span>

                      {currentSelection === "brakes" && (
                        <div className="text-[11px] space-y-1 bg-white/5 p-2.5 rounded-lg border border-white/5">
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Pressure:</span><span className="text-white">{sensors.brakePressure} bar</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Fluid Level:</span><span className="text-white">{sensors.brakeFluid} %</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Pad Wear:</span><span className="text-white">{sensors.brakePadWear} %</span></div>
                        </div>
                      )}

                      {currentSelection === "abs" && (
                        <div className="text-[11px] space-y-1 bg-white/5 p-2.5 rounded-lg border border-white/5">
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">FL Speed:</span><span className="text-white">{sensors.wheelSpeedFL} RPM</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">FR Speed:</span><span className="text-white">{sensors.wheelSpeedFR} RPM</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">ABS Loop:</span><span className="text-white">{sensors.absActive ? "ENGAGED" : "NORMAL"}</span></div>
                        </div>
                      )}

                      {currentSelection === "engine" && (
                        <div className="text-[11px] space-y-1 bg-white/5 p-2.5 rounded-lg border border-white/5">
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">RPM:</span><span className="text-white">{sensors.engineRpm} RPM</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Coolant Temp:</span><span className="text-white">{sensors.coolantTemp} °C</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Oil Pressure:</span><span className="text-white">{sensors.oilPressure} bar</span></div>
                        </div>
                      )}

                      {currentSelection === "battery" && (
                        <div className="text-[11px] space-y-1 bg-white/5 p-2.5 rounded-lg border border-white/5">
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Voltage:</span><span className="text-white">{sensors.batteryVoltage} V</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Charge (SoC):</span><span className="text-white">{sensors.batterySoc} %</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Resistance:</span><span className="text-white">{sensors.batteryResistance} mΩ</span></div>
                        </div>
                      )}

                      {currentSelection === "airbags" && (
                        <div className="text-[11px] space-y-1 bg-white/5 p-2.5 rounded-lg border border-white/5">
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Airbag Loops:</span><span className="text-white">{sensors.airbagsConnected} / 8</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Squib Resistance:</span><span className="text-white">{sensors.squibResistance} Ω</span></div>
                        </div>
                      )}

                      {currentSelection === "fuel" && (
                        <div className="text-[11px] space-y-1 bg-white/5 p-2.5 rounded-lg border border-white/5">
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Fuel Level:</span><span className="text-white">{sensors.fuelLevel} %</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Rail Pressure:</span><span className="text-white">{sensors.fuelRailPressure} MPa</span></div>
                          <div className="flex justify-between"><span className="text-[#d7d7d7]/50">Pump Current:</span><span className="text-white">{sensors.fuelPumpCurrent} A</span></div>
                        </div>
                      )}

                      {currentSelection && !["brakes", "abs", "engine", "battery", "airbags", "fuel"].includes(currentSelection) && (
                        <div className="text-[10px] text-white/30 italic p-3 text-center border border-dashed border-white/5 rounded-lg">
                          Dynamic telemetry piped via standard gateway CAN frame
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div className="space-y-4">
                  <h3 className="text-md font-sans font-semibold text-white">
                    Overall Vehicle Diagnostic Status
                  </h3>
                  <p className="text-xs text-[#d7d7d7]/50 font-sans leading-relaxed">
                    All virtual ECUs are broadcasting heartbeat signals on the virtual SocketCAN vcan0 interface. Click any highlighted region on the vehicle blueprint wireframe to isolate ECU diagnostics.
                  </p>

                  <div className="space-y-2 pt-4">
                    <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/5">
                      <div className="w-8 h-8 rounded-full border border-white/5 flex items-center justify-center bg-[#292823]">
                        <CircleNotch className="w-4 h-4 text-[#00698C] animate-spin" />
                      </div>
                      <div>
                        <span className="text-xs text-white block font-semibold leading-none">Diagnostic Logger Running</span>
                        <span className="text-[10px] text-[#d7d7d7]/40 font-mono mt-0.5 block">Listening on vcan0</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </AnimatePresence>
          </div>

          <div className="border-t border-white/5 pt-4">
            <div className="flex items-center gap-2 text-[10px] font-mono text-white/30">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00698C] animate-ping" />
              <span>COMMUNICATION MODE: UDS ON CAN ISOLATION</span>
            </div>
          </div>
        </DoubleBezelCard>
      </div>
    </div>
  );
}
