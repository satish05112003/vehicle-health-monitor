"use client";

import React, { useEffect, useState } from "react";
import { useVehicleStore, CanFrame } from "../store/useVehicleStore";
import { DoubleBezelCard } from "./DoubleBezelCard";
import { 
  Play, 
  Pause, 
  Trash, 
  MagnifyingGlass,
  Warning
} from "@phosphor-icons/react";

export function LiveCanMonitor() {
  const { 
    canTraffic, 
    canPaused, 
    canFilter, 
    ignitionState, 
    activeFaults,
    sensors,
    toggleCanPause, 
    setCanFilter, 
    clearCanTraffic, 
    addCanFrame 
  } = useVehicleStore();

  const [searchQuery, setSearchQuery] = useState("");

  // Ticks background CAN frame broadcast simulation
  useEffect(() => {
    if (ignitionState === "OFF" || canPaused) return;

    const interval = setInterval(() => {
      // Pick a random ECU to transmit
      const ecus = ["brake", "abs", "airbag", "engine", "fuel", "battery"];
      const randomEcu = ecus[Math.floor(Math.random() * ecus.length)];

      let id = "";
      let src = "";
      let dest = "0x70"; // Sent to Dashboard Central Manager
      let payload = "";
      let status: "OK" | "CORRUPTED" | "OVERRIDDEN" = "OK";

      const timeStr = new Date().toLocaleTimeString([], { hour12: false }) + 
        `.${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`;

      // Format numeric sensor value to simulated 8-bit hex byte
      const toHex = (val: number, max: number = 255) => {
        const clamped = Math.min(Math.max(Math.round(val), 0), max);
        return clamped.toString(16).toUpperCase().padStart(2, "0");
      };

      switch (randomEcu) {
        case "brake":
          id = "0x180";
          src = "BRAKE_ECU (0x10)";
          const pressHex = toHex(sensors.brakePressure);
          const fluidHex = toHex(sensors.brakeFluid);
          const wearHex = toHex(sensors.brakePadWear);
          
          if (activeFaults.brake_wire_cut) {
            payload = "FF FF FF FF FF FF FF FF";
            status = "CORRUPTED";
          } else if (activeFaults.brake_pressure_loss || activeFaults.brake_fluid_leak) {
            payload = `${pressHex} ${fluidHex} ${wearHex} 00 00 FD A2 03`;
            status = "OVERRIDDEN";
          } else {
            payload = `${pressHex} ${fluidHex} ${wearHex} 00 00 A1 B2 C3`;
          }
          break;

        case "abs":
          id = "0x280";
          src = "ABS_ECU (0x20)";
          const flHex = toHex(sensors.wheelSpeedFL / 2);
          const frHex = toHex(sensors.wheelSpeedFR / 2);
          
          if (activeFaults.ecu_offline) {
            payload = "00 00 00 00 00 00 00 00";
            status = "CORRUPTED";
          } else if (activeFaults.abs_pump_fault || activeFaults.abs_sensor_fail) {
            payload = `${flHex} ${frHex} FF A0 B1 23 FC D1`;
            status = "OVERRIDDEN";
          } else {
            payload = `${flHex} ${frHex} 00 45 C2 98 A1 E3`;
          }
          break;

        case "airbag":
          id = "0x380";
          src = "AIRBAG_ECU (0x30)";
          const airbagsHex = toHex(sensors.airbagsConnected, 8);
          const squibHex = toHex(sensors.squibResistance * 10);
          
          if (activeFaults.airbag_disconnected) {
            payload = `${airbagsHex} ${squibHex} EE EE EE 00 A3 BD`;
            status = "CORRUPTED";
          } else if (activeFaults.seatbelt_sensor_fail) {
            payload = `${airbagsHex} ${squibHex} A1 B2 C3 44 55 66`;
            status = "OVERRIDDEN";
          } else {
            payload = `${airbagsHex} ${squibHex} 00 00 00 FA BD CF`;
          }
          break;

        case "engine":
          id = "0x480";
          src = "ENGINE_ECU (0x40)";
          const rpmHex = toHex(sensors.engineRpm / 30);
          const tempHex = toHex(sensors.coolantTemp);
          const pressEngHex = toHex(sensors.oilPressure * 50);
          
          if (activeFaults.can_timeout_engine) {
            payload = "FF FF FF FF 00 00 00 00";
            status = "CORRUPTED";
          } else if (activeFaults.engine_overheat || activeFaults.low_oil_pressure) {
            payload = `${rpmHex} ${tempHex} ${pressEngHex} FF 00 12 A4 C5`;
            status = "OVERRIDDEN";
          } else {
            payload = `${rpmHex} ${tempHex} ${pressEngHex} 00 00 98 DE F2`;
          }
          break;

        case "fuel":
          id = "0x580";
          src = "FUEL_ECU (0x50)";
          const fuelHex = toHex(sensors.fuelLevel);
          const pressureHex = toHex(sensors.fuelRailPressure / 2);
          const currHex = toHex(sensors.fuelPumpCurrent * 10);
          
          if (activeFaults.fuel_pump_fail) {
            payload = `${fuelHex} ${pressureHex} ${currHex} EE AA BB CC DD 00`;
            status = "CORRUPTED";
          } else if (activeFaults.fuel_critical) {
            payload = `${fuelHex} ${pressureHex} ${currHex} 00 01 02 A3 BD C4`;
            status = "OVERRIDDEN";
          } else {
            payload = `${fuelHex} ${pressureHex} ${currHex} 00 00 F1 E2 D3`;
          }
          break;

        case "battery":
          id = "0x680";
          src = "BATTERY_ECU (0x60)";
          const socHex = toHex(sensors.batterySoc);
          const voltHex = toHex(sensors.batteryVoltage * 10);
          const btempHex = toHex(sensors.batteryTemp);
          
          if (activeFaults.battery_low || activeFaults.soc_critical) {
            payload = `${socHex} ${voltHex} ${btempHex} EE 00 A3 FE 12 BC`;
            status = "OVERRIDDEN";
          } else {
            payload = `${socHex} ${voltHex} ${btempHex} 00 00 45 A6 C2`;
          }
          break;
      }

      if (id) {
        addCanFrame({ timestamp: timeStr, id, src, dest, payload, status });
      }
    }, 200);

    return () => clearInterval(interval);
  }, [ignitionState, canPaused, sensors, activeFaults, addCanFrame]);

  // Filter logs by ID or Search Query
  const filteredTraffic = canTraffic.filter((frame) => {
    const matchesSearch = 
      frame.src.toLowerCase().includes(searchQuery.toLowerCase()) || 
      frame.id.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesFilter = canFilter ? frame.status === canFilter : true;

    return matchesSearch && matchesFilter;
  });

  return (
    <DoubleBezelCard className="w-full flex flex-col justify-between min-h-[420px]">
      <div>
        {/* Header toolbar */}
        <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between border-b border-white/5 pb-4 mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00698C] animate-ping" />
            <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40">
              LIVE CAN-BUS TRAFFIC MONITOR (vcan0)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono">
            {/* Search Input */}
            <div className="relative">
              <input
                type="text"
                placeholder="FILTER BY ID/ECU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-2.5 py-1 text-[10px] bg-[#292823] border border-white/10 rounded font-mono text-[#d7d7d7] placeholder-white/20 focus:outline-none focus:border-[#00698C] w-40"
              />
              <MagnifyingGlass className="absolute left-2.5 top-2 w-3.5 h-3.5 text-white/30" />
            </div>

            {/* Error Filtering select */}
            <select
              value={canFilter}
              onChange={(e) => setCanFilter(e.target.value)}
              className="px-2.5 py-1 text-[10px] bg-[#292823] border border-white/10 rounded font-mono text-white/60 focus:outline-none"
            >
              <option value="">ALL PACKETS</option>
              <option value="OK">OK</option>
              <option value="OVERRIDDEN">OVERRIDDEN</option>
              <option value="CORRUPTED">CORRUPTED</option>
            </select>

            {/* Play/Pause */}
            <button
              onClick={toggleCanPause}
              className={`p-1.5 rounded border border-white/10 transition-colors ${
                canPaused ? "bg-[#00698C]/20 text-[#00698C]" : "bg-transparent text-white/60 hover:bg-white/5"
              }`}
              title={canPaused ? "Resume Logging" : "Pause Logging"}
            >
              {canPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>

            {/* Clear logs */}
            <button
              onClick={clearCanTraffic}
              className="p-1.5 rounded border border-white/10 bg-transparent text-white/60 hover:bg-white/5 transition-colors"
              title="Clear Traffic Logs"
            >
              <Trash className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Monospaced CAN frame rows */}
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-[10.5px]">
            <thead>
              <tr className="text-white/30 border-b border-white/5">
                <th className="pb-2 font-normal">TIMESTAMP</th>
                <th className="pb-2 font-normal">CAN ID</th>
                <th className="pb-2 font-normal">SOURCE ECU</th>
                <th className="pb-2 font-normal">DESTINATION</th>
                <th className="pb-2 font-normal">PAYLOAD (HEX)</th>
                <th className="pb-2 font-normal text-right">STATUS</th>
              </tr>
            </thead>
            <tbody>
              {filteredTraffic.length > 0 ? (
                filteredTraffic.map((frame, i) => (
                  <tr
                    key={i}
                    className={`border-b border-white/5 py-1 ${
                      frame.status === "CORRUPTED"
                        ? "bg-[#00698C]/5 text-[#00698C]"
                        : frame.status === "OVERRIDDEN"
                        ? "text-[#005977]"
                        : "text-[#d7d7d7]/80"
                    }`}
                  >
                    <td className="py-1.5 text-white/50">{frame.timestamp}</td>
                    <td className="py-1.5 font-bold">{frame.id}</td>
                    <td className="py-1.5">{frame.src}</td>
                    <td className="py-1.5">{frame.dest}</td>
                    <td className="py-1.5 font-semibold tracking-wider">{frame.payload}</td>
                    <td className="py-1.5 text-right font-bold flex items-center justify-end gap-1">
                      {frame.status !== "OK" && <Warning className="w-3.5 h-3.5" />}
                      <span>{frame.status}</span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-white/20 italic">
                    {ignitionState === "OFF"
                      ? "INSERT KEY AND INITIALIZE IGNITION TO ACTIVATE CAN BUS BROADCAST"
                      : "NO TELEMETRY PACKETS MATCHING FILTER"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="border-t border-white/5 pt-4">
        <div className="flex justify-between items-center font-mono text-[9px] text-white/30">
          <span>CAN BUS LOAD: {ignitionState === "OFF" ? "0%" : "3.4%"}</span>
          <span>BUFFER CAPACITY: 50 / 50 FRAMES</span>
        </div>
      </div>
    </DoubleBezelCard>
  );
}
