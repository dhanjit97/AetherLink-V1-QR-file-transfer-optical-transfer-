/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { Play, Square, Settings, Shield, File, MessageSquare, ShieldCheck, ChevronRight } from "lucide-react";
import QRCode from "qrcode";
import { packetizeString } from "../utils/packetizer";

interface TransmitterViewProps {
  onLog: (msg: string, level?: "INFO" | "SUCCESS" | "WARN" | "ERROR" | "SYSTEM") => void;
  encryptionEnabled: boolean;
  onPayloadGenerated?: (packets: string[]) => void;
  sessionPassword: string;
}

export function TransmitterView({ onLog, encryptionEnabled, onPayloadGenerated, sessionPassword }: TransmitterViewProps) {
  // Config state
  const [activeTab, setActiveTab] = useState<"file" | "chat">("file");
  const [fps, setFps] = useState<number>(10);
  const [chunkSize, setChunkSize] = useState<number>(160);
  const [mode, setMode] = useState<"qr" | "matrix">("qr");
  
  // Payload States
  const [chatMessage, setChatMessage] = useState<string>("Hello, physical peer! This data is moving purely through photons.");
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number; content: string }>({
    name: "autonomous_rover_payload.cfg",
    size: 2404,
    content: `[SystemConfiguration]
ROVER_ID = "AETHER-LINK-01"
DEPLOY_DATE = "2026-05-21"
TARGET_COORDINATES = "19.3492, -155.2019"
TELEMETRY_INTERVAL = 250
CAMERA_RESOLUTION = "3840x2160"
LASER_COMM_FREQUENCY = 450.25 // THz

[Sensors]
IMU_HZ = 100
LiDAR_STEPS = 3600
DEPTH_CAMERA_ACTIVE = true

[OpticalLink]
PEER_LOCKED = true
LINK_STABILITY_PERCENT = 99.8
TRANSPORTS = "visual-grid, qr-stream"
SECURE_LOCK_KEY = "SHA256:f8c2e361"
    `
  });

  // Streaming State
  const [packets, setPackets] = useState<string[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [qrcodeUrl, setQrcodeUrl] = useState<string>("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Compile active packets
  const buildActivePackets = async () => {
    try {
      const dataToPack = activeTab === "file" ? selectedFile.content : chatMessage;
      const fn = activeTab === "file" ? selectedFile.name : "live_chat.msg";
      const ft = activeTab === "file" ? selectedFile.name.split(".").pop() || "cfg" : "chat";

      const chunkedPackets = await packetizeString(
        dataToPack,
        fn,
        ft,
        chunkSize,
        encryptionEnabled,
        sessionPassword
      );

      setPackets(chunkedPackets);
      setCurrentIdx(0);
      if (onPayloadGenerated) {
        onPayloadGenerated(chunkedPackets);
      }
      onLog(`Payload compiled: ${chunkedPackets.length} optical frames prepared.`, "SUCCESS");
    } catch (e) {
      onLog("Failed to compile optical packets.", "ERROR");
    }
  };

  // Re-build when configs edit
  useEffect(() => {
    buildActivePackets();
  }, [activeTab, chunkSize, selectedFile, chatMessage, encryptionEnabled, sessionPassword]);

  // Handle stream cycle ticking
  useEffect(() => {
    if (isStreaming) {
      const delay = 1000 / fps;
      streamTimerRef.current = setTimeout(() => {
        setCurrentIdx((prev) => (prev + 1) % packets.length);
      }, delay);
    } else {
      if (streamTimerRef.current) {
        clearTimeout(streamTimerRef.current);
      }
    }

    return () => {
      if (streamTimerRef.current) {
        clearTimeout(streamTimerRef.current);
      }
    };
  }, [isStreaming, currentIdx, packets, fps]);

  // Render QR Or Matrix
  useEffect(() => {
    if (packets.length === 0) return;

    const currentPacketStr = packets[currentIdx];

    if (mode === "qr") {
      QRCode.toDataURL(currentPacketStr, {
        margin: 2,
        width: 320,
        color: {
          dark: "#000000",
          light: "#FFFFFF"
        },
        errorCorrectionLevel: "H"
      })
        .then((url) => {
          setQrcodeUrl(url);
        })
        .catch((e) => {
          console.error("QR Code rendering error", e);
        });
    } else {
      // Draw grid matrix
      drawCustomMatrix(currentPacketStr);
    }
  }, [packets, currentIdx, mode]);

  const drawCustomMatrix = (packetText: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const gridSize = 16; // 16x16 block matrix
    const cellSize = size / gridSize;

    // Clear with neutral mid-gray to allow extreme contrast isolation
    ctx.fillStyle = "#1e1e1e";
    ctx.fillRect(0, 0, size, size);

    // Convert packet string characters directly into bit arrays
    // Characters -> unicode value -> unpack byte bits
    const bits: number[] = [];
    for (let i = 0; i < packetText.length; i++) {
      const code = packetText.charCodeAt(i);
      for (let b = 0; b < 8; b++) {
        bits.push((code >> (7 - b)) & 1);
      }
    }

    let bitIdx = 0;
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        // Calibration corner anchor rings (Top-Left, Top-Right, Bottom-Left, Bottom-Right)
        const isCorner =
          (r < 3 && c < 3) || // TL
          (r < 3 && c >= gridSize - 3) || // TR
          (r >= gridSize - 3 && c < 3) || // BL
          (r >= gridSize - 3 && c >= gridSize - 3); // BR

        let color = "#1e1e1e"; // default

        if (isCorner) {
          // Standard high-contrast calibration ring: White boundary, outer frame
          const centerFilled = (r === 1 && c === 1) || (r === 1 && c === gridSize - 2) || (r === gridSize - 2 && c === 1) || (r === gridSize - 2 && c === gridSize - 2);
          const outerRings = !centerFilled;

          if (outerRings) {
            color = "#FFFFFF"; // Calibration tracking border (Solid White)
          } else {
            color = "#000000"; // Inner focus spacer (Solid Black)
          }
        } else {
          // Border clocking synchronizer lines (Alternating patterns to isolate grid size counts)
          if (r === 0 || c === 0 || r === gridSize - 1 || c === gridSize - 1) {
            color = (r + c) % 2 === 0 ? "#FFFFFF" : "#000000";
          } else {
            // Main binary block grids
            if (bitIdx < bits.length) {
              color = bits[bitIdx] === 1 ? "#FFFFFF" : "#000000";
              bitIdx++;
            } else {
              color = "#1e1e1e"; // padding
            }
          }
        }

        ctx.fillStyle = color;
        ctx.fillRect(c * cellSize + 1, r * cellSize + 1, cellSize - 2, cellSize - 2);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const droppedFile = files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        setSelectedFile({
          name: droppedFile.name,
          size: droppedFile.size,
          content: text || "[Binary asset content]"
        });
        onLog(`Loaded physical file source: ${droppedFile.name} (${droppedFile.size} bytes).`, "INFO");
      };
      reader.readAsText(droppedFile);
    }
  };

  const toggleStream = () => {
    if (isStreaming) {
      setIsStreaming(false);
      onLog("Optical link paused.", "WARN");
    } else {
      setIsStreaming(true);
      onLog(`Starting optical transmission stream at ${fps} frames per second.`, "SUCCESS");
    }
  };

  return (
    <div className="bg-[#15171e] border border-[#2d313d] rounded-xl p-4 flex flex-col h-full hover:border-[#3a3f4d] transition-colors shadow-sm">
      <div className="flex items-center justify-between border-b border-[#2d313d] pb-2 mb-3 shrink-0">
        <h3 className="font-mono font-bold text-xs tracking-wider text-neutral-400">
          TRANSMITTER DISPLAY PANEL
        </h3>
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
          isStreaming ? "bg-emerald-500 text-[#0a0b10] shadow-glow-emerald" : "bg-neutral-800 text-neutral-400"
        }`}>
          {isStreaming ? "Transmitting" : "Standby"}
        </span>
      </div>

      {/* Main Display Visual Block */}
      <div className="relative flex-1 min-h-[260px] flex items-center justify-center bg-black border border-[#2d313d] rounded-lg p-3 overflow-hidden mb-3.5 group">
        <div className="absolute top-2 left-2 flex items-center gap-1.5 z-10 text-[9px] font-mono select-none px-2 py-1 bg-[#0a0b10]/95 text-blue-400 border border-[#2d313d] rounded">
          <span>{mode === "qr" ? "QR ENGINE v1.4" : "C-BIT MATRIX LIGHT"}</span>
          <ChevronRight className="w-2.5 h-2.5 text-neutral-600" />
          <span>F_ID: {currentIdx + 1}/{packets.length || 1}</span>
        </div>

        {/* Dynamic graphics */}
        {mode === "qr" ? (
          qrcodeUrl ? (
            <div className="p-4 bg-white rounded-lg shadow-glow-blue">
              <img
                src={qrcodeUrl}
                alt="Optical Link QR"
                className="w-full max-w-[200px] h-auto object-contain aspect-square select-all bg-white"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : (
            <span className="text-xs text-neutral-500 font-mono">Initializing QR payload...</span>
          )
        ) : (
          <div className="p-4 bg-white rounded-lg shadow-glow-blue">
            <canvas
              ref={canvasRef}
              width={200}
              height={200}
              className="w-full max-w-[200px] aspect-square object-contain bg-white"
            />
          </div>
        )}

        {/* Reticle grid decor */}
        <div className="absolute inset-0 pointer-events-none border border-blue-500/10 grid grid-cols-3 grid-rows-3">
          <div className="border-r border-b border-white/5"></div>
          <div className="border-r border-b border-white/5"></div>
          <div className="border-b border-white/5"></div>
          <div className="border-r border-b border-white/5"></div>
          <div className="border-r border-b border-[#00FFF0]/10 flex items-center justify-center">
            <div className="h-4 w-4 border border-red-500/15 rounded-full"></div>
          </div>
          <div className="border-b border-white/10"></div>
          <div className="border-r border-white/5"></div>
          <div className="border-r border-white/5"></div>
          <div></div>
        </div>
      </div>

      {/* Controller Buttons */}
      <div className="flex gap-2.5 mb-3.5 shrink-0">
        <button
          onClick={toggleStream}
          className={`flex-1 flex items-center justify-center gap-2 py-2 font-mono text-xs font-bold rounded-md border transition uppercase tracking-wider ${
            isStreaming
              ? "bg-red-650/20 hover:bg-red-650/30 text-red-400 border-red-600/40"
              : "bg-blue-600/10 hover:bg-blue-600/20 text-blue-300 border-blue-500/40 shadow-sm"
          }`}
          id="btn-stream-p2p"
        >
          {isStreaming ? (
            <>
              <Square className="w-3.5 h-3.5 fill-red-400/20" />
              <span>PAUSE STREAM</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-blue-300/20" />
              <span>START OPTICAL STREAM</span>
            </>
          )}
        </button>
      </div>

      {/* Tabs config (File / Chat) */}
      <div className="space-y-3 shrink-0 bg-[#0a0b10]/40 p-3.5 border border-[#2d313d] rounded-xl">
        <div className="flex bg-[#0a0b10] p-0.5 rounded-md border border-[#2d313d]">
          <button
            onClick={() => setActiveTab("file")}
            className={`flex-1 py-1 font-mono text-[11px] font-bold rounded transition ${
              activeTab === "file" ? "bg-[#2d313d] text-white shadow" : "text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <File className="w-3.5 h-3.5" />
            <span>File Link</span>
          </button>
          <button
            onClick={() => setActiveTab("chat")}
            className={`flex-1 py-1 font-mono text-[11px] font-bold rounded transition ${
              activeTab === "chat" ? "bg-[#2d313d] text-white shadow" : "text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Optical Chat</span>
          </button>
        </div>

        {activeTab === "file" ? (
          <div
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            className="border border-dashed border-[#2d313d] hover:border-blue-500/50 rounded-md p-3 text-center cursor-pointer transition-colors group bg-black/10"
          >
            <p className="text-[10px] font-mono text-neutral-400 group-hover:text-blue-400 transition-colors">
              Drag & drop small file assets to transform
            </p>
            <p className="text-[10px] text-neutral-500 font-mono mt-1">
              Currently Loaded: <span className="text-amber-500 font-semibold">{selectedFile.name}</span> ({selectedFile.size} B)
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            <textarea
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              className="w-full bg-[#0a0b10] border border-[#2d313d] text-neutral-200 rounded p-2 text-xs font-mono focus:outline-none focus:border-[#3a3f4d] resize-none h-14"
              placeholder="Write secure optical text..."
            />
          </div>
        )}

        {/* Fine Tuning Panel */}
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#2d313d]/60">
          <div>
            <label className="block text-[9px] font-mono text-neutral-400 mb-1 uppercase tracking-wider">
              STREAM SPEED: {fps} FPS
            </label>
            <input
              type="range"
              min="1"
              max="24"
              value={fps}
              onChange={(e) => setFps(parseInt(e.target.value))}
              className="w-full h-1 bg-[#0a0b10] rounded appearance-none cursor-pointer accent-blue-500"
            />
          </div>
          <div>
            <label className="block text-[9px] font-mono text-neutral-400 mb-1 uppercase tracking-wider">
              LINK DENSITY: {chunkSize} B
            </label>
            <input
              type="range"
              min="32"
              max="256"
              step="16"
              value={chunkSize}
              onChange={(e) => setChunkSize(parseInt(e.target.value))}
              className="w-full h-1 bg-[#0a0b10] rounded appearance-none cursor-pointer accent-blue-500"
            />
          </div>
        </div>

        {/* Mode Selector Option */}
        <div className="flex items-center justify-between text-xs pt-1 border-t border-[#2d313d]/30">
          <span className="font-mono text-neutral-500 text-[10px] uppercase">Frame Mode</span>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setMode("qr");
                onLog("Medium set to High-Density QR Stream.", "INFO");
              }}
              className={`px-2 py-1 text-[9px] font-mono rounded border transition uppercase ${
                mode === "qr" ? "bg-blue-600/10 text-blue-300 border-blue-500/40" : "bg-[#0a0b10] text-neutral-500 border-[#2d313d]"
              }`}
            >
              QR Code
            </button>
            <button
              onClick={() => {
                setMode("matrix");
                onLog("Medium set to Experimental Custom Bit Matrix.", "WARN");
              }}
              className={`px-2 py-1 text-[9px] font-mono rounded border transition uppercase ${
                mode === "matrix" ? "bg-blue-600/10 text-blue-300 border-blue-500/40" : "bg-[#0a0b10] text-neutral-500 border-[#2d313d]"
              }`}
            >
              Bit-Matrix
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
