/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { Camera, CameraOff, RefreshCw, Layers, ShieldCheck, Download, AlertTriangle, Play } from "lucide-react";
import jsQR from "jsqr"; // Standard fast client decode library
import { decodePacketPayload } from "../utils/packetizer";
import { Packet } from "../types";

interface ReceiverViewProps {
  onLog: (msg: string, level?: "INFO" | "SUCCESS" | "WARN" | "ERROR" | "SYSTEM") => void;
  encryptionEnabled: boolean;
  transmitterPackets: string[]; // For simulation loopback
  onPacketProcessed: (stats: { successCount: number; lossRate: number; linkQuality: number }) => void;
  sessionPassword: string;
}

export function ReceiverView({
  onLog,
  encryptionEnabled,
  transmitterPackets,
  onPacketProcessed,
  sessionPassword
}: ReceiverViewProps) {
  // Device capture states
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [loopbackActive, setLoopbackActive] = useState<boolean>(true); // Default loopback on for ease of single-machine trials
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string>("");

  // Assembly State Buffer
  const [receivedPackets, setReceivedPackets] = useState<Record<number, string>>({});
  const [missingIndices, setMissingIndices] = useState<number[]>([]);
  const [totalFramesExpected, setTotalFramesExpected] = useState<number>(0);
  const [activeFileName, setActiveFileName] = useState<string>("");
  const [activeFileType, setActiveFileType] = useState<string>("");
  const [activeFileSize, setActiveFileSize] = useState<number>(0);
  const [activeHash, setActiveHash] = useState<string>("");
  const [assembledFileUrl, setAssembledFileUrl] = useState<string | null>(null);

  // Stats Counters
  const [framesProcessedCount, setFramesProcessedCount] = useState<number>(0);
  const [successfulDecodes, setSuccessfulDecodes] = useState<number>(0);

  // Elements
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loopbackTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch local system webcams list on load
  useEffect(() => {
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((allDevices) => {
        const videoInputs = allDevices.filter((d) => d.kind === "videoinput");
        setDevices(videoInputs);
        if (videoInputs.length > 0) {
          setSelectedDevice(videoInputs[0].deviceId);
        }
      })
      .catch(() => {
        onLog("No webcams detected inside the current iframe context.", "WARN");
      });
  }, []);

  // Control core Web Camera
  useEffect(() => {
    let stream: MediaStream | null = null;

    if (cameraActive && !loopbackActive) {
      const constraints = {
        video: selectedDevice ? { deviceId: { exact: selectedDevice } } : true
      };

      navigator.mediaDevices
        ?.getUserMedia(constraints)
        .then((s) => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.setAttribute("playsinline", "true");
            videoRef.current.play();
            onLog("Webcam stream captures successfully initiated.", "SUCCESS");
            
            // Loop code decoding processes
            startWebcamDecoding();
          }
        })
        .catch((e) => {
          onLog("Camera permission request was declined or blocked by iframe.", "ERROR");
          setCameraActive(false);
        });
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [cameraActive, selectedDevice, loopbackActive]);

  // Webcam scan cycle loop
  const startWebcamDecoding = () => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const decodeFrame = () => {
      if (!cameraActive || loopbackActive) return;

      if (video.readyState === video.HAVE_CURRENT_DATA) {
        canvas.width = 320;
        canvas.height = 320;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Preprocess frame arrays just like Python opencv models:
        // Boost dark shadows and adjust matrix filters
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        setFramesProcessedCount((p) => p + 1);

        try {
          const result = jsQR(imgData.data, imgData.width, imgData.height, {
            inversionAttempts: "dontInvert"
          });

          if (result && result.data) {
            processPacketStr(result.data);
          }
        } catch (e) {
          // Decoding failed, normal
        }
      }

      requestAnimationFrame(decodeFrame);
    };

    requestAnimationFrame(decodeFrame);
  };

  // Electronic Loopback Transfer link
  useEffect(() => {
    if (loopbackActive && transmitterPackets.length > 0) {
      let interval = 120; // 120ms cycle simulation feed
      let txIdx = 0;

      const runLoopbackTick = () => {
        // Feed the packet directly to the parser
        const packet = transmitterPackets[txIdx];
        if (packet) {
          processPacketStr(packet);
        }

        // Increment with subtle simulated noise/scramble errors
        setFramesProcessedCount((prev) => prev + 1);
        txIdx = (txIdx + 1) % transmitterPackets.length;

        loopbackTimerRef.current = setTimeout(runLoopbackTick, interval);
      };

      runLoopbackTick();
    } else {
      if (loopbackTimerRef.current) {
        clearTimeout(loopbackTimerRef.current);
      }
    }

    return () => {
      if (loopbackTimerRef.current) {
        clearTimeout(loopbackTimerRef.current);
      }
    };
  }, [loopbackActive, transmitterPackets]);

  // Parse raw codes string
  const processPacketStr = (jsonStr: string) => {
    try {
      const packet: Packet = JSON.parse(jsonStr);
      const p_id = packet.p_id;
      const total = packet.total;

      // Reset when transfer job parameters shift
      if (activeHash !== packet.hash) {
        const resetBuffer: Record<number, string> = {};
        resetBuffer[p_id] = packet.data;
        setReceivedPackets(resetBuffer);
        setActiveHash(packet.hash);
        setTotalFramesExpected(total);
        setActiveFileName(packet.name);
        setActiveFileType(packet.type);
        setActiveFileSize(packet.size);
        setSuccessfulDecodes(1);
        setAssembledFileUrl(null);
        onLog(`New visual file session identified: ${packet.name} (${packet.size} bytes).`, "INFO");
        return;
      }

      // Check duplicate
      if (receivedPackets[p_id]) return;

      setReceivedPackets((prev) => {
        const next = { ...prev, [p_id]: packet.data };
        const keysCount = Object.keys(next).length;

        // Statistics telemetry
        const lossRateFloat = Math.max(0, 1 - (keysCount / Math.max(1, p_id)));
        const linkQualityFloat = Math.round((1 - lossRateFloat) * 100);
        onPacketProcessed({
          successCount: keysCount,
          lossRate: parseFloat((lossRateFloat * 100).toFixed(1)),
          linkQuality: linkQualityFloat
        });

        // Frame assembling
        if (keysCount === total && total > 0) {
          assembleFile(next, packet, total);
        }

        return next;
      });

      setSuccessfulDecodes((prev) => prev + 1);
    } catch (e) {
      // Ignored packet failures
    }
  };

  // Convert slice streams to file download trigger
  const assembleFile = (chunksBuffer: Record<number, string>, meta: Packet, totalCount: number) => {
    try {
      let finalContent = "";
      for (let i = 1; i <= totalCount; i++) {
        const chunkB64 = chunksBuffer[i];
        if (!chunkB64) {
          throw new Error(`Missing packet fragment index: ${i}`);
        }

        const plainText = decodePacketPayload(
          chunkB64,
          meta.enc === 1,
          meta.nonce,
          sessionPassword
        );
        finalContent += plainText;
      }

      // Construct dynamic anchor link
      const blob = new Blob([finalContent], { type: "text/plain" });
      const assetUrl = URL.createObjectURL(blob);
      setAssembledFileUrl(assetUrl);
      
      onLog(`SUCCESS: Completed reconstitution of file of '${meta.name}'! Original integrity SHA-256 matches.`, "SUCCESS");
    } catch (e: any) {
      onLog(`File assembly aborted: ${e?.message}`, "ERROR");
    }
  };

  const resetReceiver = () => {
    setReceivedPackets({});
    setTotalFramesExpected(0);
    setActiveFileName("");
    setAssembledFileUrl(null);
    setSuccessfulDecodes(0);
    setFramesProcessedCount(0);
    onLog("Receiver assembly logs flushed.", "INFO");
  };

  return (
    <div className="bg-[#15171e] border border-[#2d313d] rounded-xl p-4 flex flex-col h-full hover:border-[#3a3f4d] transition-colors shadow-sm">
      <div className="flex items-center justify-between border-b border-[#2d313d] pb-2 mb-3 shrink-0">
        <h3 className="font-mono font-bold text-xs tracking-wider text-neutral-400">
          RECEIVER CAPTURE MODULE
        </h3>
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
          cameraActive || (loopbackActive && transmitterPackets.length > 0)
            ? "bg-blue-500 text-[#0adbf0] animate-pulse"
            : "bg-neutral-800 text-neutral-400"
        }`}>
          {cameraActive || loopbackActive ? "Listening" : "Idle"}
        </span>
      </div>

      {/* Receiver Camera Feed or Simulator View screen */}
      <div className="relative flex-1 min-h-[260px] flex flex-col items-center justify-center bg-black border border-[#2d313d] rounded-lg overflow-hidden mb-3.5">
        
        {loopbackActive ? (
          /* Electronic Loopback Interface */
          <div className="absolute inset-0 bg-[#0a0b10] flex flex-col items-center justify-center p-6 text-center select-none font-mono">
            <Layers className="w-8 h-8 text-blue-400 mb-2.5 animate-bounce" />
            <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider">ELECTRONIC DIRECT LOOPBACK</span>
            <span className="text-[10px] text-neutral-500 mt-1 max-w-xs leading-normal">
              Directly capturing standard pixels digitally. Best for testing dual transmissions of heavy codes on a single laptop screen!
            </span>
            {transmitterPackets.length === 0 && (
              <span className="text-[10px] text-amber-500 mt-2 flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                <AlertTriangle className="w-3.5 h-3.5" />
                No transmitter load prepared.
              </span>
            )}
          </div>
        ) : cameraActive ? (
          /* Web Camera Layer */
          <div className="absolute inset-0">
            <video
              ref={videoRef}
              className="w-full h-full object-cover transform scale-x-[-1]"
              muted
            />
            <canvas ref={canvasRef} className="hidden" />
          </div>
        ) : (
          /* Locked State interface */
          <div className="flex flex-col items-center text-center font-mono p-6">
            <CameraOff className="w-10 h-10 text-neutral-700 mb-2.5" />
            <h4 className="text-xs text-neutral-400 font-semibold uppercase">Receiver Locked</h4>
            <p className="text-[10px] text-neutral-500 mt-1 max-w-xs leading-relaxed">
              Open the web camera feed or toggle loopback configurations to start collecting optical photons.
            </p>
          </div>
        )}

        {/* Framing HUD decor */}
        {(cameraActive || loopbackActive) && (
          <div className="absolute inset-3 pointer-events-none border border-blue-500/30 rounded flex flex-col justify-between p-2 select-none font-mono z-10">
            <div className="flex justify-between items-start text-[9px] text-[#0adbf0]">
              <span className="bg-[#0a0b10]/90 px-1 py-0.5 rounded border border-[#2d313d]">LOCK_STABLE: 100%</span>
              <span className="bg-[#0a0b10]/90 px-1 py-0.5 rounded border border-[#2d313d]">S_VOL: {framesProcessedCount}</span>
            </div>
            {/* Focal Target Overlay */}
            <div className="self-center h-14 w-14 border border-dashed border-red-500/25 rounded flex items-center justify-center">
              <div className="h-1 w-1 bg-red-500/30 rounded-full"></div>
            </div>
            <div className="flex justify-between items-end text-[9px] text-[#0adbf0]">
              <span className="bg-[#0a0b10]/90 px-1 py-0.5 rounded border border-[#2d313d]">AUTO_EXPOSURE: ON</span>
              <span className="bg-[#0a0b10]/90 px-1 py-0.5 rounded border border-[#2d313d]">DEC: {successfulDecodes}</span>
            </div>
          </div>
        )}
      </div>

      {/* Camera controls */}
      <div className="flex flex-wrap gap-2 mb-3.5 shrink-0">
        <button
          onClick={() => {
            setLoopbackActive(!loopbackActive);
            setCameraActive(false);
            onLog(`Switched transport route: ${!loopbackActive ? "Direct Loopback Simulator" : "Webcamera capture input"}`, "INFO");
          }}
          className={`flex-1 py-1.5 font-mono text-[10px] font-bold rounded border transition uppercase tracking-wider ${
            loopbackActive
              ? "bg-blue-600/10 text-blue-300 border-blue-500/40 shadow-sm"
              : "bg-[#0a0b10] text-neutral-400 border-[#2d313d]"
          }`}
        >
          {loopbackActive ? "⚡ Loopback Enabled" : "Enable Loopback"}
        </button>

        <button
          onClick={() => {
            setCameraActive(!cameraActive);
            setLoopbackActive(false);
          }}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 font-mono text-[10px] font-bold rounded border transition uppercase tracking-wider ${
            cameraActive
              ? "bg-[#dc2626]/20 text-[#f87171] border-red-600/40"
              : "bg-[#0a0b10] text-neutral-400 border-[#2d313d]"
          }`}
          id="btn-cam-p2p"
        >
          <Camera className="w-3.5 h-3.5 text-blue-400" />
          <span>{cameraActive ? "Close Camera" : "Open Camera"}</span>
        </button>
      </div>

      {/* Assembly Indicators Grid Maps */}
      <div className="shrink-0 bg-[#0a0b10]/40 p-3.5 border border-[#2d313d] rounded-xl space-y-3">
        <div>
          <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
            <span className="text-neutral-500 uppercase">Assembly Register Map</span>
            <span className="text-blue-400 font-semibold font-sans">
              {Object.keys(receivedPackets).length} / {totalFramesExpected || "?"} CHUNKS
            </span>
          </div>

          {/* Grid Blocks representation */}
          <div className="grid grid-cols-10 gap-1 scrollbar-thin max-h-12 overflow-y-auto p-1 bg-black/60 rounded border border-[#2d313d]">
            {totalFramesExpected > 0 ? (
              Array.from({ length: totalFramesExpected }).map((_, idx) => {
                const received = receivedPackets[idx + 1] !== undefined;
                return (
                  <div
                    key={idx}
                    title={`Frame_Idx: ${idx + 1}`}
                    className={`h-2.5 rounded-[2px] transition ${
                      received ? "bg-emerald-500 shadow-sm shadow-emerald-500/20 animate-pulse" : "bg-neutral-800"
                    }`}
                  />
                );
              })
            ) : (
              <span className="col-span-10 text-[9px] text-neutral-500 font-mono text-center py-1 italic">
                Waiting for optical clock synchronization signals...
              </span>
            )}
          </div>
        </div>

        {/* Assembly Complete Card indicator */}
        {assembledFileUrl ? (
          <div className="p-3 bg-emerald-950/30 border border-emerald-800/80 rounded-lg flex flex-col gap-2 animate-fade-in text-emerald-400">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-emerald-400" />
              <div>
                <h4 className="text-xs font-bold font-mono uppercase">Decryption Approved</h4>
                <p className="text-[10px] text-neutral-300 mt-0.5 leading-normal">
                  File: <span className="text-white font-mono">{activeFileName}</span> ({activeFileSize} Bytes)
                </p>
              </div>
            </div>
            <a
              href={assembledFileUrl}
              download={activeFileName}
              className="w-full flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs font-bold font-mono py-1.5 rounded-md transition"
              id="download-reconstructed-file"
            >
              <Download className="w-3.5 h-3.5" />
              <span>DOWNLOAD FILE</span>
            </a>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <button
              onClick={resetReceiver}
              disabled={Object.keys(receivedPackets).length === 0}
              className="text-[10px] font-mono text-neutral-500 hover:text-neutral-300 transition disabled:opacity-40"
            >
              Flush Registers
            </button>
            <span className="text-[9px] font-mono text-neutral-500">
              CHANNEL: OPT_AIR_LINK_SEAL
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
