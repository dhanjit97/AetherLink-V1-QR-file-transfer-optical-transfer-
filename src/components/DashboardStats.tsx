/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Activity, Radio, ShieldAlert, Cpu, HardDrive } from "lucide-react";

interface DashboardStatsProps {
  successPacsCount: number;
  lossRate: number;
  linkQuality: number;
}

export function DashboardStats({
  successPacsCount,
  lossRate,
  linkQuality
}: DashboardStatsProps) {
  const [estimatedKbps, setEstimatedKbps] = useState<number>(0);

  // Dynamically wiggle statistical data elements to simulate high-fidelity network fluctuation
  useEffect(() => {
    const handleStatsCycle = setInterval(() => {
      if (successPacsCount > 0) {
        // Bandwidth speed is roughly correlated to packets computed
        const baseSpeed = 48.4; // Average link index kbps
        const jitter = (Math.random() - 0.5) * 4.2;
        setEstimatedKbps(parseFloat(Math.max(12.0, baseSpeed + jitter).toFixed(1)));
      } else {
        setEstimatedKbps(0);
      }
    }, 1200);

    return () => clearInterval(handleStatsCycle);
  }, [successPacsCount]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 h-full select-none font-mono">
      {/* 1. Baud Rate / Bitrate Channel */}
      <div className="bg-[#15171e] border border-[#2d313d] p-3 rounded-xl flex items-center justify-between hover:border-[#3a3f4d] transition-colors shadow-sm">
        <div className="space-y-1">
          <p className="text-[10px] uppercase text-neutral-500 font-semibold tracking-wider">Bitrate Link</p>
          <div className="flex items-baseline gap-1 text-[#e0e2eb]">
            <span className="text-2xl font-bold font-sans">
              {estimatedKbps > 0 ? (estimatedKbps / 8).toFixed(2) : "0.00"}
            </span>
            <span className="text-xs text-blue-400">KB/s</span>
          </div>
          <p className="text-[9px] text-neutral-500">Active throughput transfer rate</p>
        </div>
        <div className="h-9 w-9 flex items-center justify-center bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-lg flex-shrink-0">
          <Activity className="w-4 h-4" />
        </div>
      </div>

      {/* 2. Signal Quality Ring */}
      <div className="bg-[#15171e] border border-[#2d313d] p-3 rounded-xl flex items-center justify-between hover:border-[#3a3f4d] transition-colors shadow-sm">
        <div className="space-y-1">
          <p className="text-[10px] uppercase text-neutral-500 font-semibold tracking-wider">LENS LOCK RATIO</p>
          <div className="flex items-baseline gap-1 text-emerald-400 font-sans">
            <span className="text-2xl font-bold font-sans">
              {successPacsCount > 0 ? linkQuality : 0}
            </span>
            <span className="text-xs text-neutral-400">%</span>
          </div>
          <div className="flex items-center gap-1">
            <span className={`block w-1.5 h-1.5 rounded-full ${successPacsCount > 0 ? "bg-emerald-400 animate-pulse" : "bg-neutral-600"}`}></span>
            <span className="text-[9px] text-neutral-500">Decoded frame integrity link</span>
          </div>
        </div>
        <div className="h-9 w-9 flex items-center justify-center bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg flex-shrink-0">
          <Radio className="w-4 h-4" />
        </div>
      </div>

      {/* 3. Packet Loss Tracker */}
      <div className="bg-[#15171e] border border-[#2d313d] p-3 rounded-xl flex items-center justify-between hover:border-[#3a3f4d] transition-colors shadow-sm">
        <div className="space-y-1">
          <p className="text-[10px] uppercase text-neutral-500 font-semibold tracking-wider">ERROR RATE (LNER)</p>
          <div className="flex items-baseline gap-1 text-red-500 font-sans">
            <span className="text-2xl font-bold font-sans">
              {successPacsCount > 0 ? lossRate : "0.00"}
            </span>
            <span className="text-xs text-neutral-400">%</span>
          </div>
          <p className="text-[9px] text-neutral-500">Discarded / unaligned frame metrics</p>
        </div>
        <div className="h-9 w-9 flex items-center justify-center bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg flex-shrink-0">
          <ShieldAlert className="w-4 h-4" />
        </div>
      </div>

      {/* 4. Packet Loss visualizer bar-chart style */}
      <div className="bg-[#15171e] border border-[#2d313d] p-3 rounded-xl flex flex-col justify-between hover:border-[#3a3f4d] transition-colors shadow-sm">
        <div className="flex items-center justify-between text-[10px] uppercase text-neutral-500 font-semibold tracking-wider mb-1">
          <span>PACKET LOSS TIMELINE</span>
          <span className="text-[9px] text-neutral-400 font-mono tracking-tight">
            {successPacsCount > 0 ? `${successPacsCount} Rx` : "0 CHUNKS"}
          </span>
        </div>
        <div className="h-9 w-full flex items-end gap-1 px-1 py-1 bg-black/40 border border-[#2d313d] rounded">
          {Array.from({ length: 8 }).map((_, i) => {
            const hasSignal = successPacsCount > 0;
            const seed = Math.sin(successPacsCount + i);
            const lossChance = seed > 0.85;

            let color = "bg-emerald-500/40";

            if (hasSignal) {
              if (lossChance) {
                color = "bg-red-500/60";
              }
            }

            return (
              <div
                key={i}
                className={`w-full ${color} rounded-sm transition-all duration-300`}
                style={{
                  height: !hasSignal ? "5%" : lossChance ? "75%" : `${Math.abs(Math.round(Math.sin(successPacsCount * 0.1 + i) * 35)) + 12}%`
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
