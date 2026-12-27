# Particle Mirror Showcase

![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?logo=javascript&logoColor=000)
![Vite](https://img.shields.io/badge/Bundler-Vite-646CFF?logo=vite&logoColor=fff)
![MediaPipe](https://img.shields.io/badge/Vision-MediaPipe-0097A7)
![Offline Ready](https://img.shields.io/badge/Mode-Offline--Ready-16A34A)
![License](https://img.shields.io/badge/License-MIT-3B82F6)

A real-time interactive mirror and projection installation built for live booths and exhibitions. Visitors step in front of the camera and appear as a glowing cobalt-blue hologram framed inside continuously undulating 3D stardust loops—running locally in the browser with no internet connection required after setup.

<!-- Demo preview: drag and drop a short MP4 screen recording right here while editing in GitHub to embed an inline looping player -->

## Highlights

- **Full-Screen Hologram Silhouette** — Renders visitors as a translucent cobalt-blue energy silhouette with subtle shimmering highlights on a pure `#000000` background.
- **Breathing 3D Stardust Loops** — Four tilted cosmic loops made of fine silver-white and ice-blue particles orbit with true depth sorting (behind and in front of the person) so the scene stays alive even when visitors stand still.
- **Motion-Reactive Sparks** — Fast hand movement releases fine stardust trails that drift back into the surrounding loops.
- **Exhibition-Ready & Offline** — The MediaPipe segmentation model (`selfie_segmenter.tflite`), WASM runtime, and prebuilt `dist/` bundle are all committed directly in the repo for reliable venue setups without Wi-Fi.
- **Zero-Clutter Display** — Settings and cursor auto-hide in fullscreen so it reads like a dedicated installation rather than a browser tab.

## Quick Start

### Windows (One-Click Showcase Mode)
Double-click **`launch-showcase.bat`** in the project root. It rebuilds, starts the local preview server on port `4173`, and launches Chrome in app/fullscreen mode with a persistent local profile (`.chrome-showcase/`) so camera permission only needs to be granted once.

### Manual Run (Any OS)
```bash
git clone https://github.com/mohamad1234Ut/particle-mirror-showcase.git
cd particle-mirror-showcase
npm install
npm run preview -- --port 4173
```

Then open **http://localhost:4173** in your browser and allow camera access.

A prebuilt `dist/` bundle is committed in the repo, so after `npm install` you can run `npm run preview` right away—no build step required.

### Development (with hot reload)
```bash
npm run dev
```
Opens on **http://localhost:5173** with live reload.

### Rebuild the production bundle
```bash
npm run build
```
The MediaPipe WASM files are synced automatically by the `postinstall`, `predev`, and `prebuild` scripts (via `scripts/copy-wasm.mjs`).

## Keyboard Controls

| Key | Action |
| --- | --- |
| `F` | Toggle **Fullscreen** |
| `M` | Toggle **Mirror** (horizontal flip) |
| `H` | Toggle the hidden **settings drawer** (Ring Speed, Silhouette Glow, Ring Size, Camera selector) |
| `P` | Toggle the **FPS / diagnostics overlay** |
| `C` | **Copy** full technical diagnostics to the clipboard |

The mouse cursor auto-hides after 2 seconds of stillness and stays hidden while in fullscreen. Stand roughly **1.5–2 meters** back from the camera for the best head-to-toe framing.

## Project Structure

```
particle-mirror-showcase/
├─ index.html              # Full-screen canvas host + hidden webcam element
├─ launch-showcase.bat     # Windows one-click showcase launcher
├─ HOW_TO_RUN.txt          # Plain-text run instructions & shortcuts
├─ README.md
├─ package.json
├─ package-lock.json
├─ scripts/
│  └─ copy-wasm.mjs        # Syncs MediaPipe WASM into public/wasm
├─ src/
│  ├─ main.js              # Bootstrap, render loop, controls, perf tuning
│  ├─ scene.js             # Silhouette + rings compositing / depth sorting
│  ├─ rings.js             # Breathing 3D stardust loops & pole clusters
│  ├─ vision.js            # Webcam capture + MediaPipe segmenter wrapper
│  ├─ ui.js                # Hidden settings drawer
│  ├─ settings.js          # localStorage persistence
│  └─ diag.js              # Diagnostics / clipboard report
├─ public/
│  ├─ models/
│  │  └─ selfie_segmenter.tflite   # Bundled MediaPipe selfie model
│  └─ wasm/                # MediaPipe runtime (8 bundled files)
└─ dist/                   # Prebuilt production bundle (model + wasm included)
```

## Offline-First Design

The entire experience is self-contained so a venue never depends on the network:

- The segmentation model (`public/models/selfie_segmenter.tflite`) and the MediaPipe WASM runtime (`public/wasm/`, 8 files) are committed to the repo.
- The production bundle in `dist/` ships with the model and WASM already copied in.
- `scripts/copy-wasm.mjs` keeps `public/wasm/` in sync during `npm install` and builds.

## Tech Stack

- **Vanilla JavaScript** (ES modules) — no framework
- **Vite** — dev server & production bundling
- **MediaPipe Tasks Vision** (`@mediapipe/tasks-vision`) — real-time selfie segmentation
- **Canvas 2D** — additive-blended particle rendering

## License

Released under the [MIT License](LICENSE).
