"use client";

import React, { useEffect, useState } from "react";
import { useVehicleStore } from "../store/useVehicleStore";
import { motion, AnimatePresence } from "framer-motion";
import { Cpu, Power, Shield, CheckCircle, Timer, Radio } from "@phosphor-icons/react";

export function StartupExperience() {
  const {
    ignitionState,
    safetyCheckProgress,
    safetyChecklist,
    drivingVerdict,
    startPreDrive,
    startEngine,
    removeKey,
  } = useVehicleStore();

  const [bootStep, setBootStep] = useState(0); // 0: inserted, 1: wake, 2: dash, 3: ecus, 4: can, 5: diag, 6: safety, 7: ready
  const [bootingTexts, setBootingTexts] = useState<string[]>([]);
  const [activeCheckIdx, setActiveCheckIdx] = useState(-1);

  // Orchestrate the startup boot stages before running diagnostics
  useEffect(() => {
    if (ignitionState === "INSPECTING") {
      setBootStep(1);
      setBootingTexts(["Initializing Core Kernel..."]);
      
      const timer1 = setTimeout(() => {
        setBootStep(2);
        setBootingTexts(prev => [...prev, "✓ Dashboard UI systems mounted."]);
      }, 700);

      const timer2 = setTimeout(() => {
        setBootStep(3);
        setBootingTexts(prev => [...prev, "✓ 6 Virtual ECUs booted successfully."]);
      }, 1400);

      const timer3 = setTimeout(() => {
        setBootStep(4);
        setBootingTexts(prev => [...prev, "✓ CAN-FD Communication bus network online."]);
      }, 2100);

      const timer4 = setTimeout(() => {
        setBootStep(5); // Enter diagnostic checklist scan phase
      }, 2800);

      return () => {
        clearTimeout(timer1);
        clearTimeout(timer2);
        clearTimeout(timer3);
        clearTimeout(timer4);
      };
    } else {
      setBootStep(0);
      setBootingTexts([]);
    }
  }, [ignitionState]);

  // Derive active checklist index during the diagnostics stage (bootStep === 5)
  useEffect(() => {
    if (bootStep === 5) {
      const idx = Math.min(
        Math.floor((safetyCheckProgress / 100) * safetyChecklist.length),
        safetyChecklist.length - 1
      );
      setActiveCheckIdx(idx);
      
      // If progress reaches 100, transition to safety validation complete
      if (safetyCheckProgress >= 100) {
        setTimeout(() => {
          setBootStep(6);
        }, 500);
      }
    }
  }, [safetyCheckProgress, safetyChecklist.length, bootStep]);

  if (ignitionState === "OFF") return null;

  return (
    <AnimatePresence>
      {(ignitionState === "KEY_INSERTED" || ignitionState === "INSPECTING") && (
        <motion.div
          key="startup-experience-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="fixed inset-0 bg-[#292823] z-50 flex flex-col items-center justify-center p-8 select-none"
        >
          {/* Subtle scanning lines */}
          <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_45%,rgba(0,105,140,0.015)_50%,transparent_55%)] bg-[size:100%_16px] pointer-events-none" />

          <div className="w-full max-w-xl flex flex-col items-center text-center space-y-12">
            {/* Top Product Logo and Branding */}
            <div className="flex items-center gap-3">
              <Cpu className="w-6 h-6 text-[#00698C]" weight="light" />
              <span className="font-mono text-[9px] tracking-[0.25em] text-white/35 font-bold">
                VEHICLE HEALTH MONITOR INITIALIZATION
              </span>
            </div>

            {/* Stage 0: Key inserted, ready to run diagnostics */}
            {ignitionState === "KEY_INSERTED" && drivingVerdict === "PENDING" && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6 flex flex-col items-center"
              >
                <h1 className="text-3xl font-sans font-bold text-white tracking-wide leading-none uppercase">
                  System Waking Up
                </h1>
                <p className="text-xs text-[#d7d7d7]/40 max-w-md font-mono leading-relaxed">
                  Ignition key inserted. Diagnostics handshake check protocol ISO-14229. Ready for safety checklist verification.
                </p>
                <motion.button
                  onClick={startPreDrive}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  className="px-8 py-3 rounded-full border border-[#00698C] bg-[#00698C]/10 text-white font-mono text-xs tracking-[0.2em] font-semibold hover:bg-[#00698C]/20 shadow-[0_0_20px_rgba(0,105,140,0.3)] transition-all duration-300 mt-4"
                >
                  RUN PRE-DRIVE DIAGNOSTICS
                </motion.button>
              </motion.div>
            )}

            {/* Stages 1-4: OS Boot Sequence Log */}
            {ignitionState === "INSPECTING" && bootStep < 5 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="w-full text-left font-mono text-xs border border-white/5 bg-[#292823]/40 backdrop-blur-xl p-8 rounded-3xl space-y-4 max-w-md"
              >
                <h2 className="text-[10px] tracking-widest text-[#00698C] uppercase font-bold text-center mb-2">
                  BOOT SEQUENCER
                </h2>
                {bootingTexts.map((text, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={text.startsWith("✓") ? "text-[#00698C]" : "text-white/80"}
                  >
                    {text}
                  </motion.div>
                ))}
                <div className="flex items-center gap-2 text-[10px] text-white/20 pt-4 border-t border-white/5 animate-pulse">
                  <Radio className="w-4 h-4 animate-spin text-[#00698C]" />
                  <span>NEGOTIATING HEARTBEATS...</span>
                </div>
              </motion.div>
            )}

            {/* Stage 5: Diagnostics ECU Checklist Scan */}
            {ignitionState === "INSPECTING" && bootStep === 5 && (
              <div className="w-full space-y-6 text-left border border-white/5 bg-[#292823]/40 backdrop-blur-xl p-8 rounded-3xl">
                <h2 className="font-mono text-[10px] tracking-[0.25em] text-[#d7d7d7]/40 uppercase mb-4 text-center">
                  ECU DIAGNOSTICS CYCLIC CHECK
                </h2>
                
                <div className="space-y-4">
                  {safetyChecklist.map((check, idx) => {
                    const isPassed = check.passed;
                    const isChecked = check.checked;
                    const isCurrent = idx === activeCheckIdx;

                    let color = "text-white/20";
                    let prefix = "•";

                    if (isChecked) {
                      color = isPassed ? "text-[#00698C]" : "text-[#00698C] font-semibold underline decoration-[#00698C]/20";
                      prefix = isPassed ? "✓" : "❌";
                    } else if (isCurrent) {
                      color = "text-white animate-pulse";
                      prefix = "▶";
                    }

                    if (!check.id) {
                      console.warn("Missing ID", check);
                    }

                    return (
                      <motion.div
                        key={check.id || `${check.name}-${idx}`}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={`flex items-center justify-between font-mono text-xs ${color}`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="text-[10px]">{prefix}</span>
                          <span>{check.name}</span>
                        </span>
                        <span>{!isChecked ? (isCurrent ? "SCANNING..." : "PENDING") : isPassed ? "PASSED" : "FAILED"}</span>
                      </motion.div>
                    );
                  })}
                </div>

                <div className="w-full bg-white/5 rounded-full h-1 mt-6 overflow-hidden">
                  <div className="bg-[#00698C] h-full transition-all duration-200" style={{ width: `${safetyCheckProgress}%` }} />
                </div>
              </div>
            )}

            {/* Stage 6-7: Safety validation and Start Engine Control */}
            {drivingVerdict !== "OFF" && drivingVerdict !== "PENDING" && ignitionState !== "INSPECTING" && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-6 flex flex-col items-center"
              >
                {drivingVerdict === "SAFE TO DRIVE" ? (
                  <>
                    <CheckCircle className="w-16 h-16 text-[#00698C]" weight="light" />
                    <h1 className="text-3xl font-sans font-bold text-white tracking-wide leading-none">
                      READY TO DRIVE
                    </h1>
                    <p className="text-xs text-[#d7d7d7]/50 max-w-sm font-mono leading-relaxed">
                      All systems passed safety validation. Pre-drive telemetry check nominal.
                    </p>
                    <motion.button
                      onClick={startEngine}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="w-24 h-24 rounded-full border-2 border-[#00698C] bg-[#00698C]/10 text-white flex flex-col items-center justify-center shadow-[0_0_30px_rgba(0,105,140,0.5)] transition-all duration-500 mt-6 cursor-pointer"
                    >
                      <Power className="w-10 h-10 text-[#00698C] animate-pulse" />
                      <span className="text-[9px] font-sans font-bold tracking-[0.2em] mt-1.5 leading-none block">
                        START
                      </span>
                    </motion.button>
                  </>
                ) : (
                  <>
                    <Shield className="w-16 h-16 text-[#00698C]" weight="light" />
                    <h1 className="text-3xl font-sans font-bold text-white tracking-wide leading-none uppercase">
                      UNSAFE TO DRIVE
                    </h1>
                    <p className="text-xs text-[#d7d7d7]/50 max-w-sm font-mono leading-relaxed">
                      Pre-drive safety check failed. Diagnostics identified hardware overrides. Ignition locked out.
                    </p>
                    <div className="flex gap-4 mt-6">
                      <button
                        onClick={removeKey}
                        className="px-6 py-2.5 rounded-full border border-white/10 bg-[#292823] hover:bg-white/5 text-white/70 hover:text-white font-mono text-[10px] tracking-wider transition-all"
                      >
                        REMOVE KEY
                      </button>
                      <button
                        onClick={startPreDrive}
                        className="px-6 py-2.5 rounded-full border border-[#00698C] bg-[#00698C]/15 text-white font-mono text-[10px] tracking-wider hover:bg-[#00698C]/30 transition-all shadow-[0_0_15px_rgba(0,105,140,0.2)]"
                      >
                        RE-RUN DIAGNOSTICS
                      </button>
                    </div>
                  </>
                )}
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
