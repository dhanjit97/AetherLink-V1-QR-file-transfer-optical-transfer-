# 📡 AetherLink V2.4.1 — Optical P2P Protocol Engine

> **Secure Zero-Network Atmospheric Optical Data Channel Protocol & Transceiver Simulation Suite**

[![React](https://img.shields.io/badge/Vite-React_19-61DAFB?logo=react&logoColor=black&style=flat-square)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS_v4-38B2AC?logo=tailwindcss&style=flat-square)](https://tailwindcss.com/)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white&style=flat-square)](https://www.python.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=flat-square)](LICENSE)

AetherLink is a high-performance, **zero-network optical transfer protocol** designed to transmit secure payloads bi-directionally over open-air atmospheric channels using visual light bands. By compiling files, binary structures, or chat logs into high-frequency, density-calibrated streams of QR Codes or custom Bit-Matrix patterns, this engine achieves high throughput transmission over standard screens and digital camera lenses without requiring Wi-Fi, Bluetooth, or physical ports.

This repository features a **dual-stack system**:
1. 🌐 **Vite-React & Tailwind CSS v4 Interactive Simulation Studio**  
   An in-browser telemetry laboratory to test physical webcam scanning, electronic direct-loopback frame-locking, real-time bitrates, error alignment matrices (LNER), and AES-256 cryptographic payload sealing.
2. 🐍 **Native Python Atmospheric Engine**  
   The fully implementable native terminal & GUI application under `/python-app/` comprising file-slicing pipelines, camera capture stream filters, error correction modules, and visual transceivers.

---

## 🌌 System Architecture

AetherLink establishes data synchronization over a transmitter-to-receiver line of sight through structured optical frames:

```
+-----------------------------------+               +-----------------------------------+
|          TRANSMITTER              |               |             RECEIVER              |
|                                   |               |                                   |
|   1. File / Message Input         |               |   1. Camera / Lens Sensor         |
|   2. AES-256 GCM Cryptography     |  Optical Path |   2. 120 FPS Real-time Frame Lock |
|   3. Dynamic Slicing & Chunking   |  ===========> |   3. jsQR / Custom Matrix Parser   |
|   4. High-freq Matrix Generator   |               |   4. Frame Counter Synchronization|
|   5. Screen Output (flashing QR)  |               |   5. Hex/Base64 Reassembly        |
+-----------------------------------+               +-----------------------------------+
```

---

## ✨ Features Summary

### 📡 Optical Transmission Studio (Web Simulator)
- **Multi-medium Transmission Modes**: Choice between industrial **High-Density QR Streams** and experimental **Custom Bit-Matrix displays**.
- **AES Payloads Security Seal**: Hardware-grade, client-side AES cryptography utilizing custom passphrases. Payloads are encrypted *before* translation to optical frames.
- **Physical Webcam Feed & direct Digital Loopback**: Perform true camera capture tests using your workspace lens, or switch to "Direct Electronic Loopback" to simulate optimal digital handoffs on a single screen.
- **Atmospheric Telemetry Dashboard**:
  - **Bitrate Link**: Active transfer speed calculation displayed in real time (e.g., KB/s rates).
  - **Lens Lock Ratio**: Decoded frame integrity metric indicating tracking stability.
  - **Error Rate (LNER)**: Measure of discarded or unaligned frames under ambient distortion.
  - **Packet Loss Timeline**: Visual rolling bar-chart depicting real-time slice alignment and signal recovery rates.

### 📁 Python Code Center
- Seamless inspection of the underlying Python engine directories natively inside the application tree.
- Fully-documented backend architecture ready for field deployment.

---

## 🛠️ Web App Local Setup

Follow these commands to clone, install, and initiate the optical telemetry simulator dashboard on your machine.

### Prerequisites
Ensure you have **Node.js 18+** and **npm** installed.

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/your-username/aetherlink.git
   cd aetherlink
   ```

2. **Install node dependencies**:
   ```bash
   npm install
   ```

3. **Initiate Core Environment Variables** (Optional):
   ```bash
   cp .env.example .env
   ```

4. **Launch the Dev Server**:
   ```bash
   npm run dev
   ```

   *The environment will launch on [http://localhost:3000](http://localhost:3000) with hot module reloads.*

### Packaging & Builds

- **Lint checks & typescript validation**:
  ```bash
  npm run lint
  ```
- **Compile Production Bundle**:
  ```bash
  npm run build
  ```
- **Preview Production compilation locally**:
  ```bash
  npm run preview
  ```

---

## 🐍 Python App Core CLI

The python engine located in `/python-app/` executes production code-level transmission pipelines.

### Setup python engine

1. Navigate to directory:
   ```bash
   cd python-app
   ```
2. Create and source a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run CLI transceiver engine:
   ```bash
   python main.py
   ```

*Check python-app's sub-directory documentation inside `python-app/README.md` for specific command-line arguments regarding custom cameras, file block-schedules, and encryption flags!*

---

## 🔒 Cryptography Speclines

To protect visual files blinking across open-air channels from eavesdropping, AetherLink utilizes a secure payload encapsulation structure:

| Element | Specification |
| :--- | :--- |
| **Cipher** | Advanced Encryption Standard (AES) |
| **Mode** | Galois/Counter Mode (GCM-256) |
| **Encoding** | Base64 Hex-String Chunk Wrappers |
| **Integrity Proof** | Secure Optical Frame Sync Headers (`AETH[idx][total]`) |

When **AES Payloads Seal** is toggled on inside the control dashboard:
1. Payloads are bound to a generated salt and encrypted using your custom key.
2. Binary chunks are parsed into secure Base64 packets.
3. The camera receiver parses the visual flash blocks, demands the custom decryption key, re-sequences frame offsets, and decrypts the completed compilation.

---

## 🎨 Creative Aesthetics & UI Theme
- **Cosmic Slate Theme**: Dark terminal-style layout tailored with cobalt borderings, emerald logic indicators, and vibrant dashboard meters.
- **Proportional Spacing**: Built from scratch with full fluid flex containment, maintaining a locked viewport height of `h-screen` across ultra-wide desktops down to compact telemetry tablets.
- **Pure CSS Animations**: Smooth frame transitions and ambient glowing rings around optical focal locks.

---

## 📜 License
AetherLink V2.4.1 — Optical P2P Protocol Engine is licensed under the [MIT License](LICENSE). Contributions, forks, and atmospheric forks are welcome and encouraged!
