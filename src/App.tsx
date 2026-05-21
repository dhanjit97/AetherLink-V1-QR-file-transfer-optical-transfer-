/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  Terminal,
  Shield,
  Layers,
  Cpu,
  WifiOff,
  Key,
  FolderOpen,
  MonitorPlay,
  RotateCcw,
  Volume2,
  VolumeX,
  Database
} from "lucide-react";

import { LogEntry, DirectMessage } from "./types";
import { TransmitterView } from "./components/TransmitterView";
import { ReceiverView } from "./components/ReceiverView";
import { DashboardStats } from "./components/DashboardStats";
import { PythonExplorer } from "./components/PythonExplorer";

export default function App() {
  // Global Configurations
  const [activeTab, setActiveTab] = useState<"link" | "python">("link");
  const [encryptionEnabled, setEncryptionEnabled] = useState<boolean>(true);
  const [sessionPassword, setSessionPassword] = useState<string>("AetherLink2026");
  const [soundEffects, setSoundEffects] = useState<boolean>(true);

  // Stats Pipeline States (fed from Receiver, consumed by Telemetry panels)
  const [rxPacketCount, setRxPacketCount] = useState<number>(0);
  const [lossRate, setLossRate] = useState<number>(0);
  const [linkQuality, setLinkQuality] = useState<number>(100);

  // Active transmission packet cache
  const [activePackets, setActivePackets] = useState<string[]>([]);

  // Logs Console Registers
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: "1",
      timestamp: "09:12:44",
      level: "SUCCESS",
      message: "SYSTEM // AetherLink optical core initialized successfully. Offline mode default."
    },
    {
      id: "2",
      timestamp: "09:12:45",
      level: "INFO",
      message: "CALIBRATION // Display screens and camera focus guidelines set to 600nm."
    },
    {
      id: "3",
      timestamp: "09:12:46",
      level: "SYSTEM",
      message: "SECURITY // AES-256-GCM authenticated cipher wrapping pipelines aligned."
    }
  ]);

  const bottomTerminalEndRef = useRef<HTMLDivElement | null>(null);

  // Custom log aggregator
  const appendLog = (msg: string, level: "INFO" | "SUCCESS" | "WARN" | "ERROR" | "SYSTEM" = "INFO") => {
    const pad2 = (n: number) => n.toString().padStart(2, "0");
    const d = new Date();
    const timeStr = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;

    setLogs((prev) => [
      ...prev,
      {
        id: Math.random().toString(),
        timestamp: timeStr,
        level,
        message: msg
      }
    ]);
  };

  // Scroll terminal logs console
  useEffect(() => {
    if (bottomTerminalEndRef.current) {
      bottomTerminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  const clearLogs = () => {
    setLogs([]);
    appendLog("Telemetry logs cache cleared by user.", "SYSTEM");
  };

  return (
    <div className="h-screen w-full bg-[#0a0b10] text-[#e0e2eb] flex flex-col font-sans select-none antialiased border-4 border-[#1c1e26] overflow-hidden">
      {/* 1. TOP HEADER DECK */}
      <header className="flex items-center justify-between px-6 py-3 bg-[#15171e] border-b border-[#2d313d] shrink-0 z-10 shadow-lg">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 flex items-center justify-center bg-blue-500 rounded text-white font-bold font-mono text-sm leading-none">
            AE
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight uppercase leading-none text-white">AetherLink V2.4.1</h1>
            <p className="text-[10px] text-blue-400 font-mono tracking-widest uppercase mt-1">OPTICAL P2P PROTOCOL ENGINE</p>
          </div>
        </div>

        {/* Global state triggers */}
        <div className="flex gap-6 items-center font-mono">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-[9px] uppercase text-neutral-500 select-none tracking-wider font-semibold">Sync Status</span>
            <span className="text-xs text-emerald-400 font-bold">LOCKED / 120 FPS</span>
          </div>
          <div className="hidden md:block h-8 w-[1px] bg-[#2d313d]"></div>

          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[9px] uppercase text-neutral-500 select-none tracking-wider font-semibold">Encryption</span>
            <span className="text-xs text-blue-400 font-bold">{encryptionEnabled ? "AES-256 GCM" : "RAW-TEXT-B64"}</span>
          </div>
          <div className="hidden sm:block h-8 w-[1px] bg-[#2d313d]"></div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setSoundEffects(!soundEffects);
                appendLog(`Acoustic alerts ${!soundEffects ? "enabled" : "silenced"}.`, "INFO");
              }}
              className="px-2 py-2 bg-[#0a0b10] hover:bg-[#1c1e26] text-neutral-400 hover:text-white border border-[#2d313d] rounded-md transition flex items-center justify-center"
              title="Toggle alert sounds"
            >
              {soundEffects ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => {
                setEncryptionEnabled(false);
                appendLog("EMERGENCY SIGNAL - Link forced to raw-text state bypass.", "ERROR");
              }}
              className="px-4 py-2 bg-[#dc2626]/20 text-[#f87171] border border-[#dc2626]/50 rounded-md text-xs font-bold hover:bg-[#dc2626]/30 transition shrink-0 uppercase tracking-wider"
              title="Trigger emergency reset"
            >
              EMERGENCY STOP
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN HUB WORKSPACE SPLIT CONTAINER */}
      <div className="flex-1 flex flex-col xl:flex-row overflow-hidden relative">
        
        {/* SIDE BAR GLOBAL CONFIG PANEL CARD */}
        <aside className="w-full xl:w-[280px] bg-[#15171e] border-b xl:border-b-0 xl:border-r border-[#2d313d] p-4 flex flex-col gap-4 shrink-0 select-none z-10">
          <div className="space-y-1.5 font-mono">
            <h3 className="text-[11px] font-bold text-neutral-400 uppercase tracking-widest border-b border-[#2d313d] pb-2">CONTROL PANEL</h3>
            <p className="text-[10px] text-neutral-500 leading-relaxed">
              Adjust live atmospheric optical transmission, security sealing, and keys.
            </p>
          </div>

          <div className="space-y-4 flex-1 overflow-y-auto">
            {/* Encryption Module Configuration */}
            <div className="bg-[#0a0b10]/60 p-3 border border-[#2d313d] rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold font-mono text-neutral-300 uppercase tracking-tight">AES Payloads Seal</span>
                <button
                  onClick={() => {
                    setEncryptionEnabled(!encryptionEnabled);
                    appendLog(`Payload encryption ${!encryptionEnabled ? "enabled (AES-256-GCM)" : "disabled (RAW-TEXT-BASE64)"}`, !encryptionEnabled ? "SUCCESS" : "WARN");
                  }}
                  className={`h-5 w-10 rounded-full transition relative p-0.5 border ${
                    encryptionEnabled ? "bg-[#1e293b] border-blue-500" : "bg-neutral-800 border-neutral-700"
                  }`}
                  id="toggle-aes"
                >
                  <span className={`block h-3.5 w-3.5 rounded-full bg-white transition-all transform ${
                    encryptionEnabled ? "translate-x-5" : "translate-x-0"
                  }`}></span>
                </button>
              </div>

              {encryptionEnabled && (
                <div className="space-y-2 animate-fade-in font-mono">
                  <label className="block text-[9px] text-[#9ca3af] uppercase tracking-wider">AES PASSWORD</label>
                  <div className="relative">
                    <input
                      type="password"
                      value={sessionPassword}
                      onChange={(e) => setSessionPassword(e.target.value)}
                      className="w-full bg-[#0a0b10] border border-[#2d313d] rounded p-1.5 pl-7 pr-2 font-mono text-xs text-blue-300 focus:outline-none focus:border-blue-500/60"
                    />
                    <Key className="w-3.5 h-3.5 absolute left-2 top-2.5 text-neutral-500" />
                  </div>
                </div>
              )}
            </div>

            {/* Quick stats brief */}
            <div className="space-y-2 font-mono bg-[#0a0b10]/30 p-3 border border-[#2d313d] rounded-xl text-[10px] leading-relaxed">
              <span className="block text-neutral-400 uppercase font-bold text-[9px] tracking-wider border-b border-[#2d313d]/65 pb-1">CORE REGISTERS</span>
              <div className="flex items-center justify-between pt-1">
                <span className="text-neutral-500">SESSION HARD:</span>
                <span className="text-[#e2e8f0]">WEBCAM/DISPLAY LENS</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">DECODER ENG:</span>
                <span className="text-emerald-400 font-bold">YES // JSQR-ENG</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">LINK ROUTING:</span>
                <span className="text-blue-400">BI-DIRECTIONAL</span>
              </div>
            </div>
          </div>

          {/* Core Menu Tabs Navigation inside Sidebar */}
          <nav className="space-y-2 pt-2 border-t border-[#2d313d] shrink-0">
            <button
              onClick={() => setActiveTab("link")}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-mono font-bold transition uppercase ${
                activeTab === "link"
                  ? "bg-blue-600/10 text-blue-300 border border-blue-500/40 shadow-sm"
                  : "text-neutral-400 hover:bg-[#0a0b10] hover:text-white border border-transparent"
              }`}
              id="tab-link"
            >
              <MonitorPlay className="w-4 h-4 shrink-0 text-blue-400" />
              <span>📡 OPTICAL STUDIO</span>
            </button>
            <button
              onClick={() => setActiveTab("python")}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-mono font-bold transition uppercase ${
                activeTab === "python"
                  ? "bg-blue-600/10 text-blue-300 border border-blue-500/40 shadow-sm"
                  : "text-neutral-400 hover:bg-[#0a0b10] hover:text-white border border-transparent"
              }`}
              id="tab-python"
            >
              <FolderOpen className="w-4 h-4 shrink-0 text-blue-400" />
              <span>📁 PYTHON CODE CENTER</span>
            </button>
          </nav>
        </aside>

        {/* WORKSPACE CENTRAL MAIN PANEL VIEW */}
        <main className="flex-1 flex flex-col p-2 bg-[#0a0b10] overflow-y-auto space-y-2 h-full">
          
          {activeTab === "link" ? (
            /* Tab 1: Optical P2P Live Labs Studio */
            <>
              {/* Telemetry charts/meters row */}
              <div className="shrink-0">
                <DashboardStats
                  successPacsCount={rxPacketCount}
                  lossRate={lossRate}
                  linkQuality={linkQuality}
                />
              </div>

              {/* Side-by-side Transceiver grids layout */}
              <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-2 min-h-0 overflow-y-auto">
                <TransmitterView
                  onLog={appendLog}
                  encryptionEnabled={encryptionEnabled}
                  onPayloadGenerated={setActivePackets}
                  sessionPassword={sessionPassword}
                />
                <ReceiverView
                  onLog={appendLog}
                  encryptionEnabled={encryptionEnabled}
                  transmitterPackets={activePackets}
                  sessionPassword={sessionPassword}
                  onPacketProcessed={(stats) => {
                    setRxPacketCount(stats.successCount);
                    setLossRate(stats.lossRate);
                    setLinkQuality(stats.linkQuality);
                  }}
                />
              </div>
            </>
          ) : (
            /* Tab 2: Codebase Python Project Hub Explorer */
            <div className="flex-1 min-h-0 overflow-y-auto">
              <PythonExplorer />
            </div>
          )}

          {/* Scrolling Terminal Logger Console (Footer block) */}
          <section className="bg-[#15171e] border border-[#2d313d] rounded-xl h-[180px] shrink-0 overflow-hidden flex flex-col shadow-inner">
            <div className="px-4 py-2 border-b border-[#2d313d] flex items-center justify-between bg-black/20 shrink-0">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider font-mono">System Terminal logs</span>
              <div className="flex items-center gap-3">
                <span className="text-[10px] font-mono text-emerald-500">OK: Buffer Synchronized</span>
                <button
                  onClick={clearLogs}
                  className="font-mono text-[9px] text-[#9ca3af] hover:text-white flex items-center gap-1 transition"
                  id="clear-logs-p2p"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Clear Logs</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 bg-black/40 font-mono text-[11px] leading-relaxed text-blue-300/80 space-y-1 scrollbar-thin">
              {logs.map((log) => {
                let colorClass = "text-blue-300/80";
                if (log.level === "SUCCESS") colorClass = "text-emerald-400";
                else if (log.level === "WARN") colorClass = "text-yellow-400";
                else if (log.level === "ERROR") colorClass = "text-red-400 font-bold";
                else if (log.level === "SYSTEM") colorClass = "text-blue-400";

                return (
                  <div key={log.id} className="flex items-start gap-2 hover:bg-neutral-800/20 py-0.5 px-1 rounded transition-colors select-text">
                    <span className="text-neutral-600 shrink-0 select-none">[{log.timestamp}]</span>
                    <span className={`shrink-0 font-bold select-none text-[10px] ${colorClass}`}>
                      {log.level}:
                    </span>
                    <span className="select-text leading-tight">{log.message}</span>
                  </div>
                );
              })}
              <div ref={bottomTerminalEndRef} />
            </div>
          </section>
        </main>
      </div>

      {/* System Footer Deck info for maximum atmospheric visual accuracy */}
      <footer className="bg-[#0a0b10] px-4 py-2 flex items-center justify-between border-t border-[#1c1e26] text-[10px] font-mono text-gray-500 uppercase tracking-[2px] shrink-0">
        <div>System Core 4.0.218 // Architecture: x86_64 // Python 3.12.4</div>
        <div className="text-emerald-500/80 font-bold">Ready for bidirectional handoff...</div>
      </footer>
    </div>
  );
}
