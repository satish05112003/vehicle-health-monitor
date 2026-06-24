"use client";

import React, { useEffect, useState } from "react";
import { useVehicleStore, EcuStatus } from "../store/useVehicleStore";
import { DoubleBezelCard } from "./DoubleBezelCard";
import { 
  Gauge, 
  Thermometer, 
  Drop, 
  Lightning, 
  Wind, 
  Gear, 
  Radioactive, 
  Wrench
} from "@phosphor-icons/react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";

interface ChartDataPoint {
  time: string;
  rpm: number;
  soc: number;
}

export function TelemetryGrid() {
  const { sensors, ecus, healthScore, activeFaults, ignitionState, tickTelemetry } = useVehicleStore();
  const [chartHistory, setChartHistory] = useState<ChartDataPoint[]>([]);

  // Ticks the telemetry values every 300ms
  useEffect(() => {
    const interval = setInterval(() => {
      tickTelemetry();
    }, 400);
    return () => clearInterval(interval);
  }, [tickTelemetry]);

  // Keep track of charts telemetry history
  useEffect(() => {
    if (ignitionState === "OFF") return;
    
    const interval = setInterval(() => {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setChartHistory((prev) => {
        const next = [...prev, { time: timeStr, rpm: sensors.engineRpm, soc: sensors.batterySoc }];
        if (next.length > 10) next.shift(); // Keep only last 10 ticks
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [ignitionState, sensors.engineRpm, sensors.batterySoc]);

  // Helper to determine status style using Cerulean variations
  const getStatusBadge = (status: EcuStatus) => {
    switch (status) {
      case "CRITICAL":
        return "bg-[#00698C] text-white font-bold animate-pulse shadow-[0_0_10px_rgba(0,105,140,0.4)]";
      case "WARNING":
        return "bg-[#00698C]/20 border border-[#00698C]/50 text-white font-medium";
      case "OFFLINE":
        return "bg-white/5 text-[#d7d7d7]/30 border border-white/5";
      default:
        return "bg-[#292823] border border-white/10 text-white/80";
    }
  };

  // Helper to check specific system status
  const getSystemStatus = (id: string): EcuStatus => {
    if (id === "brake") {
      if (activeFaults.brake_wire_cut) return "CRITICAL";
      if (activeFaults.brake_pressure_loss || activeFaults.brake_fluid_leak) return "WARNING";
      return ecus.brake?.status || "OK";
    }
    if (id === "abs") {
      if (activeFaults.ecu_offline) return "OFFLINE";
      if (activeFaults.abs_pump_fault) return "CRITICAL";
      if (activeFaults.abs_sensor_fail) return "WARNING";
      return ecus.abs?.status || "OK";
    }
    if (id === "airbag") {
      if (activeFaults.airbag_disconnected) return "CRITICAL";
      if (activeFaults.seatbelt_sensor_fail) return "WARNING";
      return ecus.airbag?.status || "OK";
    }
    if (id === "engine") {
      if (activeFaults.can_timeout_engine) return "OFFLINE";
      if (activeFaults.low_oil_pressure || activeFaults.engine_overheat) return "CRITICAL";
      return ecus.engine?.status || "OK";
    }
    if (id === "fuel") {
      if (activeFaults.fuel_pump_fail) return "CRITICAL";
      if (activeFaults.fuel_critical) return "WARNING";
      return ecus.fuel?.status || "OK";
    }
    if (id === "battery") {
      if (activeFaults.soc_critical || activeFaults.battery_low) return "CRITICAL";
      return ecus.battery?.status || "OK";
    }
    if (id === "cooling") {
      if (activeFaults.engine_overheat) return "CRITICAL";
      return "OK";
    }
    return "OK";
  };

  const getSystemHealth = (id: string): number => {
    if (id === "brake") return ecus.brake?.health ?? 100;
    if (id === "abs") return ecus.abs?.health ?? 100;
    if (id === "airbag") return ecus.airbag?.health ?? 100;
    if (id === "engine") return ecus.engine?.health ?? 100;
    if (id === "fuel") return ecus.fuel?.health ?? 100;
    if (id === "battery") return ecus.battery?.health ?? 100;
    if (id === "cooling") return activeFaults.engine_overheat ? 25 : 100;
    return 100;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 w-full">
      {/* 1. Overall Health Score Circle Gauge */}
      <DoubleBezelCard className="flex flex-col items-center justify-between text-center min-h-[250px] lg:col-span-1">
        <h3 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40 uppercase w-full text-left">
          VEHICLE HEALTH SCORE
        </h3>

        <div className="relative w-32 h-32 flex items-center justify-center my-2">
          {/* SVG Circular Ring */}
          <svg className="w-full h-full transform -rotate-90">
            <circle
              cx="64"
              cy="64"
              r="52"
              className="stroke-white/5 fill-none"
              strokeWidth="6"
            />
            <circle
              cx="64"
              cy="64"
              r="52"
              className="stroke-[#00698C] fill-none transition-all duration-1000 ease-out"
              strokeWidth="6"
              strokeDasharray={326.7}
              strokeDashoffset={326.7 - (326.7 * healthScore) / 100}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="text-3xl font-bold font-mono text-white leading-none">
              {healthScore}
            </span>
            <span className="text-[9px] font-mono text-[#d7d7d7]/40 tracking-widest mt-1 block">
              SYSTEM INDEX
            </span>
          </div>
        </div>

        <div className="font-mono text-[10px] text-[#d7d7d7]/50 mt-1">
          {healthScore === 100 ? (
            <span className="text-[#00698C] font-semibold">ALL SYSTEMS NOMINAL</span>
          ) : healthScore >= 80 ? (
            <span className="text-[#00698C]/80">MINOR SYSTEM FAULTS DETECTED</span>
          ) : healthScore >= 50 ? (
            <span className="text-[#00698C]">ACTIVE DIAGNOSTIC TROUBLES</span>
          ) : (
            <span className="text-[#00698C] animate-pulse font-bold underline decoration-[#00698C]/40">
              VEHICLE IN SAFE-MODE LOCK
            </span>
          )}
        </div>
      </DoubleBezelCard>

      {/* 2. Engine Telemetry Card */}
      <DoubleBezelCard className="flex flex-col justify-between min-h-[250px]">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2">
            <Thermometer className="w-4 h-4 text-[#00698C]" />
            <span className="font-sans text-xs font-semibold text-white">Engine</span>
          </div>
          <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${getStatusBadge(getSystemStatus("engine"))}`}>
            {getSystemStatus("engine")}
          </span>
        </div>
        <div className="space-y-1.5 my-3">
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">RPM:</span><span className="text-white font-bold">{sensors.engineRpm}</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Temp:</span><span className="text-white font-bold">{sensors.coolantTemp} °C</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Oil Press:</span><span className="text-white font-bold">{sensors.oilPressure} bar</span></div>
        </div>
        <div>
          <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-[#00698C] h-full" style={{ width: `${getSystemHealth("engine")}%` }} />
          </div>
          <span className="font-mono text-[9px] text-white/30 mt-1 block">Health: {getSystemHealth("engine")}%</span>
        </div>
      </DoubleBezelCard>

      {/* 3. Brakes Telemetry Card */}
      <DoubleBezelCard className="flex flex-col justify-between min-h-[250px]">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2">
            <Drop className="w-4 h-4 text-[#00698C]" />
            <span className="font-sans text-xs font-semibold text-white">Brakes</span>
          </div>
          <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${getStatusBadge(getSystemStatus("brake"))}`}>
            {getSystemStatus("brake")}
          </span>
        </div>
        <div className="space-y-1.5 my-3">
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Pressure:</span><span className="text-white font-bold">{sensors.brakePressure} bar</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Fluid Lvl:</span><span className="text-white font-bold">{sensors.brakeFluid} %</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Pad Wear:</span><span className="text-white font-bold">{sensors.brakePadWear} %</span></div>
        </div>
        <div>
          <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-[#00698C] h-full" style={{ width: `${getSystemHealth("brake")}%` }} />
          </div>
          <span className="font-mono text-[9px] text-white/30 mt-1 block">Health: {getSystemHealth("brake")}%</span>
        </div>
      </DoubleBezelCard>

      {/* 4. ABS Telemetry Card */}
      <DoubleBezelCard className="flex flex-col justify-between min-h-[250px]">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2">
            <Radioactive className="w-4 h-4 text-[#00698C]" />
            <span className="font-sans text-xs font-semibold text-white">ABS</span>
          </div>
          <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${getStatusBadge(getSystemStatus("abs"))}`}>
            {getSystemStatus("abs")}
          </span>
        </div>
        <div className="space-y-1.5 my-3">
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Wheel FL:</span><span className="text-white font-bold">{sensors.wheelSpeedFL} RPM</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Wheel FR:</span><span className="text-white font-bold">{sensors.wheelSpeedFR} RPM</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Pump State:</span><span className="text-white font-bold">{sensors.absActive ? "ACTIVE" : "STANDBY"}</span></div>
        </div>
        <div>
          <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-[#00698C] h-full" style={{ width: `${getSystemHealth("abs")}%` }} />
          </div>
          <span className="font-mono text-[9px] text-white/30 mt-1 block">Health: {getSystemHealth("abs")}%</span>
        </div>
      </DoubleBezelCard>

      {/* 5. Airbag Telemetry Card */}
      <DoubleBezelCard className="flex flex-col justify-between min-h-[250px]">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#00698C]" />
            <span className="font-sans text-xs font-semibold text-white">Airbag (SRS)</span>
          </div>
          <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${getStatusBadge(getSystemStatus("airbag"))}`}>
            {getSystemStatus("airbag")}
          </span>
        </div>
        <div className="space-y-1.5 my-3">
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Airbags:</span><span className="text-white font-bold">{sensors.airbagsConnected} / 8</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Squib Res:</span><span className="text-white font-bold">{sensors.squibResistance} Ω</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Buckled:</span><span className="text-white font-bold">{sensors.seatbeltsBuckled} / 5</span></div>
        </div>
        <div>
          <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-[#00698C] h-full" style={{ width: `${getSystemHealth("airbag")}%` }} />
          </div>
          <span className="font-mono text-[9px] text-white/30 mt-1 block">Health: {getSystemHealth("airbag")}%</span>
        </div>
      </DoubleBezelCard>

      {/* 6. Fuel Telemetry Card */}
      <DoubleBezelCard className="flex flex-col justify-between min-h-[250px]">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2">
            <Wind className="w-4 h-4 text-[#00698C]" />
            <span className="font-sans text-xs font-semibold text-white">Fuel System</span>
          </div>
          <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${getStatusBadge(getSystemStatus("fuel"))}`}>
            {getSystemStatus("fuel")}
          </span>
        </div>
        <div className="space-y-1.5 my-3">
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Fuel Level:</span><span className="text-white font-bold">{sensors.fuelLevel} %</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Rail Press:</span><span className="text-white font-bold">{sensors.fuelRailPressure} MPa</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Pump Amp:</span><span className="text-white font-bold">{sensors.fuelPumpCurrent} A</span></div>
        </div>
        <div>
          <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-[#00698C] h-full" style={{ width: `${getSystemHealth("fuel")}%` }} />
          </div>
          <span className="font-mono text-[9px] text-white/30 mt-1 block">Health: {getSystemHealth("fuel")}%</span>
        </div>
      </DoubleBezelCard>

      {/* 7. Battery Telemetry Card */}
      <DoubleBezelCard className="flex flex-col justify-between min-h-[250px]">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2">
            <Lightning className="w-4 h-4 text-[#00698C]" />
            <span className="font-sans text-xs font-semibold text-white">Battery BMS</span>
          </div>
          <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${getStatusBadge(getSystemStatus("battery"))}`}>
            {getSystemStatus("battery")}
          </span>
        </div>
        <div className="space-y-1.5 my-3">
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">SoC Pack:</span><span className="text-white font-bold">{sensors.batterySoc} %</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Voltage:</span><span className="text-white font-bold">{sensors.batteryVoltage} V</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Temp:</span><span className="text-white font-bold">{sensors.batteryTemp} °C</span></div>
        </div>
        <div>
          <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-[#00698C] h-full" style={{ width: `${getSystemHealth("battery")}%` }} />
          </div>
          <span className="font-mono text-[9px] text-white/30 mt-1 block">Health: {getSystemHealth("battery")}%</span>
        </div>
      </DoubleBezelCard>

      {/* 8. Cooling & Drivetrain Telemetry Card */}
      <DoubleBezelCard className="flex flex-col justify-between min-h-[250px]">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2">
            <Gear className="w-4 h-4 text-[#00698C]" />
            <span className="font-sans text-xs font-semibold text-white">Drivetrain</span>
          </div>
          <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#292823] border border-white/10 text-white/80">
            NOMINAL
          </span>
        </div>
        <div className="space-y-1.5 my-3">
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Gear State:</span><span className="text-white font-bold">{ignitionState === "ENGINE_RUNNING" ? "PARK (P)" : "OFF (N/A)"}</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Clutch Slip:</span><span className="text-white font-bold">0.02 %</span></div>
          <div className="flex justify-between text-xs font-mono"><span className="text-white/40">Tire TPMS:</span><span className="text-white font-bold">32.4 PSI</span></div>
        </div>
        <div>
          <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-[#00698C] h-full" style={{ width: "100%" }} />
          </div>
          <span className="font-mono text-[9px] text-white/30 mt-1 block">Health: 100%</span>
        </div>
      </DoubleBezelCard>

      {/* Recharts Analytics Plot */}
      <div className="col-span-1 md:col-span-2 lg:col-span-3 xl:col-span-4 w-full">
        <DoubleBezelCard className="w-full h-[280px]">
          <h3 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40 uppercase mb-4">
            REAL-TIME ECU BUS METRICS TELEMETRY
          </h3>
          <div className="w-full h-[200px]">
            {chartHistory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartHistory}>
                  <defs>
                    <linearGradient id="colorRpm" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00698C" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#00698C" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" stroke="#d7d7d7" strokeOpacity={0.3} style={{ fontSize: 9, fontFamily: 'monospace' }} />
                  <YAxis stroke="#d7d7d7" strokeOpacity={0.3} style={{ fontSize: 9, fontFamily: 'monospace' }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "#292823", border: "1px solid rgba(215,215,215,0.1)", borderRadius: "8px", fontSize: 11 }}
                    labelStyle={{ color: "#d7d7d7", fontFamily: 'monospace' }}
                  />
                  <Area type="monotone" dataKey="rpm" stroke="#00698C" fillOpacity={1} fill="url(#colorRpm)" name="Engine RPM" />
                  <Area type="monotone" dataKey="soc" stroke="#004e69" fillOpacity={0.1} fill="none" name="Battery SoC (%)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[#d7d7d7]/20 border border-dashed border-white/5 rounded-2xl">
                <Gauge className="w-8 h-8 animate-pulse text-[#00698C]" />
                <span className="font-mono text-[10px] mt-2 tracking-widest uppercase">WAITING FOR ENGINE START...</span>
              </div>
            )}
          </div>
        </DoubleBezelCard>
      </div>
    </div>
  );
}
