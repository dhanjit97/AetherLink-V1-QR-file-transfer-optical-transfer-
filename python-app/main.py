#!/usr/bin/env python3
"""
AetherLink - Optical Peer-to-Peer Data Link System
Secure offline optical file & folder transfer via screen-to-webcam transmission.

Entry point of the Python desktop application.
"""

import os
import sys

from config import AppConfig
from ui.dashboard import AetherLinkApp

def run_diagnostics():
    """Validates the local environment and ensures critical subdirectories exist."""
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
    main()
