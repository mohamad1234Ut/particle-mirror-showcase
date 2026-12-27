// main.js — Hologram Silhouette + 3D Orbiting Stardust Rings.
// Wires the webcam, MediaPipe segmenter, the scene and a minimal hidden drawer.
// Keys: F fullscreen · M mirror · H drawer · P fps · C copy diagnostics.

import { Scene } from './scene.js';
import { startCamera, listCameras, createSegmenter, segmentFrame } from './vision.js';
import { createControls, copyText } from './ui.js';
import { collectDiagnostics } from './diag.js';
import { loadSettings, saveSettings } from './settings.js';

const canvas = document.getElementById('stage');
const video = document.getElementById('source');
const statusEl = document.getElementById('status');

// ---- persisted booth calibration ------------------------------------------
const saved = loadSettings();
const S = {
  ringSpeed: saved.ringSpeed ?? 1.0,
  glow: saved.glow ?? 1.0,
  ringSize: saved.ringSize ?? 1.0,
  mirror: saved.mirror ?? true,
  showFps: saved.showFps ?? false,
  cameraId: saved.cameraId || null,
  qualityScale: typeof saved.qualityScale === 'number' ? saved.qualityScale : 1.0,
};

// ---- render resolution (auto-tuned) ---------------------------------------
const BASE_PIXELS = 1_600_000;
let qualityScale = S.qualityScale;

function applyCanvasSize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.round(window.innerWidth * dpr);
  let h = Math.round(window.innerHeight * dpr);
  const cap = BASE_PIXELS * qualityScale;
  const px = w * h;
  if (px > cap) {
    const s = Math.sqrt(cap / px);
    w = Math.round(w * s);
    h = Math.round(h * s);
  }
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}
window.addEventListener('resize', applyCanvasSize);
applyCanvasSize();

// ---- engine / perf state ---------------------------------------------------
const scene = new Scene(canvas, { starCount: 1100 });
scene.setMirror(S.mirror);
scene.setGlow(S.glow);
scene.setRingSize(S.ringSize);
scene.setRingSpeed(S.ringSpeed);

const perf = { segMs: 0, renderMs: 0, qualityScale, delegate: 'GPU', segIntervalMs: 0 };

// Segmentation is throttled + adaptive: never more often than needed.
let minSegMs = 40;
let segmenter = null;
let segmenterDelegate = 'GPU';
let starCount = 1100;

// ---- UI state --------------------------------------------------------------
let showFps = S.showFps;

const fpsSamples = [];
let fpsCurrent = 0;
function fpsStats() {
  if (!fpsSamples.length) return { current: fpsCurrent, avg: 0, min: 0, max: 0 };
  const avg = Math.round(fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length);
  return { current: fpsCurrent, avg, min: Math.min(...fpsSamples), max: Math.max(...fpsSamples) };
}
function getDiagnosticsText() {
  return collectDiagnostics({ scene, video, fps: fpsStats(), perf });
}
async function copyDiagnostics() {
  const text = getDiagnosticsText();
  try {
    await copyText(text);
  } catch (e) {
    console.warn('clipboard copy failed', e);
  }
  console.log(text);
}

// ---- controls --------------------------------------------------------------
const controls = createControls({
  sliders: [
    { key: 'ringSpeed', label: 'Ring Speed', min: 0.1, max: 3, step: 0.05, value: S.ringSpeed },
    { key: 'glow', label: 'Silhouette Glow', min: 0.3, max: 2, step: 0.05, value: S.glow },
    { key: 'ringSize', label: 'Ring Size', min: 0.5, max: 1.6, step: 0.02, value: S.ringSize },
  ],
  onSlider(key, v) {
    if (key === 'ringSpeed') scene.setRingSpeed(v);
    else if (key === 'glow') scene.setGlow(v);
    else if (key === 'ringSize') scene.setRingSize(v);
    saveSettings({ [key]: v });
  },
  onCamera(id) {
    switchCamera(id);
    saveSettings({ cameraId: id || null });
  },
});

// ---- camera ----------------------------------------------------------------
async function switchCamera(deviceId) {
  try {
    await startCamera(video, deviceId || null);
    scene.setVideoSize(video.videoWidth, video.videoHeight);
  } catch (err) {
    console.error('Camera switch failed:', err);
    statusEl.style.display = 'flex';
    statusEl.textContent = `Camera error: ${err && err.message ? err.message : err}`;
  }
}
function currentDeviceId() {
  const s = video.srcObject;
  const t = s && s.getVideoTracks && s.getVideoTracks()[0];
  return t && t.getSettings ? t.getSettings().deviceId : '';
}
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    (document.documentElement.requestFullscreen || (() => {})).call(document.documentElement);
  } else {
    document.exitFullscreen();
  }
}

