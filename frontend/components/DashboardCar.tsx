"use client";

import React from "react";
import { useVehicleStore, EcuStatus } from "../store/useVehicleStore";
import { motion } from "framer-motion";

export type CarComponentId =
  | "engine"
  | "brakes"
  | "abs"
  | "battery"
  | "fuel"
  | "airbags"
  | "cooling"
  | "steering"
  | "transmission"
  | "tires";

interface DashboardCarProps {
  activeLayer: "vehicle" | "mechanical" | "electrical" | "can" | "safety";
  selectedComponent: CarComponentId | null;
  onSelectComponent: (id: CarComponentId) => void;
  hoveredComponent: CarComponentId | null;
  onHoverComponent: (id: CarComponentId | null) => void;
}

export function DashboardCar({
  activeLayer,
  selectedComponent,
  onSelectComponent,
  hoveredComponent,
  onHoverComponent,
}: DashboardCarProps) {
  const { activeFaults, ecus, sensors, simulationStarted, vehicleStatus, speed } = useVehicleStore();
  const isDriving = simulationStarted && (vehicleStatus === "DRIVING" || vehicleStatus === "SAFE_MODE") && speed > 0;
  const roadDuration = speed > 0 ? `${Math.max(0.12, 2.5 / (speed / 10))}s` : "0s";
  const wheelDuration = speed > 0 ? `${Math.max(0.06, 1.2 / (speed / 10))}s` : "0s";

  // Helper to determine layer opacities
  const getLayerOpacity = (layer: "mechanical" | "electrical" | "can" | "safety") => {
    if (activeLayer === "vehicle") return 0.65; // Show everything blended in vehicle view
    if (activeLayer === layer) return 1.0;     // Focused layer is fully opaque
    return 0.08;                              // Other layers are highly dimmed
  };

  const getComponentStatus = (id: CarComponentId): EcuStatus => {
    switch (id) {
      case "brakes":
        if (activeFaults.brake_wire_cut) return "CRITICAL";
        if (activeFaults.brake_pressure_loss || activeFaults.brake_fluid_leak) return "WARNING";
        return ecus.brake?.status || "OK";
      case "abs":
        if (activeFaults.ecu_offline) return "OFFLINE";
        if (activeFaults.abs_pump_fault) return "CRITICAL";
        if (activeFaults.abs_sensor_fail) return "WARNING";
        return ecus.abs?.status || "OK";
      case "airbags":
        if (activeFaults.airbag_disconnected) return "CRITICAL";
        if (activeFaults.seatbelt_sensor_fail) return "WARNING";
        return ecus.airbag?.status || "OK";
      case "engine":
        if (activeFaults.can_timeout_engine) return "OFFLINE";
        if (activeFaults.low_oil_pressure || activeFaults.engine_overheat) return "CRITICAL";
        return ecus.engine?.status || "OK";
      case "fuel":
        if (activeFaults.fuel_pump_fail) return "CRITICAL";
        if (activeFaults.fuel_critical) return "WARNING";
        return ecus.fuel?.status || "OK";
      case "battery":
        if (activeFaults.soc_critical || activeFaults.battery_low) return "CRITICAL";
        return ecus.battery?.status || "OK";
      case "cooling":
        if (activeFaults.engine_overheat) return "CRITICAL";
        return "OK";
      default:
        return "OK";
    }
  };

  // Helper to get component stroke/fill/glowing style
  const getVisualConfig = (id: CarComponentId) => {
    const status = getComponentStatus(id);
    const isSelected = selectedComponent === id;
    const isHovered = hoveredComponent === id;

    let stroke = "rgba(215, 215, 215, 0.4)";
    let fill = "rgba(215, 215, 215, 0.03)";
    let strokeWidth = 1.2;
    let className = "";

    // Critical Fault -> Bright flashing Red
    if (status === "CRITICAL") {
      stroke = "#ef4444";
      fill = "rgba(239, 68, 68, 0.12)";
      strokeWidth = 2;
      className = "animate-pulse";
    } 
    // Warning Fault -> Pulsing Amber/Orange
    else if (status === "WARNING") {
      stroke = "#f59e0b";
      fill = "rgba(245, 158, 11, 0.08)";
      strokeWidth = 1.6;
      className = "animate-pulse";
    } 
    // Offline node -> Dark Dimmed Grey
    else if (status === "OFFLINE") {
      stroke = "rgba(215, 215, 215, 0.1)";
      fill = "transparent";
      strokeWidth = 0.8;
    } 
    // Hovered/Selected -> Bright glowing Cerulean
    else if (isSelected || isHovered) {
      stroke = "#00698C";
      fill = "rgba(0, 105, 140, 0.08)";
      strokeWidth = 2;
    }

    return { stroke, fill, strokeWidth, className };
  };

  // Diagnostic states
  const brakeStatus = getComponentStatus("brakes");
  const engineStatus = getComponentStatus("engine");
  const fuelStatus = getComponentStatus("fuel");
  const batteryStatus = getComponentStatus("battery");
  const airbagStatus = getComponentStatus("airbags");
  const absStatus = getComponentStatus("abs");

  return (
    <div className="w-full h-full flex items-center justify-center relative select-none">
      <svg
        viewBox="0 0 240 460"
        className="w-full max-w-[290px] h-auto text-[#d7d7d7]/20 transition-all duration-500"
      >
        {/* Animated road lines underneath */}
        {isDriving && (
          <g stroke="rgba(215, 215, 215, 0.06)" strokeWidth="1.5" fill="none">
            <line 
              x1="20" y1="0" x2="20" y2="460" 
              strokeDasharray="10 15" 
              className="animate-road-move" 
              style={{ "--road-speed": roadDuration } as React.CSSProperties}
            />
            <line 
              x1="220" y1="0" x2="220" y2="460" 
              strokeDasharray="10 15" 
              className="animate-road-move" 
              style={{ "--road-speed": roadDuration } as React.CSSProperties}
            />
          </g>
        )}
        {/* ─── BASE VEHICLE BODY OUTLINE (Always visible, fades in other views) ─── */}
        <path
          d="M 60 50
             C 60 40, 80 20, 120 20
             C 160 20, 180 40, 180 50
             L 185 100
             C 192 120, 195 180, 195 230
             C 195 280, 192 340, 185 360
             L 180 410
             C 180 430, 160 440, 120 440
             C 80 440, 60 430, 60 410
             L 55 360
             C 48 340, 45 280, 45 230
             C 45 180, 48 120, 55 100
             Z"
          stroke="rgba(215, 215, 215, 0.15)"
          strokeWidth="1.5"
          fill="none"
          opacity={activeLayer === "vehicle" ? 1.0 : 0.15}
          className="transition-opacity duration-500"
        />

        {/* ─── LAYER: MECHANICAL ─── */}
        <g opacity={getLayerOpacity("mechanical")} className="transition-opacity duration-500">
          
          {/* Wheel Assemblies & Suspension shocks */}
          <g stroke="rgba(215, 215, 215, 0.25)" strokeWidth="1" fill="none">
            {/* Front Suspension shock absorber linkages */}
            <path d="M 54 89 L 85 89" />
            <path d="M 186 89 L 155 89" />
            {/* Rear Suspension shock absorber linkages */}
            <path d="M 54 351 L 80 351" />
            <path d="M 186 351 L 160 351" />
          </g>

          {/* Steering Rack & Column */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => onHoverComponent("steering")}
            onMouseLeave={() => onHoverComponent(null)}
            onClick={() => onSelectComponent("steering")}
          >
            <motion.path
              d="M 60 89 L 180 89"
              {...getVisualConfig("steering")}
            />
            {/* Steering pinion shaft */}
            <motion.line
              x1="98"
              y1="89"
              x2="98"
              y2="120"
              {...getVisualConfig("steering")}
            />
          </g>

          {/* Radiator Cooling Grid (Front) */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => onHoverComponent("cooling")}
            onMouseLeave={() => onHoverComponent(null)}
            onClick={() => onSelectComponent("cooling")}
          >
            <motion.rect
              x="80"
              y="30"
              width="80"
              height="8"
              rx="1.5"
              {...getVisualConfig("cooling")}
            />
            {/* Coolant hose running to Engine Block */}
            <motion.path
              d="M 100 38 Q 100 50, 95 50"
              stroke={getVisualConfig("cooling").stroke}
              strokeWidth="1.5"
              fill="none"
            />
          </g>

          {/* Engine Compartment Block */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => onHoverComponent("engine")}
            onMouseLeave={() => onHoverComponent(null)}
            onClick={() => onSelectComponent("engine")}
          >
            <motion.rect
              x="85"
              y="42"
              width="70"
              height="40"
              rx="4"
              {...getVisualConfig("engine")}
            />
            {/* Pistons representation details */}
            <line x1="95" y1="48" x2="95" y2="76" stroke="rgba(215, 215, 215, 0.15)" strokeWidth="0.5" />
            <line x1="120" y1="48" x2="120" y2="76" stroke="rgba(215, 215, 215, 0.15)" strokeWidth="0.5" />
            <line x1="145" y1="48" x2="145" y2="76" stroke="rgba(215, 215, 215, 0.15)" strokeWidth="0.5" />
          </g>

          {/* Gearbox Transmission & Center Drive Shaft */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => onHoverComponent("transmission")}
            onMouseLeave={() => onHoverComponent(null)}
            onClick={() => onSelectComponent("transmission")}
          >
            <motion.rect
              x="106"
              y="82"
              width="28"
              height="24"
              rx="3"
              {...getVisualConfig("transmission")}
            />
            <motion.path
              d="M 120 106 L 120 340 L 105 340 L 135 340"
              {...getVisualConfig("transmission")}
            />
            <motion.rect
              x="105"
              y="330"
              width="30"
              height="20"
              rx="2.5"
              {...getVisualConfig("transmission")}
            />
          </g>

          {/* Brake Fluid Hydraulic Lines (Double-bezel look) */}
          <g stroke={brakeStatus === "CRITICAL" ? "#ef4444" : "#00698C"} strokeWidth="1" fill="none" opacity="0.6">
            <path d="M 105 96 Q 58 96, 58 89" />
            <path d="M 105 96 Q 182 96, 182 89" />
            <path d="M 105 96 Q 92 200, 58 351" />
            <path d="M 105 96 Q 148 200, 182 351" />
          </g>

          {/* Fuel Delivery System (Tank and Fuel Lines) */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => onHoverComponent("fuel")}
            onMouseLeave={() => onHoverComponent(null)}
            onClick={() => onSelectComponent("fuel")}
          >
            {/* Fuel Tank Background */}
            <motion.rect
              x="80"
              y="375"
              width="80"
              height="34"
              rx="5"
              {...getVisualConfig("fuel")}
            />
            {/* Fuel Level visual fill inside tank */}
            <rect
              x="84"
              y={375 + 30 - (sensors.fuelLevel * 0.26)}
              width="72"
              height={sensors.fuelLevel * 0.26}
              fill={fuelStatus === "CRITICAL" ? "rgba(239, 68, 68, 0.4)" : fuelStatus === "WARNING" ? "rgba(245, 158, 11, 0.4)" : "rgba(0, 105, 140, 0.25)"}
              rx="2"
            />
            {/* Fuel Line running to Engine block in the front */}
            <motion.path
              d="M 120 375 C 100 280, 78 180, 88 82"
              stroke={getVisualConfig("fuel").stroke}
              strokeWidth="0.8"
              fill="none"
              strokeDasharray="4 2"
            />
          </g>
        </g>

        {/* ─── LAYER: ELECTRICAL (Sensors, Battery, and wiring) ─── */}
        <g opacity={getLayerOpacity("electrical")} className="transition-opacity duration-500">
          {/* Main Floor Battery Pack (Tesla-style Module rows) */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => onHoverComponent("battery")}
            onMouseLeave={() => onHoverComponent(null)}
            onClick={() => onSelectComponent("battery")}
          >
            <motion.rect
              x="70"
              y="160"
              width="100"
              height="120"
              rx="8"
              {...getVisualConfig("battery")}
            />
            {/* Draw individual rows matching battery SOC level */}
            {Array.from({ length: 6 }).map((_, i) => {
              const rowSocThreshold = (i + 1) * (100 / 6);
              const active = sensors.batterySoc >= rowSocThreshold;
              return (
                <rect
                  key={i}
                  x="76"
                  y={166 + (i * 18)}
                  width="88"
                  height="12"
                  rx="1.5"
                  fill={
                    active
                      ? batteryStatus === "CRITICAL"
                        ? "rgba(239, 68, 68, 0.25)"
                        : "rgba(0, 105, 140, 0.15)"
                      : "transparent"
                  }
                  stroke={active ? "rgba(215, 215, 215, 0.08)" : "rgba(215, 215, 215, 0.02)"}
                  strokeWidth="0.5"
                />
              );
            })}
          </g>

          {/* ADAS Sensors Suite */}
          <g fill="none" strokeWidth="0.8">
            {/* Front ADAS radar */}
            <circle cx="120" cy="16" r="3.5" fill={sensors.engineRpm > 0 ? "#00698C" : "rgba(215, 215, 215, 0.3)"} />
            <path d="M 105 10 A 16 16 0 0 1 135 10" stroke="#00698C" opacity="0.3" strokeDasharray="2 2" />

            {/* Rear collision radars */}
            <circle cx="90" cy="444" r="2.5" fill="rgba(215, 215, 215, 0.4)" />
            <circle cx="150" cy="444" r="2.5" fill="rgba(215, 215, 215, 0.4)" />

            {/* Windshield camera */}
            <polygon points="115,108 125,108 120,102" fill="#00698C" opacity="0.6" />
          </g>

          {/* High Voltage Orange cabling paths */}
          <path
            d="M 120 280 L 120 330"
            stroke={batteryStatus === "CRITICAL" ? "#ef4444" : "#f59e0b"}
            strokeWidth="1.5"
            fill="none"
            opacity="0.75"
          />
          <path
            d="M 120 160 L 120 82"
            stroke={batteryStatus === "CRITICAL" ? "#ef4444" : "#f59e0b"}
            strokeWidth="1.5"
            fill="none"
            opacity="0.75"
          />
        </g>

        {/* ─── LAYER: CAN DIAGNOSTICS & ECUs ─── */}
        <g opacity={getLayerOpacity("can")} className="transition-opacity duration-500">
          
          {/* CAN communication bus lines harness (linking ECUs to central dashboard) */}
          <g strokeOpacity="0.35" strokeDasharray="3 3" fill="none">
            {/* Dashboard (0x70) to ECUs */}
            <path d="M 120 138 C 90 138, 58 100, 58 75" stroke={activeFaults.ecu_offline ? "#ef4444" : "#00698C"} />
            <path d="M 120 138 C 100 138, 92 110, 92 102" stroke={activeFaults.ecu_offline ? "#ef4444" : "#00698C"} />
            <path d="M 120 138 L 120 156" stroke="#00698C" />
            <path d="M 120 138 C 150 138, 120 80, 120 54" stroke={activeFaults.can_timeout_engine ? "#ef4444" : "#00698C"} />
            <path d="M 120 138 C 100 180, 120 200, 120 214" stroke="#00698C" />
            <path d="M 120 138 C 140 280, 120 350, 120 386" stroke="#00698C" />
          </g>

          {/* Central Dashboard ECU */}
          <rect x="112" y="130" width="16" height="12" rx="1.5" fill="#292823" stroke="#00698C" strokeWidth="1" />
          <text x="120" y="139" fontSize="6" textAnchor="middle" fill="#d7d7d7" className="font-mono">70</text>

          {/* Engine ECU */}
          <g className={activeFaults.can_timeout_engine ? "animate-pulse" : ""}>
            <rect x="112" y="44" width="16" height="10" rx="1" fill="#292823" stroke={activeFaults.can_timeout_engine ? "#ef4444" : "#00698C"} strokeWidth="1" />
            <text x="120" y="51" fontSize="5" textAnchor="middle" fill="#d7d7d7" className="font-mono">40</text>
          </g>

          {/* Brake ECU */}
          <rect x="50" y="68" width="16" height="10" rx="1" fill="#292823" stroke={activeFaults.brake_wire_cut ? "#ef4444" : "#00698C"} strokeWidth="1" />
          <text x="58" y="75" fontSize="5" textAnchor="middle" fill="#d7d7d7" className="font-mono">10</text>

          {/* ABS ECU */}
          <g className={activeFaults.ecu_offline ? "animate-pulse" : ""}>
            <rect x="84" y="94" width="16" height="10" rx="1" fill="#292823" stroke={activeFaults.ecu_offline ? "#ef4444" : "#00698C"} strokeWidth="1" />
            <text x="92" y="101" fontSize="5" textAnchor="middle" fill="#d7d7d7" className="font-mono">20</text>
          </g>

          {/* Airbag ECU */}
          <rect x="112" y="152" width="16" height="10" rx="1" fill="#292823" stroke={airbagStatus === "CRITICAL" ? "#ef4444" : "#00698C"} strokeWidth="1" />
          <text x="120" y="159" fontSize="5" textAnchor="middle" fill="#d7d7d7" className="font-mono">30</text>

          {/* Battery ECU */}
          <rect x="112" y="210" width="16" height="10" rx="1" fill="#292823" stroke={batteryStatus === "CRITICAL" ? "#ef4444" : "#00698C"} strokeWidth="1" />
          <text x="120" y="217" fontSize="5" textAnchor="middle" fill="#d7d7d7" className="font-mono">60</text>

          {/* Fuel ECU */}
          <rect x="112" y="380" width="16" height="10" rx="1" fill="#292823" stroke={fuelStatus === "CRITICAL" ? "#ef4444" : "#00698C"} strokeWidth="1" />
          <text x="120" y="387" fontSize="5" textAnchor="middle" fill="#d7d7d7" className="font-mono">50</text>
        </g>

        {/* ─── LAYER: SAFETY (Airbags, ABS module, bumper sensors) ─── */}
        <g opacity={getLayerOpacity("safety")} className="transition-opacity duration-500">
          
          {/* Detailed Airbags deployment zones */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => onHoverComponent("airbags")}
            onMouseLeave={() => onHoverComponent(null)}
            onClick={() => onSelectComponent("airbags")}
          >
            {/* Front steering airbag */}
            <motion.circle
              cx="100"
              cy="126"
              r="6.5"
              {...getVisualConfig("airbags")}
            />
            {/* Front passenger airbag */}
            <motion.rect
              x="134"
              y="118"
              width="24"
              height="8"
              rx="2.5"
              {...getVisualConfig("airbags")}
            />
            {/* Left side column side airbags */}
            <motion.path d="M 68 150 C 68 150, 68 190, 68 280" {...getVisualConfig("airbags")} />
            {/* Right side column side airbags */}
            <motion.path d="M 172 150 C 172 150, 172 190, 172 280" {...getVisualConfig("airbags")} />
          </g>

          {/* ABS pump actuator module */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => onHoverComponent("abs")}
            onMouseLeave={() => onHoverComponent(null)}
            onClick={() => onSelectComponent("abs")}
          >
            <motion.rect
              x="100"
              y="92"
              width="14"
              height="10"
              rx="1.5"
              {...getVisualConfig("abs")}
            />
          </g>
        </g>

        {/* ─── TIRES & WHEEL ASSEMBLIES (Always selectable, visible in Mech/Safety) ─── */}
        <g
          className="cursor-pointer"
          onMouseEnter={() => onHoverComponent("tires")}
          onMouseLeave={() => onHoverComponent(null)}
          onClick={() => onSelectComponent("tires")}
        >
          {(() => {
            const { className: tiresClass, ...tiresConfig } = getVisualConfig("tires");
            const combinedClass = `${isDriving ? "animate-wheel-spin" : ""} ${tiresClass || ""}`.trim();
            return (
              <>
                {/* FL Wheel */}
                <motion.rect x="36" y="70" width="18" height="38" rx="3.5" strokeDasharray="6 3" className={combinedClass} style={{ "--wheel-speed": wheelDuration } as React.CSSProperties} {...tiresConfig} />
                {/* FR Wheel */}
                <motion.rect x="186" y="70" width="18" height="38" rx="3.5" strokeDasharray="6 3" className={combinedClass} style={{ "--wheel-speed": wheelDuration } as React.CSSProperties} {...tiresConfig} />
                {/* RL Wheel */}
                <motion.rect x="34" y="330" width="20" height="42" rx="3.5" strokeDasharray="6 3" className={combinedClass} style={{ "--wheel-speed": wheelDuration } as React.CSSProperties} {...tiresConfig} />
                {/* RR Wheel */}
                <motion.rect x="186" y="330" width="20" height="42" rx="3.5" strokeDasharray="6 3" className={combinedClass} style={{ "--wheel-speed": wheelDuration } as React.CSSProperties} {...tiresConfig} />
              </>
            );
          })()}
        </g>

        {/* ─── BRAKES SYSTEM CALIPERS (Always selectable, visible in Mech/Safety) ─── */}
        <g
          className="cursor-pointer"
          onMouseEnter={() => onHoverComponent("brakes")}
          onMouseLeave={() => onHoverComponent(null)}
          onClick={() => onSelectComponent("brakes")}
        >
          {/* Brake Callipers */}
          <motion.circle cx="45" cy="89" r="7.5" {...getVisualConfig("brakes")} />
          <motion.circle cx="195" cy="89" r="7.5" {...getVisualConfig("brakes")} />
          <motion.circle cx="44" cy="351" r="8.5" {...getVisualConfig("brakes")} />
          <motion.circle cx="196" cy="351" r="8.5" {...getVisualConfig("brakes")} />
        </g>
      </svg>
    </div>
  );
}
