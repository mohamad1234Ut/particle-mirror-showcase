// vision.js — camera access + MediaPipe ImageSegmenter wrapper.
// Everything loads from local assets (/wasm, /models) so the app is offline-capable.

import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

const WASM_PATH = '/wasm';
const MODEL_PATH = '/models/selfie_segmenter.tflite';

function stopStream(videoEl) {
  const s = videoEl.srcObject;
  if (s && s.getTracks) s.getTracks().forEach((t) => t.stop());
  videoEl.srcObject = null;
}

/**
 * Open the webcam at 1280x720 (or a specific deviceId), falling back to the
 * browser default. Re-using this with a new deviceId switches cameras live.
 * @param {HTMLVideoElement} videoEl
 * @param {string|null} deviceId
 * @returns {Promise<MediaStream>}
 */
export async function startCamera(videoEl, deviceId = null) {
  stopStream(videoEl);

  const video = { width: { ideal: 1280 }, height: { ideal: 720 } };
  if (deviceId) video.deviceId = { exact: deviceId };
  else video.facingMode = 'user';

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
  } catch (err) {
    console.warn('Preferred camera constraints failed, falling back:', err);
    stream = await navigator.mediaDevices.getUserMedia({
      video: deviceId ? { deviceId: { exact: deviceId } } : true,
      audio: false,
    });
  }

  videoEl.srcObject = stream;
  await videoEl.play();
  if (!videoEl.videoWidth) {
    await new Promise((res) => videoEl.addEventListener('loadedmetadata', res, { once: true }));
  }
  return stream;
}

/**
 * List available video input devices (labels require camera permission first).
 * @returns {Promise<MediaDeviceInfo[]>}
 */
export async function listCameras() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((d) => d.kind === 'videoinput');
}

/**
 * Create the ImageSegmenter in VIDEO mode with confidence masks from local assets.
 * @param {'GPU'|'CPU'} delegate
 * @returns {Promise<ImageSegmenter>}
 */
export async function createSegmenter(delegate = 'GPU') {
  const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
  return ImageSegmenter.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: MODEL_PATH,
      delegate,
    },
    runningMode: 'VIDEO',
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
}

// We segment a downscaled copy of the frame. The model operates at 256x256
// internally; the returned confidence mask matches the INPUT size, so a small
// work frame keeps the per-frame GPU->CPU readback (getAsFloat32Array) cheap.
const WORK_W = 320;
let work = null;

function getWorkCanvas(vw, vh) {
  if (!work) work = document.createElement('canvas');
  const w = WORK_W;
  const h = Math.max(1, Math.round((WORK_W * vh) / vw));
  if (work.width !== w || work.height !== h) {
    work.width = w;
    work.height = h;
  }
  return work;
}

/**
 * Segment a single video frame.
 * @returns {{data: Float32Array, width: number, height: number} | null}
 */
export function segmentFrame(segmenter, videoEl, timestampMs) {
  const vw = videoEl.videoWidth || 1280;
  const vh = videoEl.videoHeight || 720;
  const work = getWorkCanvas(vw, vh);
  const g = work.getContext('2d');
  g.drawImage(videoEl, 0, 0, work.width, work.height);

  const result = segmenter.segmentForVideo(work, timestampMs);
  const mask = result && result.confidenceMasks && result.confidenceMasks[0];
  if (!mask) {
    if (result && result.close) result.close();
    return null;
  }
  // Copy the data out, then release the MPMask + result resources
  // (otherwise MediaPipe warns about leaking MPMask instances).
  const out = { data: mask.getAsFloat32Array(), width: mask.width, height: mask.height };
  if (result.close) result.close();
  return out;
}
