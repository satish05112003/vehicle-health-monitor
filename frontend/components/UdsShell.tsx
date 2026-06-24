"use client";

import React, { useState, useRef, useEffect } from "react";
import { useVehicleStore } from "../store/useVehicleStore";
import { DoubleBezelCard } from "./DoubleBezelCard";
import { Terminal, Shield, Play, ArrowsCounterClockwise } from "@phosphor-icons/react";

export function UdsShell() {
  const { uds, sendUdsRequest, resetUds } = useVehicleStore();
  const [terminalInput, setTerminalInput] = useState("");
  const consoleEndRef = useRef<HTMLDivElement>(null);

  // Automatically scroll console to bottom on logs update
  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [uds.logs]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalInput.trim()) return;
    sendUdsRequest(terminalInput);
    setTerminalInput("");
  };

  const handleMacroClick = (payload: string) => {
    sendUdsRequest(payload);
  };

  // Live seed-key calculator helper
  const calculateKey = () => {
    if (uds.seed === null) return "No seed active";
    const expected = (uds.seed ^ 0xA5A5A5A5) >>> 0;
    return expected.toString(16).toUpperCase().padStart(8, "0");
  };

  const autofillKeyCommand = () => {
    if (uds.seed === null) return;
    const keyHex = calculateKey();
    setTerminalInput(`27 02 ${keyHex.match(/.{1,2}/g)?.join(" ")}`);
  };

  return (
    <DoubleBezelCard className="w-full flex flex-col justify-between min-h-[420px]">
      <div>
        {/* Terminal Header */}
        <div className="flex justify-between items-center border-b border-white/5 pb-4 mb-4">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[#00698C]" />
            <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40">
              ISO-14229 UDS DIAGNOSTICS CONSOLE
            </h2>
          </div>
          <button
            onClick={resetUds}
            className="p-1.5 rounded border border-white/10 bg-transparent text-white/55 hover:bg-white/5 font-mono text-[9px] flex items-center gap-1 transition-colors"
          >
            <ArrowsCounterClockwise className="w-3.5 h-3.5" />
            RESET CONSOLE
          </button>
        </div>

        {/* UDS Session Status Widget */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-3.5 bg-white/5 rounded-xl border border-white/5 mb-4 font-mono text-[10px]">
          <div>
            <span className="text-white/30 block uppercase">UDS Session Mode</span>
            <span className="text-[#00698C] font-bold mt-0.5 block">{uds.session.toUpperCase()}</span>
          </div>
          <div>
            <span className="text-white/30 block uppercase">Security Locker</span>
            <span className={`font-bold mt-0.5 block ${uds.securityLocked ? "text-white/60" : "text-[#00698C] animate-pulse"}`}>
              {uds.securityLocked ? "LOCKED (LEVEL 01)" : "UNLOCKED (LEVEL 01)"}
            </span>
          </div>
          <div>
            <span className="text-white/30 block uppercase">Active Seed (HEX)</span>
            <span className="text-white font-semibold mt-0.5 block">
              {uds.seed !== null ? uds.seed.toString(16).toUpperCase() : "NULL"}
            </span>
          </div>
          <div>
            <span className="text-white/30 block uppercase">Expected Key (XOR)</span>
            <span className="text-[#00698C] font-semibold mt-0.5 block">
              {uds.seed !== null ? calculateKey() : "N/A"}
            </span>
          </div>
        </div>

        {/* Console logs output */}
        <div className="w-full h-48 bg-black/60 border border-white/5 rounded-xl p-4 font-mono text-xs overflow-y-auto mb-4 scrollbar-thin text-white/95">
          <div className="space-y-1.5">
            {uds.logs.map((log, index) => {
              let color = "text-[#d7d7d7]/60";
              if (log.includes("TX:")) color = "text-white/40";
              if (log.includes("RX:") && log.includes("7F")) color = "text-[#00698C] font-semibold underline decoration-[#00698C]/30"; // Negative response (Cerulean alert)
              if (log.includes("RX:") && !log.includes("7F")) color = "text-[#00698C] font-bold"; // Positive response (Cerulean success)
              if (log.includes("SYSTEM:")) color = "text-white font-medium";

              return (
                <div key={index} className={color}>
                  {log}
                </div>
              );
            })}
            <div ref={consoleEndRef} />
          </div>
        </div>

        {/* Input prompt */}
        <form onSubmit={handleSubmit} className="flex gap-2 mb-4">
          <div className="flex-1 relative">
            <span className="absolute left-3.5 top-2.5 font-mono text-xs text-white/30">#</span>
            <input
              type="text"
              value={terminalInput}
              onChange={(e) => setTerminalInput(e.target.value)}
              placeholder="ENTER HEX REQUEST BYTES (e.g. 10 03)..."
              className="w-full bg-black/40 border border-white/10 rounded-xl px-7 py-2.5 font-mono text-xs text-[#d7d7d7] placeholder-white/20 focus:outline-none focus:border-[#00698C]"
            />
          </div>
          <button
            type="submit"
            className="px-5 rounded-xl bg-[#00698C] hover:bg-[#00698C]/80 text-white font-mono text-xs font-semibold tracking-wider transition-all duration-300"
          >
            SEND
          </button>
        </form>
      </div>

      {/* Predefined Diagnostic Macro commands */}
      <div className="border-t border-white/5 pt-4">
        <span className="font-mono text-[10px] text-white/30 block mb-2.5 uppercase tracking-widest">
          OBD-II Service Macro Injectors
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleMacroClick("10 03")}
            className="px-2.5 py-1 text-[10px] font-mono bg-[#292823] border border-white/10 rounded text-white/70 hover:border-white/20 hover:text-white"
          >
            Extended Session (0x10 03)
          </button>
          <button
            onClick={() => handleMacroClick("27 01")}
            className="px-2.5 py-1 text-[10px] font-mono bg-[#292823] border border-white/10 rounded text-white/70 hover:border-white/20 hover:text-white"
          >
            Request Seed (0x27 01)
          </button>
          
          {uds.seed !== null && (
            <button
              type="button"
              onClick={autofillKeyCommand}
              className="px-2.5 py-1 text-[10px] font-mono bg-[#00698C]/20 border border-[#00698C]/60 rounded text-white animate-pulse flex items-center gap-1"
            >
              <Shield className="w-3.5 h-3.5" />
              Calc & Auto-Unlock
            </button>
          )}

          <button
            onClick={() => handleMacroClick("22 F1 90")}
            className="px-2.5 py-1 text-[10px] font-mono bg-[#292823] border border-white/10 rounded text-white/70 hover:border-white/20 hover:text-white"
          >
            Read VIN (0x22 F1 90)
          </button>
          <button
            onClick={() => handleMacroClick("19 02")}
            className="px-2.5 py-1 text-[10px] font-mono bg-[#292823] border border-white/10 rounded text-white/70 hover:border-white/20 hover:text-white"
          >
            Read DTC Mask (0x19 02)
          </button>
          <button
            onClick={() => handleMacroClick("14 FF FF FF")}
            className="px-2.5 py-1 text-[10px] font-mono bg-[#292823] border border-white/10 rounded text-white/70 hover:border-white/20 hover:text-white"
          >
            Clear DTC (0x14 FF FF FF)
          </button>
          <button
            onClick={() => handleMacroClick("11 01")}
            className="px-2.5 py-1 text-[10px] font-mono bg-[#292823] border border-white/10 rounded text-white/70 hover:border-white/20 hover:text-white"
          >
            ECU Hard Reset (0x11 01)
          </button>
        </div>
      </div>
    </DoubleBezelCard>
  );
}