// ---- HUD (hidden by default) ----------------------------------------------
function drawHud(fps) {
  if (!showFps) return;
  const ctx = scene.ctx;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const st = scene.stats;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 6 * dpr;

  ctx.font = `bold ${Math.round(22 * dpr)}px ui-monospace, Consolas, monospace`;
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`${fps} FPS`, 14 * dpr, 14 * dpr);

  ctx.font = `${Math.round(12 * dpr)}px ui-monospace, Consolas, monospace`;
  ctx.fillStyle = 'rgba(125,211,252,0.6)';
  ctx.fillText(
    `ctx ${canvas.width}x${canvas.height} (q${qualityScale.toFixed(2)}) · ` +
      `mask ${st.maskW}x${st.maskH} · stars ${st.stars} · motion ${st.motion.toFixed(2)} · ` +
      `seg ${perf.segMs.toFixed(1)}ms · render ${perf.renderMs.toFixed(1)}ms`,
    14 * dpr,
    44 * dpr,
  );
  ctx.restore();
}

// ---- keyboard --------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  switch (e.key.toLowerCase()) {
    case 'h':
      controls.toggle();
      break;
    case 'm':
      scene.setMirror(!scene.mirror);
      saveSettings({ mirror: scene.mirror });
      break;
    case 'f':
      toggleFullscreen();
      break;
    case 'p':
      showFps = !showFps;
      saveSettings({ showFps });
      break;
    case 'c':
      copyDiagnostics();
      break;
    default:
      break;
  }
});

// ---- auto-hide the mouse cursor (idle 2s, or whenever fullscreen) ----------
let cursorTimer = null;
function hideCursor() {
  document.documentElement.style.cursor = 'none';
  document.body.style.cursor = 'none';
}
function showCursor() {
  document.documentElement.style.cursor = '';
  document.body.style.cursor = '';
  if (cursorTimer) clearTimeout(cursorTimer);
  // In fullscreen the cursor stays hidden at all times (no flicker on move).
  if (document.fullscreenElement) {
    hideCursor();
    return;
  }
  cursorTimer = setTimeout(hideCursor, 2000);
}
document.addEventListener('mousemove', showCursor);
document.addEventListener('mousedown', showCursor);
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) hideCursor();
  else showCursor();
});
showCursor(); // begin the idle countdown

// ---- main loop -------------------------------------------------------------
async function main() {
  try {
    statusEl.textContent = 'requesting camera…';
    await startCamera(video, S.cameraId);
    scene.setVideoSize(video.videoWidth, video.videoHeight);

    const cams = await listCameras();
    controls.setCameras(cams, currentDeviceId());

    statusEl.textContent = 'loading segmentation model…';
    segmenter = await createSegmenter(segmenterDelegate);
    perf.delegate = segmenterDelegate;

    let lastVideoTime = -1;
    let lastSegTime = -1e9;
    let maskReady = false;
    let hidden = false;

    let frames = 0;
    let fpsTimer = performance.now();
    let adaptTimer = performance.now();

    function loop() {
      requestAnimationFrame(loop);
      const now = performance.now();

      if (
        segmenter &&
        video.readyState >= 2 &&
        video.currentTime !== lastVideoTime &&
        now - lastSegTime >= minSegMs
      ) {
        lastVideoTime = video.currentTime;
        lastSegTime = now;
        const s0 = performance.now();
        const m = segmentFrame(segmenter, video, now);
        perf.segMs = perf.segMs * 0.85 + (performance.now() - s0) * 0.15;
        if (m) {
          scene.setMask(m);
          maskReady = true;
        }
        perf.segIntervalMs = Math.round(minSegMs);
        // adaptive throttle: aim for ~1.25x the cost, never faster than 30/s
        minSegMs = Math.max(1000 / 30, perf.segMs * 1.25);
      }

      const r0 = performance.now();
      scene.frame(now);
      perf.renderMs = perf.renderMs * 0.85 + (performance.now() - r0) * 0.15;

      drawHud(fpsCurrent);

      frames++;
      if (now - fpsTimer >= 500) {
        fpsCurrent = Math.round((frames * 1000) / (now - fpsTimer));
        fpsSamples.push(fpsCurrent);
        if (fpsSamples.length > 40) fpsSamples.shift();
        frames = 0;
        fpsTimer = now;
      }

      // Auto-tune: resolution from render headroom; star count from FPS.
      if (now - adaptTimer >= 1500) {
        const rms = perf.renderMs;
        if (rms > 11.5 && qualityScale > 0.45) {
          qualityScale = Math.max(0.45, qualityScale - 0.1);
          applyCanvasSize();
          saveSettings({ qualityScale });
        } else if (rms < 6.5 && qualityScale < 1) {
          qualityScale = Math.min(1, qualityScale + 0.08);
          applyCanvasSize();
          saveSettings({ qualityScale });
        }
        perf.qualityScale = qualityScale;

        if (fpsSamples.length >= 4) {
          const recent = fpsSamples.slice(-4);
          const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
          if (avg < 24 && starCount > 500) {
            starCount = Math.max(500, Math.round(starCount * 0.9));
            scene.setStarCount(starCount);
          }
        }
        adaptTimer = now;
      }

      if (!hidden && maskReady) {
        statusEl.style.display = 'none';
        hidden = true;
      }
    }
    requestAnimationFrame(loop);
  } catch (err) {
    console.error(err);
    statusEl.style.display = 'flex';
    statusEl.textContent = `Error: ${err && err.message ? err.message : err}`;
  }
}

main();
