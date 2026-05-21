"""
AetherLink - Custom Binary Matrix Protocol
Implements a custom visual data grid that renders bit payloads into high-contrast matrix pixels on screen,
bypassing classic QR overhead. Utilizes sync squares, corner anchors, and dynamic bit mapping.
"""

import math
from typing import List, Tuple
import numpy as np
from PIL import Image, ImageDraw

class CustomBinaryMatrixProtocol:
    """
    Renders structured binary payloads into customized matrices of black/white (high-contrast) block layouts.
    Grid structure:
      - 4 Corner Anchor blocks (Static sizing calibration & orientation detection)
      - Row 0 / Col 0 Sync strip (A alternating pattern for layout density verification)
      - Central Matrix (Core data density blocks)
    """

    def __init__(self, cell_size: int = 16, grid_size: int = 16):
        self.cell_size = cell_size
        self.grid_size = grid_size  # Columns & Rows (e.g. 16x16 = 256 bits/frame capacity)
        self.total_pixels = cell_size * grid_size

    def bytes_to_bits(self, byte_data: bytes) -> List[int]:
        """Unpacks byte string to a flat list of 0s and 1s."""
        bits = []
        for b in byte_data:
            for i in range(8):
                bits.append((b >> (7 - i)) & 1)
        return bits

    def bits_to_bytes(self, bits: List[int]) -> bytes:
        """Packs a flat sequence of bits back into a byte string."""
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
        """
        Translates payload bytes into a high-visibility, calibrated image matrix.
        We reserve corners for orientation lock, outer lines for clocking, and center for data bits.
        """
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
                
        return img
