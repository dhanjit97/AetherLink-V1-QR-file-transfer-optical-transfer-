"""
AetherLink - Encryption Engine
Implements AES-256-GCM authenticated encryption for secure optical data transmission payloads.
"""

import os
import hashlib
from typing import Tuple, Optional
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

class OpticalEncryptionManager:
    """Handles session key derivation and AES-GCM envelope sealing/opening."""
    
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
        """
        Encrypts raw bytes using AES-GCM.
        Returns: Tuple of (nonce, encrypted_ciphertext).
        """
        nonce = os.urandom(12)  # GCM recommended nonce size
        ciphertext = self.aesgcm.encrypt(nonce, data, None)
        return nonce, ciphertext

    def decrypt_payload(self, nonce: bytes, ciphertext: bytes) -> Optional[bytes]:
        """
        Decrypts AES-GCM encrypted payload, verifying authenticity.
        Returns: Decrypted bytes, or None if validation fails.
        """
        try:
            return self.aesgcm.decrypt(nonce, ciphertext, None)
        except Exception:
            # Integrity check failed
            return None

    @staticmethod
    def compute_sha256(data: bytes) -> str:
        """Helper to hash frames for integrity verification."""
        return hashlib.sha256(data).hexdigest()
