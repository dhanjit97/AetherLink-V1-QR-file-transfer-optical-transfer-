# AetherLink // Optical Peer-to-Peer Data Link System

AetherLink is an offline, zero-network, secure peer-to-peer optical data transmission system that allows two laptops to directly transfer files, folders, and real-time chat text using **only their screens and webcams**. 

It operates completely offline with **NO Wi-Fi, NO Bluetooth, NO Internet, NO sockets, and NO traditional network protocols**. The communication medium is completely visual: **Screen pixels → Air/Light → Webcam sensor**.

---

## 🏗️ Architectural Overview

AetherLink relies on an asynchronous multi-threaded system to satisfy high performance and low visual latencies:

```
                      [SENDER LAPTOP]                                          [RECEIVER LAPTOP]
                      ==============                                          =================
+-----------------+     +-------------------+     +-------------+               +------------+     +--------------------+     +---------------+
|   Source Path   | --> | Compressor & Zip  | --> | Encrypter   | ------------> | LCD Screen | --> | Webcam (Light Cap) | --> | Preprocessing |
| (Folder / File) |     | (zlib compression)|     | (AES-GCM)   |               | (QR stream)|     | (OpenCV capture)   |     | (Adaptive Th) |
+-----------------+     +-------------------+     +-------------+               +------------+     +--------------------+     +---------------+
                                                                                                                                      |
                                                                                                                                      v
+-----------------+     +-------------------+     +-------------+                                                              +--------------+
| Completed File  | <-- | Integrity Verify  | <-- | Decrypter   | <----------------------------------------------------------- | PyZBar / QR  |
|  Reconstitution |     | (SHA-256 Compare) |     | (AES-GCM)   |                                                              | (Decoders)   |
+-----------------+     +-------------------+     +-------------+                                                              +--------------+
```

### 1. Sender Engine (`sender/engine.py`)
- **Direct Compression**: Packaged directories are automatically zipped in real time, preserving folder file paths and nesting. Raw file data is compressed via the standard `zlib` stream compressor before slicing to maximize content transfer density.
- **Payload Partitioning**: High-resolution files are sliced into small configurable binary payloads (default is `256` bytes per chunk).
- **Encryption Shield**: Encrypted frames wrap payload binary chunks in authenticated AES-256-GCM configurations with dynamic random nonces to guarantee tamper resistance and visual security.
- **Pacing Scheduler**: A multi-threaded timing ticker schedules frame transitions adaptively based on targeted frames per second (FPS).

### 2. Receiver Engine (`receiver/engine.py`)
- **Frame Grabber & Light Equalizer**: OpenCV captures webcam frames at high-priority rates and applies custom-adaptive thresholds so QR marks are easily isolated even in variable ambient shadows, lens blooms, or high glare.
- **PyZBar Decoder Array**: Multithreaded frame buffer parses and extracts JSON-encoded envelopes from the video stream.
- **Deduplication & Packet Windowing**: The receiver detects packet IDs, drops duplicates, buffers out-of-order blocks, and compiles statistical telemetry trackers (packet loss rates, dynamic speed indicators).
- **Checksum validation**: Upon receiving the final frame, the files are merged, decrypted, decompressed, and validated against the source original SHA-256 sequence hash.

---

## 📊 Protocol Specifications

### Standard QR Stream Specification
Each packet is compiled as a unified JSON string before encoding to support dynamic packet mapping rules:
```json
{
  "p_id": 14,
  "total": 52,
  "name": "corporate_secrets.pdf",
  "type": "pdf",
  "size": 13312,
  "hash": "a4d3c901e1837ff2...",
  "ts": 1782390123.04,
  "enc": 1,
  "nonce": "dDlmK3Mx...",
  "data": "A7f3X8k9..."
}
```
*Key parameters:*
- `p_id`: Frame Sequence ID.
- `total`: Total slices to assemble.
- `hash`: SHA-256 checksum of original file.
- `enc`: Flag specifying if content is GCM sealed.
- `data`: Base64 encoded byte stream.

### Experimental Non-QR Custom Binary Matrix
To bypass the formatting overhead of traditional QR codes, AetherLink supports a **Custom Binary Bit-Matrix**. 
- Grids are formatted as high-contrast block screens (by default, $16 \times 16$ or $32 \times 32$ grids).
- Four corners are reserved for orientation-anchor templates, allowing physical perspective correction.
- Edge vectors utilize alternative black/white "clock" lines to compute density and cell diameters.
- Center blocks correspond directly to visual bitstreams ($1 = \text{white}$, $0 = \text{black}$), yielding significantly higher transfer throughput.

---

## 🚀 Performance Optimization Secrets
1. **Adaptive Preprocessing**: Rather than decoding heavy raw video frames, pixels are converted to grayscale and pre-calculated into local binary maps using Gaussian Adaptive Thresholding.
2. **Double Frame Buffering**: Display loops run independently from frame calculations, bypassing GUI lockups.
3. **NEAREST-PIL Resampling**: Custom images are scaled using `Image.NEAREST` filtering to prevent edge blurring and preserve hard contrasts.

---

## 🛠️ Local Desktop Build & Run Instructions

### 1. Developer Setup
First, make sure python is installed on your local laptop, then install the dependencies listed in `requirements.txt`:
```bash
pip install -r requirements.txt
```

*Note for Linux Users: PyZBar requires the system library `libzbar`. If needed: `sudo apt-get install libzbar0`*

### 2. Live Run
Start the graphic workspace app:
```bash
python main.py
```

### 3. Packaging Standalone Executives using PyInstaller
You can compile AetherLink into a single standalone launchable file containing the layout drivers, libraries, and resources:

```bash
pyinstaller --noconfirm --onedir --windowed --name "AetherLink" \
  --add-data "config.json:." \
  --collect-all customtkinter \
  main.py
```
This command bundles all related libraries (including OpenCV core dynamic links and CustomTkinter's custom dark themes).

---

## 🧪 Testing and Calibration Procedures
1. Set **Laptop A** to transmitter mode and select the target file. Click "Start Streaming".
2. Position **Laptop B**’s webcam directly facing Laptop A’s screen.
3. Open "Camera Capture" on Laptop B. Adjust Laptop A's display brightness (recommended ~80%) and center the camera lens until the live box tracking highlights steady green outlines.
4. Watch the progress bar fill up as blocks serialize. Toggle the **AES Payload GCM** switch on both devices for secure cryptographic checks!
