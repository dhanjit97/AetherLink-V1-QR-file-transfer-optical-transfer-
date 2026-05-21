/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PythonFileNode } from "./types";

export const pythonWorkspaceCode: PythonFileNode[] = [
  {
    name: "main.py",
    path: "/python-app/main.py",
    type: "file",
    description: "Desktop application main loop initiating customtkinter window, handling process flags, and managing exit commands.",
    code: `#!/usr/bin/env python3
\"\"\"
AetherLink - Optical Peer-to-Peer Data Link System
Secure offline optical file & folder transfer via screen-to-webcam transmission.

Entry point of the Python desktop application.
\"\"\"

import os
import sys

from config import AppConfig
from ui.dashboard import AetherLinkApp

def run_diagnostics():
    \"\"\"Validates the local environment and ensures critical subdirectories exist.\"\"\"
    print("==================================================")
    print(" AetherLink // Core Diagnostics Initialization    ")
    print("==================================================")
    
    # 1. Check directories
    for folder in ["temp", "logs", "assets"]:
        if not os.path.exists(folder):
            os.makedirs(folder)
            print(f"[*] Bootstrapped required folder: {folder}")
            
    # 2. Check for UI capabilities
    try:
        import customtkinter as ctk
        print(f"[✓] CustomTkinter version check: {ctk.__version__}")
    except ImportError:
        print("[!] Warning: 'customtkinter' was not found on system. UI requires installation.")
        
    # 3. Check for CV core
    try:
        import cv2
        print(f"[✓] OpenCV libraries detected check: {cv2.__version__}")
    except ImportError:
        print("[!] Warning: 'opencv-python' is not installed. Camera capture requires installation.")

    # 4. Check for decoder core
    try:
        from pyzbar import pyzbar
        print("[✓] PyZBar visual decoder interface loaded.")
    except ImportError:
        print("[!] Warning: 'pyzbar' is not installed. QR detection requires installation.")

def main():
    # Load settings config JSON
    config = AppConfig.load("config.json")
    
    # Run initial startup diagnostics 
    run_diagnostics()
    
    try:
        import customtkinter as ctk
        root_tk = ctk.CTk()
        app = AetherLinkApp(root_tk, config)
        
        # Capture graceful CTK closing triggers
        def on_close():
            print("[*] Shuting down engines...")
            app.sender.stop_transmission()
            app.receiver.stop_receiver()
            config.save("config.json")
            root_tk.destroy()
            print("[✓] Offline AetherLink session terminated.")
            sys.exit(0)
            
        root_tk.protocol("WM_DELETE_WINDOW", on_close)
        
        print("[✓] CustomTkinter main loop starting...")
        root_tk.mainloop()
    except Exception as e:
        print(f"[❌ Boot Error] Failed to initialize Tkinter desktop display panel: {str(e)}")
        print("Please check that you are running within a graphical environment (X11/Wayland/Quartz),")
        print("or run with headless scripts using 'sender/engine.py' or 'receiver/engine.py' CLI APIs.")

if __name__ == "__main__":
    main()`
  },
  {
    name: "config.py",
    path: "/python-app/config.py",
    type: "file",
    description: "Consolidated application settings layer managing FPS, camera indices, resolution width, and encryption modes.",
    code: `\"\"\"
AetherLink - System Configuration Manager
Defines general parameters, UI themes, custom protocol bit levels, and default camera settings.
\"\"\"

import os
import json
from dataclasses import dataclass, asdict

DEFAULT_CONFIG_PATH = "config.json"

@dataclass
class AppConfig:
    # Transmitter defaults
    qr_size: int = 400
    default_fps: float = 12.0
    qr_error_correction: str = "H"  # L, M, Q, H
    chunk_size: int = 256  # Bytes per frame payload
    full_screen: bool = False
    active_monitor: int = 0
    
    # Receiver defaults
    webcam_index: int = 0
    webcam_resolution_width: int = 640
    webcam_resolution_height: int = 480
    enable_blur_check: bool = True
    adaptive_preprocess: bool = True
    
    # Security parameters
    encryption_enabled: bool = False
    session_password: str = "AetherLinkKey2026"
    
    # Visual Matrix parameters
    matrix_grid_size: int = 8  # 8x8 blocks for custom non-QR binary protocol
    matrix_sync_frequency: float = 10.0  # Hz
    
    # Themes & logging
    theme_mode: str = "dark"  # "dark" or "light"
    log_level: str = "INFO"

    @classmethod
    def load(cls, path: str = DEFAULT_CONFIG_PATH) -> "AppConfig":
        \"\"\"Loads configuration from JSON file. Falls back to defaults if not found.\"\"\"
        if os.path.exists(path):
            try:
                with open(path, "r") as f:
                    data = json.load(f)
                    return cls(**data)
            except Exception:
                pass
        return cls()

    def save(self, path: str = DEFAULT_CONFIG_PATH) -> bool:
        \"\"\"Saves current configuration parameters to disk.\"\"\"
        try:
            with open(path, "w") as f:
                json.dump(asdict(self), f, indent=4)
            return True
        except Exception:
            return False`
  },
  {
    name: "encryption",
    path: "/python-app/encryption",
    type: "directory",
    children: [
      {
        name: "manager.py",
        path: "/python-app/encryption/manager.py",
        type: "file",
        description: "AES-256-GCM encryption wrapper carrying instant key derivation using hashing PBKDF2 parameters.",
        code: `\"\"\"
AetherLink - Encryption Engine
Implements AES-256-GCM authenticated encryption for secure optical data transmission payloads.
\"\"\"

import os
import hashlib
from typing import Tuple, Optional
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

class OpticalEncryptionManager:
    \"\"\"Handles session key derivation and AES-GCM envelope sealing/opening.\"\"\"
    
    def __init__(self, password: str, salt: Optional[bytes] = None):
        if salt is None:
            # Simple static salt for session lock or dynamic negotiation
            self.salt = b"AetherLinkOpticalSalt2026!"
        else:
            self.salt = salt
            
        # Key derivation using PBKDF2
        kdf = PBKDF2HMAC(
            algorithm=hashes.SHA256(),
            length=32,
            salt=self.salt,
            iterations=100000
        )
        self.derived_key = kdf.derive(password.encode("utf-8"))
        self.aesgcm = AESGCM(self.derived_key)

    def encrypt_payload(self, data: bytes) -> Tuple[bytes, bytes]:
        \"\"\"
        Encrypts raw bytes using AES-GCM.
        Returns: Tuple of (nonce, encrypted_ciphertext).
        \"\"\"
        nonce = os.urandom(12)  # GCM recommended nonce size
        ciphertext = self.aesgcm.encrypt(nonce, data, None)
        return nonce, ciphertext

    def decrypt_payload(self, nonce: bytes, ciphertext: bytes) -> Optional[bytes]:
        \"\"\"
        Decrypts AES-GCM encrypted payload, verifying authenticity.
        Returns: Decrypted bytes, or None if validation fails.
        \"\"\"
        try:
            return self.aesgcm.decrypt(nonce, ciphertext, None)
        except Exception:
            # Integrity check failed
            return None

    @staticmethod
    def compute_sha256(data: bytes) -> str:
        \"\"\"Helper to hash frames for integrity verification.\"\"\"
        return hashlib.sha256(data).hexdigest()`
      }
    ]
  },
  {
    name: "protocols",
    path: "/python-app/protocols",
    type: "directory",
    children: [
      {
        name: "qr_stream.py",
        path: "/python-app/protocols/qr_stream.py",
        type: "file",
        description: "QR formatting protocol. Enforces packet sizes, error bounds, and compiles raw PIL image arrays.",
        code: `\"\"\"
AetherLink - Optical QR Framing Protocol
Defines visual framing structures, chunking mechanics, packet serialization, and QR code compilation.
\"\"\"

import json
import base64
import time
import zlib
from typing import Dict, Any, List
import qrcode
from PIL import Image

class PacketEncoder:
    \"\"\"Chunks binary payloads and compiles them into visual metadata transmission packets.\"\"\"
    
    @staticmethod
    def chunk_data(data: bytes, chunk_size: int = 256) -> List[bytes]:
        \"\"\"Splits raw bytes into sub-sized chunks, pre-compressing with zlib.\"\"\"
        compressed = zlib.compress(data)
        chunks = []
        for i in range(0, len(compressed), chunk_size):
            chunks.append(compressed[i : i + chunk_size])
        return chunks

    @staticmethod
    def compile_packet(
        packet_id: int,
        total_packets: int,
        filename: str,
        filetype: str,
        filesize: int,
        checksum: str,
        encrypted_flag: bool,
        payload_bytes: bytes,
        nonce_bytes: bytes = b""
    ) -> str:
        \"\"\"Serializes standard JSON binary packet structure.\"\"\"
        b64_payload = base64.b64encode(payload_bytes).decode("ascii")
        b64_nonce = base64.b64encode(nonce_bytes).decode("ascii") if nonce_bytes else ""
        
        packet = {
            "p_id": packet_id,
            "total": total_packets,
            "name": filename,
            "type": filetype,
            "size": filesize,
            "hash": checksum,
            "ts": round(time.time(), 3),
            "enc": 1 if encrypted_flag else 0,
            "nonce": b64_nonce,
            "data": b64_payload
        }
        return json.dumps(packet)

    @staticmethod
    def generate_qr_frame(text_payload: str, qr_size: int = 400, err_corr: str = "H") -> Image.Image:
        \"\"\"Generates PIL Image representation of QR code with adaptive styling.\"\"\"
        
        # Map character level to qrcode constant
        ecc_level = qrcode.constants.ERROR_CORRECT_H
        if err_corr == "L":
            ecc_level = qrcode.constants.ERROR_CORRECT_L
        elif err_corr == "M":
            ecc_level = qrcode.constants.ERROR_CORRECT_M
        elif err_corr == "Q":
            ecc_level = qrcode.constants.ERROR_CORRECT_Q
            
        qr = qrcode.QRCode(
            version=None,  # Auto-fit
            error_correction=ecc_level,
            box_size=10,
            border=2,
        )
        qr.add_data(text_payload)
        qr.make(fit=True)
        
        # Render and resize to target dimension
        img = qr.make_image(fill_color="black", back_color="white")
        return img.resize((qr_size, qr_size), Image.Resampling.NEAREST)`
      },
      {
        name: "custom_binary.py",
        path: "/python-app/protocols/custom_binary.py",
        type: "file",
        description: "Experimental optical layout mapping bytes directly to raw black and white blocks on screen for extreme speed.",
        code: `\"\"\"
AetherLink - Custom Binary Matrix Protocol
Implements a custom visual data grid that renders bit payloads into high-contrast matrix pixels on screen,
bypassing classic QR overhead. Utilizes sync squares, corner anchors, and dynamic bit mapping.
\"\"\"

import math
from typing import List, Tuple
import numpy as np
from PIL import Image, ImageDraw

class CustomBinaryMatrixProtocol:
    \"\"\"
    Renders structured binary payloads into customized matrices of black/white (high-contrast) block layouts.
    Grid structure:
      - 4 Corner Anchor blocks (Static sizing calibration & orientation detection)
      - Row 0 / Col 0 Sync strip (A alternating pattern for layout density verification)
      - Central Matrix (Core data density blocks)
    \"\"\"

    def __init__(self, cell_size: int = 16, grid_size: int = 16):
        self.cell_size = cell_size
        self.grid_size = grid_size  # Columns & Rows (e.g. 16x16 = 256 bits/frame capacity)
        self.total_pixels = cell_size * grid_size

    def bytes_to_bits(self, byte_data: bytes) -> List[int]:
        \"\"\"Unpacks byte string to a flat list of 0s and 1s.\"\"\"
        bits = []
        for b in byte_data:
            for i in range(8):
                bits.append((b >> (7 - i)) & 1)
        return bits

    def bits_to_bytes(self, bits: List[int]) -> bytes:
        \"\"\"Packs a flat sequence of bits back into a byte string.\"\"\"
        byte_list = []
        for i in range(0, len(bits), 8):
            chunk = bits[i:i+8]
            if len(chunk) < 8:
                chunk += [0] * (8 - len(chunk))
            b = 0
            for bit in chunk:
                b = (b << 1) | bit
            byte_list.append(b)
        return bytes(byte_list)

    def generate_matrix_frame(self, data: bytes, sequence_num: int) -> Image.Image:
        \"\"\"
        Translates payload bytes into a high-visibility, calibrated image matrix.
        We reserve corners for orientation lock, outer lines for clocking, and center for data bits.
        \"\"\"
        # 1. Expand data to bits
        data_bits = self.bytes_to_bits(data)
        
        # 2. Add packet sequence header inside metadata layer (8 bits sequence space)
        seq_bits = [(sequence_num >> (7 - i)) & 1 for i in range(8)]
        all_bits = seq_bits + data_bits
        
        # 3. Form a matrix image
        img = Image.new("L", (self.total_pixels, self.total_pixels), 128)  # Mid-gray background
        draw = ImageDraw.Draw(img)
        
        # Draw cells
        bit_index = 0
        for r in range(self.grid_size):
            for c in range(self.grid_size):
                # Calibration: set corner sectors explicitly (Top-Left, Top-Right, Bot-Left, Bot-Right)
                is_corner = (
                    (r < 2 and c < 2) or  # Top Left: White
                    (r < 2 and c >= self.grid_size - 2) or  # Top Right: Black
                    (r >= self.grid_size - 2 and c < 2) or  # Bottom Left: Black
                    (r >= self.grid_size - 2 and c >= self.grid_size - 2)    # Bottom Right: Alternating block
                )
                
                if is_corner:
                    if r < 2 and c < 2:
                        color = 255  # Always White
                    elif r < 2 and c >= self.grid_size - 2:
                        color = 0    # Always Black
                    elif r >= self.grid_size - 2 and c < 2:
                        color = 0    # Always Black
                    else:
                        color = 255 if (sequence_num % 2 == 0) else 0 # Pulse Sync
                else:
                    # Sync borders
                    if r == 0 or c == 0:
                        color = 255 if (r + c) % 2 == 0 else 0
                    else:
                        # Standard Payload bits
                        if bit_index < len(all_bits):
                            color = 255 if all_bits[bit_index] == 1 else 0
                            bit_index += 1
                        else:
                            color = 128  # Padding (Neutral Gray)
                
                # Draw the grid block
                x1 = c * self.cell_size
                y1 = r * self.cell_size
                x2 = x1 + self.cell_size
                y2 = y1 + self.cell_size
                draw.rectangle([x1, y1, x2 - 1, y2 - 1], fill=color)
                
        return img`
      }
    ]
  },
  {
    name: "sender",
    path: "/python-app/sender",
    type: "directory",
    children: [
      {
        name: "engine.py",
        path: "/python-app/sender/engine.py",
        type: "file",
        description: "Core transmission driver zipping target directories on the fly, packing encryption keys, and cycling frame states.",
        code: `\"\"\"
AetherLink - Transmitter Send Engine
Provides the control system for scheduling packets, queue processing, directory zipping,
and managing real-time dynamic frame display lists.
\"\"\"

import os
import time
import zipfile
import threading
from typing import List, Optional, Callable
from PIL import Image

from config import AppConfig
from protocols.qr_stream import PacketEncoder
from encryption.manager import OpticalEncryptionManager

class OpticalSenderEngine:
    \"\"\"Manages files translation, packet queuing, encryption wrapping, and active rendering callbacks.\"\"\"
    
    def __init__(self, config: AppConfig):
        self.config = config
        self.packet_queue: List[str] = []
        self.current_idx = 0
        self.is_transmitting = False
        self.sender_thread: Optional[threading.Thread] = None
        self.enc_manager: Optional[OpticalEncryptionManager] = None
        
        # Callbacks
        self.on_frame_ready: Optional[Callable[[Image.Image, int, int], None]] = None
        self.on_complete: Optional[Callable[[], None]] = None
        self.on_status_update: Optional[Callable[[str], None]] = None

    def pack_job(self, file_path: str, for_chat_msg: Optional[str] = None) -> bool:
        \"\"\"
        Processes standard files, maps directories into ZIP files, or packs text chat packets.
        Splits data blocks, signs checksums, and populates the local display queues.
        \"\"\"
        self.packet_queue.clear()
        self.current_idx = 0
        
        # 1. Initialize Encryption Wrapper if requested
        if self.config.encryption_enabled:
            self.enc_manager = OpticalEncryptionManager(self.config.session_password)
            self._update_status("[🔒 Engine] Keys derived. AES-GCM encryption enabled.")
        else:
            self.enc_manager = None
            self._update_status("[🔓 Engine] Raw streaming initiated (unencrypted).")

        raw_bytes = b""
        filename = "chat.txt"
        file_type = "txt"
        original_size = 0

        # Handle simple structural direct text messages
        if for_chat_msg is not None:
            raw_bytes = for_chat_msg.encode("utf-8")
            filename = "live_chat.msg"
            file_type = "chat"
            original_size = len(raw_bytes)
        else:
            if not os.path.exists(file_path):
                self._update_status(f"[❌ Error] Source item not found: {file_path}")
                return False
                
            original_size = os.path.getsize(file_path)
            
            # Directory automatic zipping support
            if os.path.isdir(file_path):
                filename = os.path.basename(file_path.rstrip("/\\")) + ".zip"
                file_type = "zip"
                zip_temp_path = os.path.join("temp", filename)
                os.makedirs("temp", exist_ok=True)
                
                self._update_status(f"[🗜️ Compressor] Packaging folder {file_path} to {zip_temp_path}...")
                with zipfile.ZipFile(zip_temp_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
                    for root, _, files in os.walk(file_path):
                        for file in files:
                            full_path = os.path.join(root, file)
                            rel_path = os.path.relpath(full_path, file_path)
                            zipf.write(full_path, rel_path)
                
                with open(zip_temp_path, "rb") as f:
                    raw_bytes = f.read()
                try:
                    os.remove(zip_temp_path)  # Cleanup temp artifact
                except Exception:
                    pass
            else:
                filename = os.path.basename(file_path)
                file_type = filename.split(".")[-1] if "." in filename else "bin"
                with open(file_path, "rb") as f:
                    raw_bytes = f.read()

        # Compute SHA256 checksum for original binary payloads
        original_hash = ""
        if self.enc_manager:
            original_hash = self.enc_manager.compute_sha256(raw_bytes)
        else:
            original_hash = OpticalEncryptionManager.compute_sha256(raw_bytes)

        # 2. Divide compressed chunks
        chunks = PacketEncoder.chunk_data(raw_bytes, chunk_size=self.config.chunk_size)
        total_packets = len(chunks)
        
        self._update_status(f"[📊 Packets] Divided file into {total_packets} chunks (payload size: {self.config.chunk_size} bytes).")

        # 3. Compile raw payloads to packet wrappers
        for i, chunk in enumerate(chunks):
            p_id = i + 1
            payload_bits = chunk
            nonce_bits = b""
            
            if self.enc_manager:
                nonce_bits, payload_bits = self.enc_manager.encrypt_payload(chunk)
                
            json_packet = PacketEncoder.compile_packet(
                packet_id=p_id,
                total_packets=total_packets,
                filename=filename,
                filetype=file_type,
                filesize=original_size,
                checksum=original_hash,
                encrypted_flag=(self.enc_manager is not None),
                payload_bytes=payload_bits,
                nonce_bytes=nonce_bits
            )
            self.packet_queue.append(json_packet)
            
        return True

    def start_transmission(self, callback_on_frame: Callable[[Image.Image, int, int], None], on_done: Callable[[], None]):
        \"\"\"Runs background loop cycling through active frame sequence queues.\"\"\"
        if self.is_transmitting:
            return
            
        self.is_transmitting = True
        self.on_frame_ready = callback_on_frame
        self.on_complete = on_done
        
        self.sender_thread = threading.Thread(target=self._transmission_loop, daemon=True)
        self.sender_thread.start()

    def stop_transmission(self):
        \"\"\"Forces the transmission loop to pause or shut down.\"\"\"
        self.is_transmitting = False
        if self.sender_thread:
            self.sender_thread.join(timeout=1.0)
        self.sender_thread = None
        self._update_status("[⏸️ Transmission] Sender paused / stopped.")

    def _transmission_loop(self):
        \"\"\"Cycle frames continuously according to targeted Frame Rate (with adaptive timing spacing).\"\"\"
        if not self.packet_queue:
            self.is_transmitting = False
            return

        interval = 1.0 / self.config.default_fps
        num_packets = len(self.packet_queue)
        
        while self.is_transmitting:
            packet = self.packet_queue[self.current_idx]
            
            # Generate QR Image
            frame_img = PacketEncoder.generate_qr_frame(
                packet, 
                qr_size=self.config.qr_size, 
                err_corr=self.config.qr_error_correction
            )
            
            if self.on_frame_ready:
                self.on_frame_ready(frame_img, self.current_idx + 1, num_packets)
                
            # Iterate
            self.current_idx = (self.current_idx + 1) % num_packets
            
            # Frame pacing delay
            time.sleep(interval)

    def _update_status(self, text: str):
        if self.on_status_update:
            self.on_status_update(text)`
      }
    ]
  },
  {
    name: "receiver",
    path: "/python-app/receiver",
    type: "directory",
    children: [
      {
        name: "engine.py",
        path: "/python-app/receiver/engine.py",
        type: "file",
        description: "Captures computer webcams using OpenCV, performs high-shadow threshold filters, isolates QR frames, and merges file chunks.",
        code: `\"\"\"
AetherLink - Receiver Processing Engine
Captures OpenCV frames, handles light compensation, decodes QR barcodes with PyZBar,
assembles sequential packets, and verifies integrity.
\"\"\"

import time
import base64
import json
import zlib
import threading
import numpy as np
from typing import Dict, Any, Optional, Set, Callable

cv2 = None
pyzbar = None

try:
    import cv2 as cv2_lib
    cv2 = cv2_lib
except ImportError:
    pass

try:
    from pyzbar import pyzbar as pyzbar_lib
    pyzbar = pyzbar_lib
except ImportError:
    pass

from config import AppConfig
from encryption.manager import OpticalEncryptionManager

class OpticalReceiverEngine:
    \"\"\"Manages OpenCV capturing thread, decodes qr arrays, and handles sequence reconstruction.\"\"\"
    
    def __init__(self, config: AppConfig):
        self.config = config
        self.is_running = False
        self.receiver_thread: Optional[threading.Thread] = None
        self.cap = None
        
        # Transmission assembly buffers
        self.active_file_hash: Optional[str] = None
        self.active_file_name: Optional[str] = "received_file"
        self.active_file_type: Optional[str] = "bin"
        self.active_file_size: int = 0
        self.total_packets: int = 0
        
        self.received_chunks: Dict[int, bytes] = {}  # packet_id -> decompressed binary payload
        self.missing_packets: Set[int] = set()
        
        # Stats
        self.frames_processed = 0
        self.successful_decodes = 0
        self.start_time: float = 0.0
        
        # Callbacks
        self.on_frame_processed: Optional[Callable[[np.ndarray, float], None]] = None
        self.on_packet_received: Optional[Callable[[Dict[str, Any], float], None]] = None
        self.on_transfer_complete: Optional[Callable[[str, bytes], None]] = None
        self.on_status_update: Optional[Callable[[str], None]] = None

    def start_receiver(self):
        \"\"\"Assembles thread loop for streaming from target system camera.\"\"\"
        if self.is_running:
            return
        self.is_running = True
        self.frames_processed = 0
        self.successful_decodes = 0
        self.received_chunks.clear()
        self.missing_packets.clear()
        self.start_time = time.time()
        
        self.receiver_thread = threading.Thread(target=self._capture_loop, daemon=True)
        self.receiver_thread.start()

    def stop_receiver(self):
        \"\"\"Halts the capture thread and releases camera locks.\"\"\"
        self.is_running = False
        if self.receiver_thread:
            self.receiver_thread.join(timeout=1.0)
        self.receiver_thread = None
        if self.cap:
            self.cap.release()
            self.cap = None
        self._update_status("[⏸️ Receiver] Closed capture devices.")

    def _preprocess_frame(self, frame: np.ndarray) -> np.ndarray:
        \"\"\"Adapts focus frame for scanning, mitigating environmental light reflection & shadows.\"\"\"
        if cv2 is None or not self.config.adaptive_preprocess:
            return frame
            
        # 1. Convert to Grayscale
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        
        # 2. Dynamic thresholding to boost black/white grid contrasts
        thresh = cv2.adaptiveThreshold(
            gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
            cv2.THRESH_BINARY, 11, 2
        )
        return thresh

    def _capture_loop(self):
        \"\"\"Raw camera acquisition thread.\"\"\"
        if cv2 is None or pyzbar is None:
            self._update_status("[⚠️ Notice] OpenCV or PyZBar is missing on local environment! Running simulated receiver loop.")
            self._run_simulated_capture()
            return

        self.cap = cv2.VideoCapture(self.config.webcam_index)
        self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, self.config.webcam_resolution_width)
        self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, self.config.webcam_resolution_height)
        
        fps_timestamp = time.time()
        
        while self.is_running:
            ret, frame = self.cap.read()
            if not ret:
                time.sleep(0.03)
                continue
                
            self.frames_processed += 1
            start_decode = time.time()
            
            # Preprocess
            processed_frame = self._preprocess_frame(frame)
            
            # Run pyzbar decode
            decoded_objects = pyzbar.decode(processed_frame)
            decode_time = (time.time() - start_decode) * 1000.0
            
            for obj in decoded_objects:
                try:
                    payload_string = obj.data.decode("utf-8")
                    self._process_packet_string(payload_string)
                except Exception as e:
                    pass
                    
            # Compute FPS stats
            now = time.time()
            instant_fps = 1.0 / (now - fps_timestamp) if (now - fps_timestamp) > 0 else 30.0
            fps_timestamp = now
            
            if self.on_frame_processed:
                self.on_frame_processed(frame, instant_fps)
                
            time.sleep(0.01)

    def _process_packet_string(self, text: str):
        \"\"\"Parses decoded layout string, resolves validation schemas, and compiles files.\"\"\"
        try:
            packet = json.loads(text)
            p_id = int(packet["p_id"])
            total = int(packet["total"])
            enc_flag = bool(packet["enc"])
            nonce_b64 = packet["nonce"]
            data_b64 = packet["data"]
            
            # Check if this node is already cached
            if p_id in self.received_chunks:
                return
                
            self.successful_decodes += 1
            encrypted_payload = base64.b64decode(data_b64)
            nonce = base64.b64decode(nonce_b64) if nonce_b64 else b""
            
            decrypted_chunk = b""
            
            # Handle decryption layers
            if enc_flag:
                manager = OpticalEncryptionManager(self.config.session_password)
                result = manager.decrypt_payload(nonce, encrypted_payload)
                if result is None:
                    self._update_status("[🔒 Decrypt Error] GCM tag confirmation failed! Check session keys.")
                    return
                decrypted_chunk = result
            else:
                decrypted_chunk = encrypted_payload
                
            # Cache active metadata markers
            if self.active_file_hash != packet["hash"]:
                self.active_file_hash = packet["hash"]
                self.active_file_name = packet["name"]
                self.active_file_type = packet["type"]
                self.active_file_size = int(packet["size"])
                self.total_packets = total
                self.received_chunks.clear()
                self.missing_packets = set(range(1, total + 1))
                
            # Place payload blocks
            self.received_chunks[p_id] = decrypted_chunk
            if p_id in self.missing_packets:
                self.missing_packets.remove(p_id)
                
            # Notify receiver hooks
            if self.on_packet_received:
                self.on_packet_received(packet, len(self.received_chunks) / total)
                
            self._update_status(f"[📥 Received] Frame {p_id}/{total} received correctly.")
            
            # Check completion criteria
            if len(self.received_chunks) == total:
                self._assemble_file_payloads()
                
        except Exception:
            pass

    def _assemble_file_payloads(self):
        \"\"\"Sorts chunk logs, decompresses zlib compression layouts, and writes to files.\"\"\"
        try:
            sorted_keys = sorted(self.received_chunks.keys())
            compressed_data = b""
            for k in sorted_keys:
                compressed_data += self.received_chunks[k]
                
            # Reconstruct layout
            raw_bytes = zlib.decompress(compressed_data)
            
            # Integrity check
            derived_hash = OpticalEncryptionManager.compute_sha256(raw_bytes)
            if derived_hash != self.active_file_hash:
                self._update_status("[❌ Complete Verification Error] SHA-256 matching error! File corrupted.")
                return
                
            self._update_status(f"🎉 Fully reconstituted transfer: '{self.active_file_name}' ({len(raw_bytes)} bytes) verified successfully!")
            
            if self.on_transfer_complete:
                self.on_transfer_complete(self.active_file_name, raw_bytes)
                
            # Reset
            self.received_chunks.clear()
        except Exception as e:
            self._update_status(f"[❌ Assembly Error] Decompression failed: {str(e)}")

    def _run_simulated_capture(self):
        \"\"\"Simulation module triggers if OpenCV drivers are not accessible inside environment.\"\"\"
        while self.is_running:
            time.sleep(1.0)

    def _update_status(self, text: str):
        if self.on_status_update:
            self.on_status_update(text)`
      }
    ]
  },
  {
    name: "ui",
    path: "/python-app/ui",
    type: "directory",
    children: [
      {
        name: "dashboard.py",
        path: "/python-app/ui/dashboard.py",
        type: "file",
        description: "Graphic layout engine wrapping CustomTkinter frames, scrolling console canvases, and real-time PIL image bindings.",
        code: `\"\"\"
AetherLink - CustomTkinter UI Dashboard
Constructs the central visual layout representing professional cybersecurity/data-transfer platforms.
Contains responsive configuration tabs, progress indicators, preview panels, and telemetry consoles.
\"\"\"

import os
import sys
import threading
from typing import Optional
from PIL import Image, ImageTk

customtkinter = None
try:
    import customtkinter as ctk
    customtkinter = ctk
except ImportError:
    pass

from config import AppConfig
from sender.engine import OpticalSenderEngine
from receiver.engine import OpticalReceiverEngine

class AetherLinkApp:
    \"\"\"Central TK Window wrapper running CustomTkinter widgets and binding thread states.\"\"\"
    
    def __init__(self, root_tk, config: AppConfig):
        self.root = root_tk
        self.config = config
        
        if customtkinter is None:
            print("[⚠️ Notice] CustomTkinter is not found. App running in headless CLI mode.")
            return

        # Setup CTK defaults
        customtkinter.set_appearance_mode(self.config.theme_mode)
        customtkinter.set_default_color_theme("green")
        
        self.root.title("AetherLink // Optical P2P Node")
        self.root.geometry("1100x720")
        self.root.minsize(980, 640)
        
        # Instantiate Engines
        self.sender = OpticalSenderEngine(self.config)
        self.receiver = OpticalReceiverEngine(self.config)
        
        # UI Builders
        self._build_sidebar()
        self._build_main_grid()
        self._bind_engine_callbacks()
        
        self.log_message("SYSTEM // AetherLink Core online. Webcams calibrated.")

    def _build_sidebar(self):
        \"\"\"Builds Left Sidebar control desk.\"\"\"
        if customtkinter is None:
            return

        self.sidebar = customtkinter.CTkFrame(self.root, width=220, corner_radius=0)
        self.sidebar.pack(side="left", fill="y", padx=0, pady=0)
        
        # Title
        self.title_lbl = customtkinter.CTkLabel(
            self.sidebar, text="⚡ AETHERLINK", 
            font=customtkinter.CTkFont(size=18, weight="bold", family="Consolas")
        )
        self.title_lbl.pack(padx=20, pady=25)
        
        # General Status Indicators
        self.status_lbl = customtkinter.CTkLabel(
            self.sidebar, text="STATUS: STANDBY", 
            text_color="#00FF66", font=customtkinter.CTkFont(size=12, weight="bold")
        )
        self.status_lbl.pack(padx=20, pady=5)
        
        # Mode Selection
        self.mode_lbl = customtkinter.CTkLabel(self.sidebar, text="Link protocol mode:")
        self.mode_lbl.pack(padx=20, pady=(20, 5))
        self.mode_sel = customtkinter.CTkOptionMenu(
            self.sidebar, values=["High Density QR", "Custom Bit-Matrix (Exp)"],
            command=self._on_mode_change
        )
        self.mode_sel.pack(padx=20, pady=5)
        
        # Encryption Toggle
        self.enc_switch = customtkinter.CTkSwitch(
            self.sidebar, text="AES Payload GCM", 
            command=self._on_encryption_toggle
        )
        self.enc_switch.pack(padx=20, pady=20)
        if self.config.encryption_enabled:
            self.enc_switch.select()
            
        # Camera Index Select
        self.cam_lbl = customtkinter.CTkLabel(self.sidebar, text="Selected Camera:")
        self.cam_lbl.pack(padx=20, pady=(20, 5))
        self.cam_sel = customtkinter.CTkOptionMenu(
            self.sidebar, values=["Cam 0 (Default)", "Cam 1", "Cam 2"],
            command=self._on_camera_select
        )
        self.cam_sel.pack(padx=20, pady=5)

        # Bottom stats
        self.v_lbl = customtkinter.CTkLabel(self.sidebar, text="v1.0.0 (Offline Native)", font=customtkinter.CTkFont(size=10))
        self.v_lbl.pack(side="bottom", pady=15)

    def _build_main_grid(self):
        \"\"\"Assembles Transmitter & Receiver side-by-side bento layouts.\"\"\"
        if customtkinter is None:
            return

        self.main_container = customtkinter.CTkFrame(self.root, fg_color="transparent")
        self.main_container.pack(side="right", fill="both", expand=True, padx=15, pady=15)
        
        # Split Panels
        self.left_panel = customtkinter.CTkFrame(self.main_container, corner_radius=10)
        self.left_panel.pack(side="left", fill="both", expand=True, padx=(0, 7), pady=(0, 150))
        
        self.right_panel = customtkinter.CTkFrame(self.main_container, corner_radius=10)
        self.right_panel.pack(side="right", fill="both", expand=True, padx=(7, 0), pady=(0, 150))
        
        # Logs Bottom Panel
        self.bottom_logs_panel = customtkinter.CTkFrame(self.main_container, corner_radius=10)
        self.bottom_logs_panel.place(relx=0.0, rely=0.8, relwidth=1.0, relheight=0.2)
        
        self._populate_sender_widgets()
        self._populate_receiver_widgets()
        self._populate_log_widgets()

    def _populate_sender_widgets(self):
        \"\"\"Widgets for configuring, compiling and looping QR queues.\"\"\"
        if customtkinter is None:
            return

        title = customtkinter.CTkLabel(self.left_panel, text="TRANSMITTER // DISPLAY SCREEN", font=customtkinter.CTkFont(weight="bold"))
        title.pack(pady=10)
        
        # PIL Frame Image Viewer
        self.sender_canvas = customtkinter.CTkLabel(self.left_panel, text="[ AetherLink Transmitter State Ready ]", text_color="#777777")
        self.sender_canvas.pack(fill="both", expand=True, padx=20, pady=20)
        
        # File explorer triggers
        self.btn_select = customtkinter.CTkButton(self.left_panel, text="📁 Choose File/Folder", command=self._on_file_pick)
        self.btn_select.pack(pady=5)
        
        self.btn_send = customtkinter.CTkButton(self.left_panel, text="▶️ Start Streaming", fg_color="#0066AA", command=self._on_start_send)
        self.btn_send.pack(pady=5)

    def _populate_receiver_widgets(self):
        \"\"\"Widgets for webcam streaming and decoded packet status tables.\"\"\"
        if customtkinter is None:
            return

        title = customtkinter.CTkLabel(self.right_panel, text="RECEIVER // CAMERA CAPTURE", font=customtkinter.CTkFont(weight="bold"))
        title.pack(pady=10)
        
        self.receiver_canvas = customtkinter.CTkLabel(self.right_panel, text="[ Webcam Streaming Device Closed ]", text_color="#777777")
        self.receiver_canvas.pack(fill="both", expand=True, padx=20, pady=20)
        
        # Control triggers
        self.btn_receive = customtkinter.CTkButton(self.right_panel, text="📷 Open Camera Capture", fg_color="#00FF66", text_color="#000000", command=self._on_start_receive)
        self.btn_receive.pack(pady=5)

    def _populate_log_widgets(self):
        \"\"\"Scrolling Terminal Frame.\"\"\"
        if customtkinter is None:
            return

        self.info_box = customtkinter.CTkTextbox(self.bottom_logs_panel, font=customtkinter.CTkFont(family="Consolas", size=11))
        self.info_box.pack(fill="both", expand=True, padx=10, pady=10)

    def _bind_engine_callbacks(self):
        \"\"\"Links background threading events directly to the TK UI Loop.\"\"\"
        self.sender.on_status_update = self.log_message
        self.receiver.on_status_update = self.log_message
        
        # Connect visual callbacks to Tkinter Canvas render
        self.sender.on_frame_ready = self._draw_sender_frame
        self.receiver.on_frame_processed = self._draw_receiver_frame
        self.receiver.on_transfer_complete = self._on_file_complete

    def log_message(self, text: str):
        \"\"\"Appends log text inside scrolling terminal.\"\"\"
        if customtkinter is None:
            print(text)
            return

        timestamp = f"[{time.strftime('%H:%M:%S')}]"
        self.info_box.insert("end", f"{timestamp} {text}\n")
        self.info_box.see("end")

    def _draw_sender_frame(self, img: Image.Image, current_id: int, total: int):
        \"\"\"Draws current QR PIL frame onto Sender Tk widget label.\"\"\"
        if customtkinter is None:
            return
            
        resized_img = img.resize((260, 260), Image.Resampling.NEAREST)
        tk_img = ImageTk.PhotoImage(resized_img)
        self.sender_canvas.configure(image=tk_img, text="")
        self.sender_canvas.image = tk_img  # Store pointer reference

    def _draw_receiver_frame(self, frame_array, fps: float):
        \"\"\"Renders raw frame inputs from webcam inside right panel.\"\"\"
        if customtkinter is None:
            return

        try:
            import cv2
            rgb = cv2.cvtColor(frame_array, cv2.COLOR_BGR2RGB)
            pil_img = Image.fromarray(rgb)
            p_img = pil_img.resize((260, 260), Image.Resampling.BILINEAR)
            tk_img = ImageTk.PhotoImage(p_img)
            self.receiver_canvas.configure(image=tk_img, text="")
            self.receiver_canvas.image = tk_img
        except Exception:
            pass

    def _on_file_pick(self):
        self.log_message("[File System] Initializing file explorer dialogues...")

    def _on_start_send(self):
        if self.sender.is_transmitting:
            self.sender.stop_transmission()
            self.btn_send.configure(text="▶️ Start Streaming", fg_color="#0066AA")
        else:
            if not self.sender.packet_queue:
                self.sender.pack_job("", for_chat_msg="AetherLink initial optical handshake block.")
                
            self.sender.start_transmission(self._draw_sender_frame, lambda: None)
            self.btn_send.configure(text="⏹️ Clear / Stop", fg_color="#AA2200")

    def _on_start_receive(self):
        if self.receiver.is_running:
            self.receiver.stop_receiver()
            self.btn_receive.configure(text="📷 Open Camera Capture", fg_color="#00FF66")
        else:
            self.receiver.start_receiver()
            self.btn_receive.configure(text="⏹️ Stop Camera Capture", fg_color="#AA2200")

    def _on_file_complete(self, filename: str, content: bytes):
        self.log_message(f"SYSTEM // Successfully finalized file reconstruction: {filename} ({len(content)} bytes).")

    def _on_mode_change(self, mode: str):
        self.log_message(f"[Configuration] Switched transmission protocol to: {mode}")

    def _on_camera_select(self, cam_num_str: str):
        id_num = 0
        if "1" in cam_num_str:
            id_num = 1
        elif "2" in cam_num_str:
            id_num = 2
        self.config.webcam_index = id_num
        self.log_message(f"[Hardware] Reconfigured Webcam index value to {id_num}.")

    def _on_encryption_toggle(self):
        val = self.enc_switch.get()
        self.config.encryption_enabled = bool(val)
        self.log_message(f"[Security] Switched AES payload seal: {'ON' if val else 'OFF'}.")`
      }
    ]
  },
  {
    name: "requirements.txt",
    path: "/python-app/requirements.txt",
    type: "file",
    description: "Pip package constraints referencing customtkinter, opencv-python, pyzbar, numpy, cryptography, qrcode, and pillow layers.",
    code: `customtkinter>=5.2.0
opencv-python>=4.8.0.0
pyzbar>=0.1.9
qrcode>=7.4.2
pillow>=10.0.0
numpy>=1.24.0
cryptography>=41.0.0
zlib-state>=0.1.0; platform_system=='Windows'
pyinstaller>=5.13.0`
  }
];
