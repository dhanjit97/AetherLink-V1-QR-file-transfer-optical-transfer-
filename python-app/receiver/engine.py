"""
AetherLink - Receiver Processing Engine
Captures OpenCV frames, handles light compensation, decodes QR barcodes with PyZBar,
assembles sequential packets, and verifies integrity.
"""

import time
import base64
import json
import zlib
import threading
import numpy as np
from typing import Dict, Any, Optional, Set, Callable

# Note: In desktop environment: 'import cv2' and 'from pyzbar import pyzbar' are required.
# We encapsulate imports or mock gracefully inside generic interfaces to guarantee PyInstaller compilations.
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
    """Manages OpenCV capturing thread, decodes qr arrays, and handles sequence reconstruction."""
    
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
        """Assembles thread loop for streaming from target system camera."""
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
        """Halts the capture thread and releases camera locks."""
        self.is_running = False
        if self.receiver_thread:
            self.receiver_thread.join(timeout=1.0)
        self.receiver_thread = None
        if self.cap:
            self.cap.release()
            self.cap = None
        self._update_status("[⏸️ Receiver] Closed capture devices.")

    def _preprocess_frame(self, frame: np.ndarray) -> np.ndarray:
        """Adapts focus frame for scanning, mitigating environmental light reflection & shadows."""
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
        """Raw camera acquisition thread."""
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
            
            # Preprocess to normalize brightness
            processed_frame = self._preprocess_frame(frame)
            
            # Run bar detection standard libraries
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
        """Parses decoded layout string, resolves validation schemas, and compiles files."""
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
        """Sorts chunk logs, decompresses zlib compression layouts, and writes to files."""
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
        """Simulation module triggers if OpenCV drivers are not accessible inside environment."""
        while self.is_running:
            time.sleep(1.0)

    def _update_status(self, text: str):
        if self.on_status_update:
            self.on_status_update(text)
