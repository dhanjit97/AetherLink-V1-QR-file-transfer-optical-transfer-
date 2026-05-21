"""
AetherLink - Optical QR Framing Protocol
Defines visual framing structures, chunking mechanics, packet serialization, and QR code compilation.
"""

import json
import base64
import time
import zlib
from typing import Dict, Any, List
import qrcode
from PIL import Image

class PacketEncoder:
    """Chunks binary payloads and compiles them into visual metadata transmission packets."""
    
    @staticmethod
    def chunk_data(data: bytes, chunk_size: int = 256) -> List[bytes]:
        """Splits raw bytes into sub-sized chunks, pre-compressing with zlib."""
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
        """Serializes standard JSON binary packet structure."""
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
        """Generates PIL Image representation of QR code with adaptive styling."""
        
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
        return img.resize((qr_size, qr_size), Image.Resampling.NEAREST)
