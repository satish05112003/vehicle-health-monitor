"use client";

import React from "react";

interface DoubleBezelCardProps {
  children: React.ReactNode;
  className?: string;
  outerClassName?: string;
  onClick?: () => void;
}

export function DoubleBezelCard({
  children,
  className = "",
  outerClassName = "",
  onClick,
}: DoubleBezelCardProps) {
  return (
    <div
      onClick={onClick}
      className={`group relative rounded-[2rem] p-1.5 bg-[#292823]/60 border border-white/5 backdrop-blur-xl shadow-lg transition-all duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] ${
        onClick ? "cursor-pointer hover:border-white/10 active:scale-[0.99]" : ""
      } ${outerClassName}`}
    >
      {/* Inner Core */}
      <div
        className={`w-full h-full rounded-[calc(2rem-0.375rem)] bg-[#292823] p-6 shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)] border border-[#d7d7d7]/5 transition-all duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
