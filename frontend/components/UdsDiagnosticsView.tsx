"use client";

import React from "react";
import { DtcTable } from "./DtcTable";
import { UdsShell } from "./UdsShell";

export function UdsDiagnosticsView() {
  return (
    <div className="flex-1 w-full flex flex-col lg:flex-row gap-6 p-6 h-[calc(100vh-5rem)] overflow-y-auto">
      {/* Active Trouble Codes table (Left / 45% width) */}
      <div className="w-full lg:w-[45%] flex flex-col">
        <DtcTable />
      </div>

      {/* ISO-14229 terminal (Right / 55% width) */}
      <div className="w-full lg:w-[55%] flex flex-col">
        <UdsShell />
      </div>
    </div>
  );
}
