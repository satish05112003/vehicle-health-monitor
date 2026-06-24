"use client";

import React, { useEffect, useState, useRef } from "react";
import { useVehicleStore } from "../store/useVehicleStore";
import { DoubleBezelCard } from "./DoubleBezelCard";
import { Clock, Warning, Info, CheckCircle } from "@phosphor-icons/react";

interface TimelineEvent {
  id: string;
  time: string;
  event: string;
  severity: "Warning" | "Critical" | "Info";
}

export function FaultTimeline() {
  const { activeFaults, drivingVerdict, ignitionState } = useVehicleStore();
  const [events, setEvents] = useState<TimelineEvent[]>([
    {
      id: "init",
      time: new Date().toLocaleTimeString([], { hour12: false }),
      event: "System Diagnostic Node Online",
      severity: "Info",
    },
  ]);

  const prevFaults = useRef<Record<string, boolean>>({});
  const prevVerdict = useRef<string>("OFF");
  const prevIgnition = useRef<string>("OFF");

  useEffect(() => {
    const timeStr = new Date().toLocaleTimeString([], { hour12: false });
    const newEvents: TimelineEvent[] = [];

    // Check for newly injected or cleared faults
    const currentKeys = Object.keys(activeFaults);
    const prevKeys = Object.keys(prevFaults.current);

    // Added faults
    currentKeys.forEach((key) => {
      if (!prevFaults.current[key]) {
        const readable = key.replace(/_/g, " ").toUpperCase();
        newEvents.push({
          id: `${key}-injected-${Date.now()}`,
          time: timeStr,
          event: `${readable} Detected`,
          severity: "Critical",
        });
      }
    });

    // Cleared faults
    prevKeys.forEach((key) => {
      if (!activeFaults[key]) {
        const readable = key.replace(/_/g, " ").toUpperCase();
        newEvents.push({
          id: `${key}-cleared-${Date.now()}`,
          time: timeStr,
          event: `${readable} Resolved`,
          severity: "Info",
        });
      }
    });

    // Check for driving verdict changes
    if (drivingVerdict !== prevVerdict.current) {
      if (drivingVerdict === "DO NOT DRIVE") {
        newEvents.push({
          id: `verdict-blocked-${Date.now()}`,
          time: timeStr,
          event: "Vehicle Startup Blocked",
          severity: "Critical",
        });
      } else if (drivingVerdict === "SAFE TO DRIVE") {
        newEvents.push({
          id: `verdict-ready-${Date.now()}`,
          time: timeStr,
          event: "Safety Check Passed - Ready to Drive",
          severity: "Info",
        });
      }
      prevVerdict.current = drivingVerdict;
    }

    // Check for ignition state changes
    if (ignitionState !== prevIgnition.current) {
      if (ignitionState === "ENGINE_RUNNING") {
        newEvents.push({
          id: `ignition-running-${Date.now()}`,
          time: timeStr,
          event: "Engine Core Activated Successful",
          severity: "Info",
        });
      } else if (ignitionState === "OFF" && prevIgnition.current !== "OFF") {
        newEvents.push({
          id: `ignition-shutdown-${Date.now()}`,
          time: timeStr,
          event: "System Power Shutdown",
          severity: "Info",
        });
      }
      prevIgnition.current = ignitionState;
    }

    if (newEvents.length > 0) {
      setEvents((prev) => {
        const combined = [...prev, ...newEvents];
        // Clamp to last 30 events
        return combined.slice(-30);
      });
    }

    // Sync refs
    prevFaults.current = { ...activeFaults };
  }, [activeFaults, drivingVerdict, ignitionState]);

  return (
    <DoubleBezelCard className="w-full flex flex-col justify-between min-h-[360px]">
      <div>
        <div className="flex items-center gap-2 border-b border-white/5 pb-4 mb-4">
          <Clock className="w-4 h-4 text-[#00698C]" />
          <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40">
            VEHICLE FAULT TIMELINE
          </h2>
        </div>

        {/* Timeline Log View */}
        <div className="overflow-y-auto max-h-[250px] pr-2 scrollbar-thin space-y-3 font-mono text-xs">
          {events.length > 0 ? (
            events.slice().reverse().map((ev) => {
              let icon = <Info className="w-4 h-4 text-white/40" />;
              let textClass = "text-[#d7d7d7]/80";
              let borderClass = "border-white/5";

              if (ev.severity === "Critical") {
                icon = <Warning className="w-4 h-4 text-[#00698C] animate-pulse" />;
                textClass = "text-white font-semibold";
                borderClass = "border-[#00698C]/30 bg-[#00698C]/5";
              } else if (ev.event.includes("Passed") || ev.event.includes("Resolved")) {
                icon = <CheckCircle className="w-4 h-4 text-[#00698C]" />;
                textClass = "text-white/90";
                borderClass = "border-white/10";
              }

              return (
                <div
                  key={ev.id}
                  className={`flex items-start justify-between p-2.5 rounded-lg border ${borderClass} ${textClass}`}
                >
                  <div className="flex items-center gap-2.5">
                    {icon}
                    <span>{ev.event}</span>
                  </div>
                  <span className="text-white/30 text-[10px]">{ev.time}</span>
                </div>
              );
            })
          ) : (
            <div className="text-center text-white/20 italic py-8">
              NO TIMELINE RECORDS REGISTERED
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-white/5 pt-4">
        <div className="flex justify-between items-center font-mono text-[9px] text-white/30">
          <span>LOGGER STATUS: WATCHING CAN-FD PROTOCOL</span>
          <span>EVENTS: {events.length} TOTAL</span>
        </div>
      </div>
    </DoubleBezelCard>
  );
}
