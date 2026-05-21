"""
AetherLink - Transmitter Send Engine
Provides the control system for scheduling packets, queue processing, directory zipping,
and managing real-time dynamic frame display lists.
"""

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
    """Manages files translation, packet queuing, encryption wrapping, and active rendering callbacks."""
    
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
        """
        Processes standard files, maps directories into ZIP files, or packs text chat packets.
        Splits data blocks, signs checksums, and populates the local display queues.
        """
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
        """Runs background loop cycling through active frame sequence queues."""
        if self.is_transmitting:
            return
            
        self.is_transmitting = True
        self.on_frame_ready = callback_on_frame
        self.on_complete = on_done
        
        self.sender_thread = threading.Thread(target=self._transmission_loop, daemon=True)
        self.sender_thread.start()

    def stop_transmission(self):
        """Forces the transmission loop to pause or shut down."""
        self.is_transmitting = False
        if self.sender_thread:
            self.sender_thread.join(timeout=1.0)
        self.sender_thread = None
        self._update_status("[⏸️ Transmission] Sender paused / stopped.")

    def _transmission_loop(self):
        """Cycle frames continuously according to targeted Frame Rate (with adaptive timing spacing)."""
        if not self.packet_queue:
            self.is_transmitting = False
            return

        interval = 1.0 / self.config.default_fps
        num_packets = len(self.packet_queue)
        
        while self.is_transmitting:
            packet = self.packet_queue[self.current_idx]
            
            # Generate QR Image
            # Fall back to high reliability rendering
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
            self.on_status_update(text)
