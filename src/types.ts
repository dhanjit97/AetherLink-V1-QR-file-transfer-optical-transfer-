/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Packet {
  p_id: number;
  total: number;
  name: string;
  type: string;
  size: number;
  hash: string;
  ts: number;
  enc: number;
  nonce: string;
  data: string;
}

export interface FileItem {
  name: string;
  size: number;
  type: string;
  content: string; // base64 or plaintext
  path?: string;
}

export interface DirectMessage {
  id: string;
  sender: "self" | "peer";
  text: string;
  timestamp: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: "INFO" | "SUCCESS" | "WARN" | "ERROR" | "SYSTEM";
  message: string;
}

export interface TelemetryStats {
  framesProcessed: number;
  successfulDecodes: number;
  currentFps: number;
  packetLoss: number;
  bitrate: number; // bps
  signalQuality: number; // 0-100
  activeFileTransfer?: {
    name: string;
    totalPackets: number;
    receivedPackets: number;
    size: number;
    speedKbps: number;
    progress: number;
  };
}

export interface PythonFileNode {
  name: string;
  path: string;
  type: "file" | "directory";
  children?: PythonFileNode[];
  description?: string;
  code?: string;
}
