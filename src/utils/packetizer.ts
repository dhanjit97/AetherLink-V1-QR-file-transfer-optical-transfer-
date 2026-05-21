/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Packet } from "../types";

/**
 * Calculates a simple checksum of a string payload (SHA-256 equivalent mock or rapid custom hashes).
 */
export async function computeSHA256(message: string): Promise<string> {
  try {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch (e) {
    // Fallback simple checksum
    let hash = 0;
    for (let i = 0; i < message.length; i++) {
      const char = message.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(16).padEnd(16, "f");
  }
}

/**
 * Compiles a list of serializable JSON string packets from raw string source inputs.
 */
export async function packetizeString(
  content: string,
  filename: string,
  filetype: string,
  chunkSize: number = 120, // Characters per packet payload to keep QR size density small
  encrypt: boolean = false,
  password: string = ""
): Promise<string[]> {
  const fileHash = await computeSHA256(content);
  const totalLength = content.length;
  const numChunks = Math.ceil(totalLength / chunkSize);
  const packets: string[] = [];

  for (let i = 0; i < numChunks; i++) {
    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, totalLength);
    const slice = content.slice(start, end);

    // Apply mock Base64 encoding + optional encryption wrapping
    let finalPayload = slice;
    let nonce = "";

    if (encrypt) {
      // Simulate encryption by cipher scrambling with the password
      const xorPayload = xorScramble(slice, password);
      finalPayload = btoa(unescape(encodeURIComponent(xorPayload)));
      nonce = btoa(Math.random().toString(36).slice(2, 14));
    } else {
      finalPayload = btoa(unescape(encodeURIComponent(slice)));
    }

    const packetObj: Packet = {
      p_id: i + 1,
      total: numChunks,
      name: filename,
      type: filetype,
      size: totalLength,
      hash: fileHash,
      ts: parseFloat((Date.now() / 1000).toFixed(3)),
      enc: encrypt ? 1 : 0,
      nonce: nonce,
      data: finalPayload,
    };

    packets.push(JSON.stringify(packetObj));
  }

  return packets;
}

/**
 * Helper: simple XOR cipher for visual simulation in standard web offline models.
 */
export function xorScramble(data: string, key: string): string {
  if (!key) return data;
  let result = "";
  for (let i = 0; i < data.length; i++) {
    result += String.fromCharCode(
      data.charCodeAt(i) ^ key.charCodeAt(i % key.length)
    );
  }
  return result;
}

/**
 * Parses a base64 encoded payload and decodes it back to UTF-8 plaintext.
 */
export function decodePacketPayload(
  base64Data: string,
  encrypt: boolean,
  nonce: string,
  password: string
): string {
  try {
    const rawPlaintext = decodeURIComponent(escape(atob(base64Data)));
    if (encrypt && password) {
      return xorScramble(rawPlaintext, password);
    }
    return rawPlaintext;
  } catch (e) {
    return "[Corrupted Data Block]";
  }
}
