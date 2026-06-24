"use client";

import React from "react";
import { useVehicleStore, DtcRecord } from "../store/useVehicleStore";
import { DoubleBezelCard } from "./DoubleBezelCard";
import { 
  FileText, 
  Trash, 
  CheckCircle,
  Warning
} from "@phosphor-icons/react";

export function DtcTable() {
  const { dtcs, clearDtc, ecus, healthScore, activeFaults } = useVehicleStore();

  const handleExportReport = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Popup blocker blocked diagnostic report generation.");
      return;
    }

    const timeStr = new Date().toLocaleString();
    const activeDtcRows = dtcs.filter((d) => d.status === "Active");
    const historyDtcRows = dtcs.filter((d) => d.status === "History");

    // CSS Styling for official automotive diagnostic PDF printout
    printWindow.document.write(`
      <html>
        <head>
          <title>Vehicle Diagnostic Health Report</title>
          <style>
            body {
              font-family: 'SF Pro Display', -apple-system, sans-serif;
              color: #292823;
              margin: 40px;
              line-height: 1.5;
            }
            .header {
              border-bottom: 2px solid #00698C;
              padding-bottom: 20px;
              margin-bottom: 30px;
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
            }
            .title {
              font-size: 24px;
              font-weight: bold;
              letter-spacing: -0.5px;
              margin: 0;
            }
            .meta {
              font-size: 11px;
              font-family: monospace;
              color: #666;
              text-align: right;
            }
            .score-section {
              background: #f4f4f4;
              border: 1px solid #ddd;
              padding: 20px;
              border-radius: 8px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              margin-bottom: 30px;
            }
            .score-circle {
              width: 80px;
              height: 80px;
              border-radius: 50%;
              background: #00698C;
              color: white;
              font-size: 28px;
              font-weight: bold;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .section-title {
              font-size: 14px;
              font-weight: bold;
              text-transform: uppercase;
              letter-spacing: 1px;
              border-bottom: 1px solid #eee;
              padding-bottom: 8px;
              margin-top: 30px;
              margin-bottom: 15px;
              color: #00698C;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 20px;
              font-size: 12px;
            }
            th {
              background: #f9f9f9;
              text-align: left;
              padding: 10px;
              font-weight: bold;
              border-bottom: 1px solid #ddd;
            }
            td {
              padding: 10px;
              border-bottom: 1px solid #eee;
            }
            .status-badge {
              font-family: monospace;
              font-size: 10px;
              padding: 2px 6px;
              border-radius: 4px;
              font-weight: bold;
            }
            .status-critical {
              background: #00698C;
              color: white;
            }
            .status-warning {
              background: #f4f4f4;
              color: #00698C;
              border: 1px solid #00698C;
            }
            .status-ok {
              background: #eef8ff;
              color: #004e69;
            }
            .footer {
              margin-top: 50px;
              border-top: 1px solid #eee;
              padding-top: 20px;
              font-size: 10px;
              text-align: center;
              color: #999;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="title">VEHICLE HEALTH MONITOR SYSTEM DIAGNOSTICS</div>
              <div style="font-size: 12px; color: #666; margin-top: 5px;">VEHICLE DIAGNOSTICS NETWORK &bull; OFFICIAL EVALUATION REPORT</div>
            </div>
            <div class="meta">
              REPORT ID: DIAG-${Math.floor(Math.random() * 900000 + 100000)}<br>
              TIMESTAMP: ${timeStr}<br>
              INTERFACE: SocketsCAN vcan0
            </div>
          </div>

          <div class="score-section">
            <div>
              <div style="font-size: 16px; font-weight: bold; margin: 0 0 5px 0;">Overall Vehicle Health Index</div>
              <div style="font-size: 12px; color: #666; max-width: 400px;">
                Diagnostics scans evaluate ECU heartbeat responses, CAN bus error rate checks, and analog safety sensors bounds.
              </div>
            </div>
            <div class="score-circle">${healthScore}</div>
          </div>

          <div class="section-title">ECU Subsystem Integrity</div>
          <table>
            <thead>
              <tr>
                <th>ECU NODE</th>
                <th>PHYSICAL ADDRESS</th>
                <th>INTEGRITY INDEX</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              ${Object.keys(ecus)
                .map((key) => {
                  const ecu = ecus[key];
                  const stateStyle = 
                    ecu.status === "CRITICAL" || ecu.status === "OFFLINE"
                      ? "status-critical"
                      : ecu.status === "WARNING"
                      ? "status-warning"
                      : "status-ok";
                  return `
                    <tr>
                      <td><strong>${ecu.name}</strong></td>
                      <td><code>${ecu.id}</code></td>
                      <td>${ecu.health}%</td>
                      <td><span class="status-badge ${stateStyle}">${ecu.status}</span></td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>

          <div class="section-title">Active Diagnostic Trouble Codes (DTC)</div>
          ${
            activeDtcRows.length > 0
              ? `
            <table>
              <thead>
                <tr>
                  <th>CODE</th>
                  <th>SYSTEM</th>
                  <th>SEVERITY</th>
                  <th>DESCRIPTION</th>
                  <th>RECOMMENDED ACTION</th>
                </tr>
              </thead>
              <tbody>
                ${activeDtcRows
                  .map(
                    (d) => `
                  <tr>
                    <td><code><strong>${d.code}</strong></code></td>
                    <td>${d.ecu.toUpperCase()}</td>
                    <td><span style="color: #00698C; font-weight: bold;">${d.severity}</span></td>
                    <td>${d.desc}</td>
                    <td>${d.action}</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          `
              : `<p style="font-size: 12px; color: #666; font-style: italic;">No active Diagnostic Trouble Codes detected on the network.</p>`
          }

          ${
            historyDtcRows.length > 0
              ? `
            <div class="section-title">Diagnostic Trouble Codes History Log</div>
            <table>
              <thead>
                <tr>
                  <th>CODE</th>
                  <th>SYSTEM</th>
                  <th>SEVERITY</th>
                  <th>DESCRIPTION</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                ${historyDtcRows
                  .map(
                    (d) => `
                  <tr>
                    <td><code>${d.code}</code></td>
                    <td>${d.ecu.toUpperCase()}</td>
                    <td>${d.severity}</td>
                    <td>${d.desc}</td>
                    <td><span class="status-badge" style="background:#eee; color:#666;">${d.status}</span></td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          `
              : ""
          }

          <div class="footer">
            End of Diagnostic Evaluation. Authorized by Diagnostics Group.
          </div>
          
          <script>
            window.onload = function() {
              window.print();
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <DoubleBezelCard className="w-full flex flex-col justify-between min-h-[360px]">
      <div>
        <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#00698C]" />
            <h2 className="font-mono text-xs tracking-[0.2em] text-[#d7d7d7]/40">
              ACTIVE DIAGNOSTIC TROUBLE CODES (DTC)
            </h2>
          </div>

          <button
            onClick={handleExportReport}
            className="px-3 py-1.5 text-[10px] font-mono tracking-wider bg-[#00698C]/20 border border-[#00698C]/60 rounded text-white hover:bg-[#00698C]/40 active:scale-95 transition-all flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            EXPORT PDF REPORT
          </button>
        </div>

        {/* DTC Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-[10.5px]">
            <thead>
              <tr className="text-white/30 border-b border-white/5">
                <th className="pb-2 font-normal">CODE</th>
                <th className="pb-2 font-normal">DESCRIPTION</th>
                <th className="pb-2 font-normal">SEVERITY</th>
                <th className="pb-2 font-normal">STATUS</th>
                <th className="pb-2 font-normal">RECOMMENDED ACTION</th>
                <th className="pb-2 font-normal text-right">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {dtcs.length > 0 ? (
                dtcs.map((dtc) => (
                  <tr
                    key={dtc.code}
                    className={`border-b border-white/5 py-2 ${
                      dtc.status === "Active" && dtc.severity === "Critical"
                        ? "bg-[#00698C]/5 text-white"
                        : dtc.status === "History"
                        ? "text-[#d7d7d7]/40"
                        : "text-[#d7d7d7]/80"
                    }`}
                  >
                    <td className="py-2.5 font-bold"><code>{dtc.code}</code></td>
                    <td className="py-2.5 max-w-xs">{dtc.desc}</td>
                    <td className="py-2.5">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] ${
                        dtc.severity === "Critical" && dtc.status === "Active"
                          ? "bg-[#00698C] text-white font-bold"
                          : "bg-white/5 text-white/50"
                      }`}>
                        {dtc.severity}
                      </span>
                    </td>
                    <td className="py-2.5 font-semibold">{dtc.status}</td>
                    <td className="py-2.5 text-white/60 max-w-xs">{dtc.action}</td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() => clearDtc(dtc.code)}
                        className="p-1 rounded bg-white/5 hover:bg-white/10 hover:text-white transition-colors"
                        title="Clear Code"
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-white/20 italic">
                    NO DIAGNOSTIC TROUBLE CODES DETECTED ON OBD NODE
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="border-t border-white/5 pt-4">
        <div className="flex justify-between items-center font-mono text-[9px] text-white/30">
          <span>DTC TOTAL: {dtcs.length} ACTIVE</span>
          <span>EMERGENCY RESET: DTC CLEAR PIN ISO-14229</span>
        </div>
      </div>
    </DoubleBezelCard>
  );
}
