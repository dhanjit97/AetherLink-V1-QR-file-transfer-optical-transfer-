"""
AetherLink - System Configuration Manager
Defines general parameters, UI themes, custom protocol bit levels, and default camera settings.
"""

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
        """Loads configuration from JSON file. Falls back to defaults if not found."""
        if os.path.exists(path):
            try:
                with open(path, "r") as f:
                    data = json.load(f)
                    return cls(**data)
            except Exception:
                pass
        return cls()

    def save(self, path: str = DEFAULT_CONFIG_PATH) -> bool:
        """Saves current configuration parameters to disk."""
        try:
            with open(path, "w") as f:
                json.dump(asdict(self), f, indent=4)
            return True
        except Exception:
            return False
