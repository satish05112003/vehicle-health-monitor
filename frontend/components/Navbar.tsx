"use client";

import React, { useEffect, useState } from "react";
import { useVehicleStore } from "../store/useVehicleStore";
import { Cpu, Pulse, Shield, ShieldCheck, Timer } from "@phosphor-icons/react";

interface NavbarProps {
  activeTab: "cockpit" | "canbus" | "uds";
  setActiveTab: (tab: "cockpit" | "canbus" | "uds") => void;
}

export function Navbar({ activeTab, setActiveTab }: NavbarProps) {
  const { ignitionState, drivingVerdict, uds, healthScore } = useVehicleStore();
  const [time, setTime] = useState("");

  useEffect(() => {
    setTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    const interval = setInterval(() => {
      setTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const getVerdictLabel = () => {
    switch (drivingVerdict) {
      case "SAFE TO DRIVE": return "READY TO DRIVE";
      case "DO NOT DRIVE": return "VEHICLE BLOCKED";
      case "PENDING": return "INSPECTING...";
      default: return "SYSTEM STANDBY";
    }
  };

  const getVerdictStyle = () => {
    switch (drivingVerdict) {
      case "SAFE TO DRIVE": return "text-[#00698C]";
      case "DO NOT DRIVE": return "text-[#00698C] animate-pulse font-bold";
      case "PENDING": return "text-white/60";
      default: return "text-white/35";
    }
  };

  return (
    <header className="w-full h-14 border-b border-white/5 bg-[#292823] px-6 flex items-center justify-between z-40 select-none">
      
      {/* Brand Title */}
      <div className="flex flex-col text-left">
        <div className="flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-[#00698C]" weight="light" />
          <span className="font-mono text-[10px] tracking-[0.2em] text-white font-bold">
            VEHICLE HEALTH MONITOR
          </span>
        </div>
        <span className="text-[7.5px] text-white/30 font-mono tracking-wide mt-0.5 uppercase">
          Automotive ECU Digital Twin &bull; Multi-ECU Vehicle Monitoring System
        </span>
      </div>

      {/* Center Nav tabs: Cockpit | CAN Monitor | UDS Terminal */}
      <nav className="flex items-center gap-4 font-mono text-[10.5px]">
        {(["cockpit", "canbus", "uds"] as const).map((tab) => {
          const active = activeTab === tab;
          const label = tab === "cockpit" ? "COCKPIT" : tab === "canbus" ? "CAN MONITOR" : "UDS TERMINAL";
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1 rounded transition-all duration-300 font-bold ${
                active 
                  ? "text-white bg-white/5 border border-white/10" 
                  : "text-white/45 hover:text-white/80 border border-transparent"
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      {/* Right Parameters summary */}
      <div className="flex items-center gap-6 font-mono text-[10px] text-white/45">
        {/* CAN Bus Status */}
        <div className="hidden md:flex items-center gap-1.5">
          <Pulse className={`w-3.5 h-3.5 ${ignitionState !== "OFF" ? "text-[#00698C] animate-pulse" : "text-white/20"}`} />
          <span>CAN: <span className={ignitionState !== "OFF" ? "text-white font-semibold" : "text-white/20"}>{ignitionState !== "OFF" ? "ACTIVE" : "STANDBY"}</span></span>
        </div>

        {/* Security State */}
        <div className="hidden lg:flex items-center gap-1.5 border-l border-white/10 pl-5">
          {uds.securityLocked ? (
            <Shield className="w-3.5 h-3.5 text-white/25" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-[#00698C] animate-pulse" />
          )}
          <span>SEC: <span className={uds.securityLocked ? "text-white/50" : "text-white font-semibold"}>{uds.securityLocked ? "SECURE" : "UNLOCKED"}</span></span>
        </div>

        {/* Safety verdict */}
        <div className="hidden sm:flex items-center gap-1.5 border-l border-white/10 pl-5">
          <span>STATUS: <span className={`font-semibold ${getVerdictStyle()}`}>{getVerdictLabel()}</span></span>
        </div>

        {/* Time */}
        <div className="flex items-center gap-1.5 border-l border-white/10 pl-5 text-white/60">
          <Timer className="w-3.5 h-3.5 text-[#00698C]/65" />
          <span>{time}</span>
        </div>
      </div>
    </header>
  );
}
