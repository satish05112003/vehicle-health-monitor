"use client";

import React from "react";
import { useVehicleStore, EcuStatus } from "../store/useVehicleStore";
import { DoubleBezelCard } from "./DoubleBezelCard";
import { Cpu } from "@phosphor-icons/react";
import { motion } from "framer-motion";

interface NodePosition {
  x: number;
  y: number;
  label: string;
  id: string;
  code: string;
}

const nodes: Record<string, NodePosition> = {
  dashboard: { x: 200, y: 100, label: "Dashboard Gateway", id: "0x70", code: "dashboard" },
  brake: { x: 80, y: 50, label: "Brake ECU", id: "0x10", code: "brake" },
  abs: { x: 80, y: 150, label: "ABS ECU", id: "0x20", code: "abs" },
  airbag: { x: 320, y: 50, label: "Airbag ECU", id: "0x30", code: "airbag" },
  engine: { x: 320, y: 150, label: "Engine ECU", id: "0x40", code: "engine" },
  fuel: { x: 200, y: 35, label: "Fuel ECU", id: "0x50", code: "fuel" },
  battery: { x: 200, y: 165, label: "Battery ECU (BMS)", id: "0x60", code: "battery" },
};

export function NetworkTopology() {
  const { ecus, activeFaults } = useVehicleStore();

  // Helper to retrieve live status of any ECU node (including overrides)
  const getNodeStatus = (code: string): EcuStatus => {
    if (code === "dashboard") return "OK";
    if (code === "engine" && activeFaults.can_timeout_engine) return "OFFLINE";
    if (code === "abs" && activeFaults.ecu_offline) return "OFFLINE";

    // Standard ECU check
    const ecu = ecus[code];
    if (!ecu) return "OK";
    return ecu.status;
  };

  // Helper for colors
  const getStatusColor = (status: EcuStatus) => {
    switch (status) {
      case "CRITICAL":
        return {
          fill: "rgba(0, 105, 140, 0.1)",
          stroke: "#00698C",
          glow: "rgba(0, 105, 140, 0.6)",
          pulseClass: "animate-pulse"
        };
      case "WARNING":
        return {
          fill: "rgba(0, 105, 140, 0.05)",
          stroke: "#005977",
          glow: "rgba(0, 105, 140, 0.3)",
          pulseClass: "animate-pulse"
        };
      case "OFFLINE":
        return {
          fill: "transparent",
          stroke: "#292823",
          glow: "transparent",
          pulseClass: "opacity-40"
        };
      default: // OK - stable glow
        return {
          fill: "rgba(0, 105, 140, 0.05)",
          stroke: "#00698C",
          glow: "rgba(0, 105, 140, 0.2)",
          pulseClass: ""
        };
    }
  };

  return (
    <DoubleBezelCard className="w-full min-h-[360px] flex flex-col justify-between">
      <div className="flex justify-between items-center w-full">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#00698C]" />
          <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40">
            ECU NETWORK TOPOLOGY (CAN BUS)
          </h2>
        </div>
        <div className="flex items-center gap-4 font-mono text-[9px] text-white/30">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00698C]" /> NOMINAL
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#005977]" /> FAULTING
          </span>
          <span className="flex items-center gap-1 font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#292823] border border-white/10" /> OFFLINE
          </span>
        </div>
      </div>

      {/* SVG Network Canvas */}
      <div className="w-full h-64 my-4 relative flex items-center justify-center">
        <svg viewBox="0 0 400 200" className="w-full h-full select-none">
          {/* Background network grid lines */}
          <line x1="200" y1="10" x2="200" y2="190" stroke="rgba(215, 215, 215, 0.02)" />
          <line x1="10" y1="100" x2="390" y2="100" stroke="rgba(215, 215, 215, 0.02)" />

          {/* Links (lines from outer nodes to center dashboard node) */}
          {Object.keys(nodes).map((key) => {
            if (key === "dashboard") return null;
            const node = nodes[key];
            const status = getNodeStatus(node.code);
            const isOffline = status === "OFFLINE";

            return (
              <g key={`link-${key}`}>
                {/* Connecting wire */}
                <line
                  x1={nodes.dashboard.x}
                  y1={nodes.dashboard.y}
                  x2={node.x}
                  y2={node.y}
                  stroke={isOffline ? "rgba(215,215,215,0.05)" : "#00698C"}
                  strokeWidth={isOffline ? 1 : 1.5}
                  strokeDasharray={isOffline ? "3 3" : "none"}
                  strokeOpacity={isOffline ? 0.3 : 0.4}
                />

                {/* Animated pulsing particle showing CAN packet flow */}
                {!isOffline && (
                  <motion.circle
                    r="2.5"
                    fill="#00698C"
                    animate={{
                      cx: [nodes.dashboard.x, node.x],
                      cy: [nodes.dashboard.y, node.y],
                    }}
                    transition={{
                      duration: 2.5 + Math.random() * 1.5,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                  />
                )}
              </g>
            );
          })}

          {/* Render Nodes */}
          {Object.keys(nodes).map((key) => {
            const node = nodes[key];
            const status = getNodeStatus(node.code);
            const style = getStatusColor(status);

            return (
              <g key={key} className={style.pulseClass}>
                {/* Glowing Aura Ring */}
                {status !== "OFFLINE" && (
                  <motion.circle
                    cx={node.x}
                    cy={node.y}
                    r="18"
                    fill="none"
                    stroke={style.stroke}
                    strokeWidth="1.5"
                    strokeOpacity="0.4"
                    animate={{ r: [16, 24, 16], strokeOpacity: [0.4, 0.1, 0.4] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}

                {/* Outer Ring */}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="15"
                  fill={style.fill}
                  stroke={style.stroke}
                  strokeWidth="1.5"
                  className="transition-all duration-500"
                />

                {/* Inner Core Circle */}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="10"
                  fill={status === "OFFLINE" ? "#292823" : "#00698C"}
                  fillOpacity={status === "OFFLINE" ? 0.2 : 0.8}
                  className="transition-all duration-500"
                />

                {/* Info Text label */}
                <text
                  x={node.x}
                  y={node.y - 20}
                  textAnchor="middle"
                  fill={status === "OFFLINE" ? "rgba(215, 215, 215, 0.2)" : "#d7d7d7"}
                  fontSize="8"
                  className="font-mono select-none"
                >
                  {node.label}
                </text>

                {/* Hex ID label */}
                <text
                  x={node.x}
                  y={node.y + 26}
                  textAnchor="middle"
                  fill={status === "OFFLINE" ? "rgba(0, 105, 140, 0.2)" : "#00698C"}
                  fontSize="7"
                  className="font-mono select-none font-bold"
                >
                  {node.id}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="border-t border-white/5 pt-4">
        <div className="flex justify-between items-center font-mono text-[9px] text-white/30">
          <span>ECU COUNT: 7 ONLINE</span>
          <span>PROTOCOL: ISO-11898 CAN-FD</span>
        </div>
      </div>
    </DoubleBezelCard>
  );
}
