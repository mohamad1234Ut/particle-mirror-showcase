// diag.js — collects a technical snapshot for the clipboard.

function gpuInfo() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return 'no WebGL';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      return gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) + ' / ' + gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    }
    return gl.getParameter(gl.VERSION) || 'unknown';
  } catch (e) {
    return 'n/a';
  }
}

function cameraLabel(video) {
  const s = video.srcObject;
  const t = s && s.getVideoTracks && s.getVideoTracks()[0];
  return (t && t.label) || 'n/a';
}

export function collectDiagnostics({ scene, video, fps, perf }) {
  const kw = scene.canvas.width;
  const kh = scene.canvas.height;
  const cssW = window.innerWidth || 1;
  const st = scene.stats;

  const L = [];
  const add = (k, v) => L.push(k.padEnd(22) + ': ' + v);

  L.push('===== Hologram Mirror diagnostics =====');
  add('time', new Date().toISOString());
  add('userAgent', navigator.userAgent);
  add('platform', navigator.platform || 'n/a');
  add('hardwareConcurrency', navigator.hardwareConcurrency || 'n/a');
  add('deviceMemory(GB)', navigator.deviceMemory || 'n/a');
  add('GPU', gpuInfo());
  L.push('--- display ---');
  add('window(css)', `${window.innerWidth}x${window.innerHeight}`);
  add('screen', `${screen.width}x${screen.height}`);
  add('devicePixelRatio', window.devicePixelRatio);
  add('renderCanvas(px)', `${kw}x${kh}`);
  add('renderScale', (kw / cssW).toFixed(3) + 'x');
  add('megapixels', ((kw * kh) / 1e6).toFixed(2) + ' MP');
  if (perf) add('qualityScale', perf.qualityScale.toFixed(2));
  L.push('--- camera / model ---');
  add('camera', cameraLabel(video));
  add('video', `${video.videoWidth}x${video.videoHeight}`);
  if (perf) add('delegate', perf.delegate);
  add('mask', `${st.maskW}x${st.maskH}`);
  L.push('--- live params ---');
  add('theme', 'Hologram (fixed)');
  add('mirror', scene.mirror);
  add('ringSpeed', scene.ringSpeedMul.toFixed(2));
  add('ringSize', scene.ringSize.toFixed(2));
  add('silhouetteGlow', scene.glow.toFixed(2));
  add('stars', st.stars);
  L.push('--- stats ---');
  add('motionEnergy', st.motion.toFixed(3));
  if (perf) {
    add('segMs (avg)', perf.segMs.toFixed(1));
    add('renderMs (avg)', perf.renderMs.toFixed(1));
    add('segIntervalMs', perf.segIntervalMs);
  }
  add('fps current', fps.current);
  add('fps avg', fps.avg);
  add('fps min', fps.min);
  add('fps max', fps.max);
  L.push('=======================================');
  return L.join('\n');
}
