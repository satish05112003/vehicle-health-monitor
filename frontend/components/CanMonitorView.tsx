"use client";

import React from "react";
import { NetworkTopology } from "./NetworkTopology";
import { LiveCanMonitor } from "./LiveCanMonitor";

export function CanMonitorView() {
  return (
    <div className="flex-1 w-full flex flex-col lg:flex-row gap-6 p-6 h-[calc(100vh-5rem)] overflow-y-auto">
      {/* Topology Graph (Left / 40% width) */}
      <div className="w-full lg:w-[40%] flex flex-col">
        <NetworkTopology />
      </div>

      {/* Frame traffic monitor (Right / 60% width) */}
      <div className="w-full lg:w-[60%] flex flex-col">
        <LiveCanMonitor />
      </div>
    </div>
  );
}
