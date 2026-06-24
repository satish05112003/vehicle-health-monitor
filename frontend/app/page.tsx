"use client";

import React, { useState, useEffect } from "react";
import { Navbar } from "../components/Navbar";
import { StartupExperience } from "../components/StartupExperience";
import { CockpitView } from "../components/CockpitView";
import { CanMonitorView } from "../components/CanMonitorView";
import { UdsDiagnosticsView } from "../components/UdsDiagnosticsView";
import { useVehicleStore } from "../store/useVehicleStore";
import { motion, AnimatePresence } from "framer-motion";
import { Cpu } from "@phosphor-icons/react";
import confetti from "canvas-confetti";

type TabId = "cockpit" | "canbus" | "uds";

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<TabId>("cockpit");
  const [booting, setBooting] = useState(true);
  const [bootProgress, setBootProgress] = useState(0);
  const [bootStage, setBootStage] = useState("LOADING KERNEL...");
  
  const { drivingVerdict } = useVehicleStore();

  // Trigger celebration when safety checklist passes
  useEffect(() => {
    if (drivingVerdict === "SAFE TO DRIVE") {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.8 },
        colors: ["#00698C", "#d7d7d7", "#ffffff"],
      });
    }
  }, [drivingVerdict]);

  // Cinematic Boot Loader Sequence
  useEffect(() => {
    const timer = setInterval(() => {
      setBootProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(() => setBooting(false), 250);
          return 100;
        }
        
        // Dynamic loading text stages
        const nextVal = prev + Math.random() * 10 + 6;
        if (nextVal > 85) setBootStage("MOUNTING SOCKETCAN INTERFACES (vcan0)...");
        else if (nextVal > 60) setBootStage("DIAGNOSTIC TESTER SECURITY SYNCHRONIZATION...");
        else if (nextVal > 35) setBootStage("BROADCASTING ECU HEARTBEATS...");
        else if (nextVal > 15) setBootStage("ESTABLISHING ISO-11898 HIGH-SPEED NETWORK...");
        
        return Math.min(nextVal, 100);
      });
    }, 70);

    return () => clearInterval(timer);
  }, []);

  // Connect to WebSocket diagnostics gateway
  useEffect(() => {
    let ws: WebSocket;
    let reconnectTimer: NodeJS.Timeout;

    const connect = () => {
      ws = new WebSocket("ws://localhost:4000");

      ws.onopen = () => {
        console.log("[WS] Connected to SVHM Diagnostics Gateway");
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === "CAN_BUS_HEARTBEAT" && data.frame) {
            useVehicleStore.getState().addCanFrame(data.frame);
          } else if (data.type === "FAULT_UPDATE" && data.activeFaults) {
            const store = useVehicleStore.getState();
            Object.keys(data.activeFaults).forEach((faultId) => {
              if (data.activeFaults[faultId] && !store.activeFaults[faultId]) {
                store.injectFault(faultId);
              } else if (!data.activeFaults[faultId] && store.activeFaults[faultId]) {
                store.clearFault(faultId);
              }
            });
          }
        } catch (e) {
          console.error("[WS] Message parsing failed", e);
        }
      };

      ws.onclose = () => {
        reconnectTimer = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      if (ws) ws.close();
      clearTimeout(reconnectTimer);
    };
  }, []);

  if (booting) {
    return (
      <main className="min-h-[100dvh] bg-[#292823] flex flex-col items-center justify-center p-6 relative overflow-hidden select-none">
        {/* Scanning lines */}
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_45%,rgba(0,105,140,0.02)_50%,transparent_55%)] bg-[size:100%_15px] pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md flex flex-col items-center text-center space-y-6"
        >
          <div className="flex items-center gap-2 mb-2">
            <Cpu className="w-8 h-8 text-[#00698C] animate-pulse" weight="light" />
            <h1 className="font-mono text-xs font-bold tracking-[0.25em] text-white">
              ECU DIGITAL TWIN BOOTING
            </h1>
          </div>

          <div className="w-full bg-white/5 border border-white/10 rounded-full h-2 overflow-hidden p-0.5">
            <div 
              className="bg-[#00698C] h-full rounded-full transition-all duration-100 shadow-[0_0_15px_rgba(0,105,140,0.6)]" 
              style={{ width: `${bootProgress}%` }}
            />
          </div>

          <div className="flex flex-col gap-1 font-mono text-[10px] text-white/50">
            <span className="text-[#00698C] font-semibold animate-pulse">{bootStage}</span>
            <span>SYSTEM RATE: 500 KB/S</span>
          </div>
        </motion.div>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh] bg-[#292823] text-[#d7d7d7] flex flex-col font-sans relative overflow-hidden">
      
      {/* Cinematic startup inspection/startup screen */}
      <StartupExperience />

      {/* OS Navigation Top Status Bar */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Sliding View Switcher */}
      <div className="flex-1 w-full flex flex-col relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 flex flex-col w-full h-full"
          >
            {activeTab === "cockpit" && <CockpitView />}
            {activeTab === "canbus" && <CanMonitorView />}
            {activeTab === "uds" && <UdsDiagnosticsView />}
          </motion.div>
        </AnimatePresence>
      </div>

    </main>
  );
}
