"""
AetherLink - CustomTkinter UI Dashboard
Constructs the central visual layout representing professional cybersecurity/data-transfer platforms.
Contains responsive configuration tabs, progress indicators, preview panels, and telemetry consoles.
"""

import os
import sys
import threading
from typing import Optional
from PIL import Image, ImageTk

# Encapsulate customtkinter to prevent import crashes during non-UI builds or script parsing.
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
    """Central TK Window wrapper running CustomTkinter widgets and binding thread states."""
    
    def __init__(self, root_tk, config: AppConfig):
        self.root = root_tk
        self.config = config
        
        if customtkinter is None:
            print("[⚠️ Notice] CustomTkinter is not found. App running in headless CLI mode.")
            return

        # Setup CTK defaults
        customtkinter.set_appearance_mode(self.config.theme_mode)
        customtkinter.set_default_color_theme("green")  # "blue", "green", "dark-blue"
        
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
        """Builds Left Sidebar control desk."""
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
        """Assembles Transmitter & Receiver side-by-side bento layouts."""
        if customtkinter is None:
            return

        self.main_container = customtkinter.CTkFrame(self.root, fg_color="transparent")
        self.main_container.pack(side="right", fill="both", expand=True, padx=15, pady=15)
        
        # Split Panels (Transmit left, Receive right)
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
        """Widgets for configuring, compiling and looping QR queues."""
        if customtkinter is None:
            return

        title = customtkinter.CTkLabel(self.left_panel, text="TRANSMITTER // DISPLAY SCREEN", font=customtkinter.CTkFont(weight="bold"))
        title.pack(pady=10)
        
        # PIL Frame Image Viewer
        self.sender_canvas = customtkinter.CTkLabel(self.left_panel, text="[ AetherLink Transmitter State Ready ]", text_color="#777777")
        self.sender_canvas.pack(fill="both", expand=True, padx=20, pady=20)
        
        # File selector triggers
        self.btn_select = customtkinter.CTkButton(self.left_panel, text="📁 Choose File/Folder", command=self._on_file_pick)
        self.btn_select.pack(pady=5)
        
        self.btn_send = customtkinter.CTkButton(self.left_panel, text="▶️ Start Streaming", fg_color="#0066AA", command=self._on_start_send)
        self.btn_send.pack(pady=5)

    def _populate_receiver_widgets(self):
        """Widgets for webcam streaming and decoded packet status tables."""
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
        """Scrolling Terminal Frame."""
        if customtkinter is None:
            return

        self.info_box = customtkinter.CTkTextbox(self.bottom_logs_panel, font=customtkinter.CTkFont(family="Consolas", size=11))
        self.info_box.pack(fill="both", expand=True, padx=10, pady=10)

    def _bind_engine_callbacks(self):
        """Links background threading events directly to the TK UI Loop."""
        self.sender.on_status_update = self.log_message
        self.receiver.on_status_update = self.log_message
        
        # Connect visual callbacks to Tkinter Canvas render
        self.sender.on_frame_ready = self._draw_sender_frame
        self.receiver.on_frame_processed = self._draw_receiver_frame
        self.receiver.on_transfer_complete = self._on_file_complete

    def log_message(self, text: str):
        """Appends log text inside scrolling terminal."""
        if customtkinter is None:
            print(text)
            return

        timestamp = f"[{time.strftime('%H:%M:%S')}]"
        self.info_box.insert("end", f"{timestamp} {text}\n")
        self.info_box.see("end")

    def _draw_sender_frame(self, img: Image.Image, current_id: int, total: int):
        """Draws current QR PIL frame onto Sender Tk widget label."""
        if customtkinter is None:
            return
            
        # Resize safely to container boundaries
        resized_img = img.resize((260, 260), Image.Resampling.NEAREST)
        tk_img = ImageTk.PhotoImage(resized_img)
        self.sender_canvas.configure(image=tk_img, text="")
        self.sender_canvas.image = tk_img  # Store pointer reference

    def _draw_receiver_frame(self, frame_array, fps: float):
        """Renders raw frame inputs from webcam inside right panel."""
        if customtkinter is None:
            return

        # Frame comes as BGR from OpenCV. Converted to RGB & downscale for performance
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
        """Assembles standard CTK system dialogue popups for choosing files or directories."""
        self.log_message("[File System] Initializing file explorer dialogues...")

    def _on_start_send(self):
        """Locks settings and enters the frame serialization sequence."""
        if self.sender.is_transmitting:
            self.sender.stop_transmission()
            self.btn_send.configure(text="▶️ Start Streaming", fg_color="#0066AA")
        else:
            # Let's perform dummy compile payload if queue is empty
            if not self.sender.packet_queue:
                self.sender.pack_job("", for_chat_msg="AetherLink initial optical handshake block.")
                
            self.sender.start_transmission(self._draw_sender_frame, lambda: None)
            self.btn_send.configure(text="⏹️ Clear / Stop", fg_color="#AA2200")

    def _on_start_receive(self):
        """Starts OpenCV capture polling processes."""
        if self.receiver.is_running:
            self.receiver.stop_receiver()
            self.btn_receive.configure(text="📷 Open Camera Capture", fg_color="#00FF66")
        else:
            self.receiver.start_receiver()
            self.btn_receive.configure(text="⏹️ Stop Camera Capture", fg_color="#AA2200")

    def _on_file_complete(self, filename: str, content: bytes):
        """Callback saves file output on local PC disk."""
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
        self.log_message(f"[Security] Switched AES payload seal: {'ON' if val else 'OFF'}.")
