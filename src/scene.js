// scene.js — orchestrates the "Hologram Silhouette + 3D Orbiting Stardust Rings".
//
// Rendering order each frame:
//   1. clear to pure black (#000000)
//   2. ring particles with z < 0   (BEHIND the silhouette)
//   3. the glowing hologram silhouette (translucent -> occludes what's behind)
//   4. ring particles with z >= 0 + gossamer ring paths + motion sparks (FRONT)
//
// The segmentation mask is temporally smoothed (eased per render frame) so the
// silhouette edges never jitter, even though segmentation itself runs slower.

import { Rings } from './rings.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Hologram palette: soft sky-blue feathered edge -> electric blue -> deep cobalt.
// (No white core — a translucent cobalt-blue hologram, never a solid blob.)
const EDGE = [124, 196, 250]; // #7cc4fa soft sky-blue edge
const BODY = [59, 130, 246]; // #3b82f6 electric blue
const BODY2 = [29, 78, 216]; // #1d4ed8 deep cobalt

function makeGrain(N = 128) {
  const arr = new Float32Array(N * N);
  for (let i = 0; i < arr.length; i++) arr[i] = Math.random();
  return arr;
}

function makeShimmer(N = 64) {
  const arr = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = (x / N) * TAU;
      const v = (y / N) * TAU;
      const s =
        Math.sin(u * 1.3 + v * 0.7) +
        Math.sin(u * 2.1 - v * 1.7) * 0.5 +
        Math.sin(u * 4.3 + v * 3.1) * 0.25;
      arr[y * N + x] = (s / 1.75 + 1) * 0.5; // 0..1
    }
  }
  return arr;
}

export class Scene {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });

    this.videoW = 1280;
    this.videoH = 720;

    // look params (live-adjustable)
    this.mirror = true;
    this.glow = 1.0;
    this.ringSize = 1.0;
    this.ringSpeedMul = 1.0;
    this.threshold = 0.5;
    this.ease = 0.18; // mask temporal smoothing per render frame

    this.rings = new Rings({ maxCount: 1600, starCount: opts.starCount || 1100 });
    this.shimmer = makeShimmer(64);
    this.shN = 64;
    this.grain = makeGrain(128);
    this.grainN = 128;

    // mask buffers
    this.maskW = 0;
    this.maskH = 0;
    this.targetConf = null;
    this.prevConf = null;
    this.smoothConf = null;
    this.hasPrev = false;
    this.motionEnergy = 0;
    this.pendingSparks = []; // masked motion points awaiting layout

    // silhouette layer (mask resolution) + reusable ImageData
    this.silCanvas = document.createElement('canvas');
    this.silCtx = this.silCanvas.getContext('2d');
    this.silImage = null;

    this.lastW = 0;
    this.lastH = 0;
    this.dpr = 1;

    this.stats = { maskW: 0, maskH: 0, stars: 0, motion: 0, sparks: 0 };
  }

  setVideoSize(w, h) {
    if (w > 0 && h > 0 && (w !== this.videoW || h !== this.videoH)) {
      this.videoW = w;
      this.videoH = h;
      this.lastW = 0;
    }
  }

  // ---- live params ---------------------------------------------------------
  setMirror(b) { this.mirror = !!b; }
  setGlow(g) { this.glow = clamp(g, 0.15, 3); }
  setRingSize(s) { this.ringSize = clamp(s, 0.4, 2); }
  setRingSpeed(s) { this.ringSpeedMul = clamp(s, 0.1, 4); }
  setStarCount(n) { this.rings.setStarCount(n); }
  _updateStarsStat() {
    this.stats.stars = this.rings.stars || 0;
  }

  // ---- mask ingest + motion detection --------------------------------------
  setMask(mask) {
    const { data, width: W, height: H } = mask;
    this._ensureBuffers(W, H);
    this.targetConf.set(data);

    if (!this.hasPrev) {
      this.prevConf.set(data);
      this.hasPrev = true;
      return;
    }

    // Coarse motion sampling -> motion energy + spark emit points.
    const prev = this.prevConf;
    const step = 6;
    let changed = 0;
    let total = 0;
    const pts = this.pendingSparks;
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const i = y * W + x;
        total++;
        const d = Math.abs(data[i] - prev[i]);
        if (d > 0.35) {
          changed++;
          if (pts.length < 40) pts.push([x, y, d]);
        }
      }
    }
    this._raw = clamp(changed / (total * 0.15), 0, 1);
    this.prevConf.set(data);
  }

  _ensureBuffers(W, H) {
    if (W === this.maskW && H === this.maskH) return;
    this.maskW = W;
    this.maskH = H;
    const n = W * H;
    this.targetConf = new Float32Array(n);
    this.prevConf = new Float32Array(n);
    this.smoothConf = new Float32Array(n);
    this.silCanvas.width = W;
    this.silCanvas.height = H;
    this.silImage = this.silCtx.createImageData(W, H);
    this.hasPrev = false;
    this.stats.maskW = W;
    this.stats.maskH = H;
  }

  // ---- layout --------------------------------------------------------------
  _ensureLayout() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === this.lastW && h === this.lastH) return;
    this.lastW = w;
    this.lastH = h;

    // Silhouette framed at ~50% of the canvas height, centered, so the orbital
    // rings comfortably frame the figure with breathing room and pure black space.
    // FULL-SCREEN: map the mask 1:1 to the entire canvas (no centre scaling,
    // cropping or padding) so covering the camera fills the whole screen.
    this.destX = 0;
    this.destY = 0;
    this.destW = w;
    this.destH = h;
    this.cx = w / 2;
    this.cy = h / 2;
    const cssW = window.innerWidth || w;
    this.dpr = cssW > 0 ? w / cssW : 1;

    this.rings.setViewport(this.cx, this.cy, w, h, this.dpr);
  }

  _cellToCanvas(x, y) {
    const u = x / this.maskW;
    const v = y / this.maskH;
    let dx = u * this.canvas.width;
    if (this.mirror) dx = this.canvas.width - dx;
    const dy = v * this.canvas.height;
    return [dx, dy];
  }

  // ---- frame ---------------------------------------------------------------
  frame(timeMs) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const time = timeMs / 1000;
    const dt = Math.min(0.05, this._lastT ? time - this._lastT : 0.016);
    this._lastT = time;

    this._ensureLayout();

    // ease the mask toward the latest target (per render frame => 60fps smooth)
    this._smoothMask();

    // ease motion energy
    const raw = this._raw || 0;
    this.motionEnergy += (raw - this.motionEnergy) * 0.15;
    this.rings.setMotion(this.motionEnergy);
    this.stats.motion = this.motionEnergy;

    // spawn a few sparks from the highest-motion points
    if (this.pendingSparks.length && this.maskW) {
      // pick the strongest few
      this.pendingSparks.sort((a, b) => b[2] - a[2]);
      const n = Math.min(6, this.pendingSparks.length);
      for (let i = 0; i < n; i++) {
        const [mx, my, d] = this.pendingSparks[i];
        const [px, py] = this._cellToCanvas(mx, my);
        const ang = Math.random() * TAU;
        const sp = 120 + d * 260;
        this.rings.spawnSpark(px, py, Math.cos(ang) * sp, Math.sin(ang) * sp - 40);
      }
      this.pendingSparks.length = 0;
    }

    // build hologram silhouette
    this._buildSilhouette(time);

    this.rings.setParams({ speed: this.ringSpeedMul, size: this.ringSize, glow: this.glow });
    this.rings.update(dt, time);
    this.stats.sparks = this.rings.maxSparks;
    this._updateStarsStat();

    // ---- render ----
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    this.rings.renderBehind(ctx); // z < 0
    this._drawSilhouette();
    this.rings.renderFront(ctx); // z >= 0 + paths + sparks + sparks

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  _smoothMask() {
    if (!this.smoothConf) return;
    const k = this.ease;
    const sc = this.smoothConf;
    const tc = this.targetConf;
    const n = sc.length;
    for (let i = 0; i < n; i++) {
      sc[i] += (tc[i] - sc[i]) * k;
    }
  }

  _buildSilhouette(time) {
    if (!this.silImage) return;
    const W = this.maskW;
    const H = this.maskH;
    const sc = this.smoothConf;
    const d = this.silImage.data;
    const gr = this.grain;
    const GN = this.grainN;
    const GM = GN - 1;
    const thr = this.threshold;
    const glow = this.glow;

    const tgt = (time * 60) | 0;
    const g0 = tgt & GM;
    const g1 = (tgt * 3) & GM;
    const g2 = (tgt >> 1) & GM;
    const g3 = (tgt * 5) & GM;

    for (let i = 0; i < W * H; i++) {
      const o = i << 2;
      const c = sc[i];
      // soft alpha edge
      let a = (c - thr + 0.14) / 0.28;
      a = a < 0 ? 0 : a > 1 ? 1 : a;
      if (a <= 0.02) {
        d[o + 3] = 0;
        continue;
      }
      // edge -> interior factor
      let u = (c - thr) / (1 - thr);
      u = u < 0 ? 0 : u > 1 ? 1 : u;

      // colour: soft sky-blue edge -> electric blue -> deep cobalt
      let r, g, b;
      if (u < 0.4) {
        const k = u / 0.4;
        r = EDGE[0] + (BODY[0] - EDGE[0]) * k;
        g = EDGE[1] + (BODY[1] - EDGE[1]) * k;
        b = EDGE[2] + (BODY[2] - EDGE[2]) * k;
      } else {
        const k = (u - 0.4) / 0.6;
        r = BODY[0] + (BODY2[0] - BODY[0]) * k;
        g = BODY[1] + (BODY2[1] - BODY[1]) * k;
        b = BODY[2] + (BODY2[2] - BODY[2]) * k;
      }

      const px = i % W;
      const py = (i / W) | 0;

      // shimmering internal energy grain (denser toward the interior)
      const gv = gr[(((py << 1) + g1) & GM) * GN + (((px << 1) + g0) & GM)];
      const amp = 0.5 * (0.35 + 0.65 * u);
      const m = 1 + (gv - 0.5) * amp;
      r *= m;
      g *= m;
      b *= m;

      // translucent cobalt body
      let aa = a * (0.4 + 0.32 * u) * glow;
      if (aa > 0.72) aa = 0.72;

      // fine twinkling blue-white speckles (denser in the interior)
      const sp = gr[(((py * 3) + g3) & GM) * GN + (((px * 3) + g2) & GM)];
      if (sp > 0.94 && u > 0.22) {
        r = 238;
        g = 246;
        b = 255;
        aa = aa + 0.35 > 0.95 ? 0.95 : aa + 0.35;
      }

      d[o] = r > 255 ? 255 : r;
      d[o + 1] = g > 255 ? 255 : g;
      d[o + 2] = b > 255 ? 255 : b;
      d[o + 3] = aa * 255;
    }

    this.silCtx.putImageData(this.silImage, 0, 0);
  }

  _drawSilhouette() {
    if (!this.silImage) return;
    const ctx = this.ctx;
    const { destX, destY, destW, destH } = this;
    const g = this.glow;

    ctx.save();
    if (this.mirror) {
      ctx.translate(this.cx, 0);
      ctx.scale(-1, 1);
      ctx.translate(-this.cx, 0);
    }
    ctx.imageSmoothingEnabled = true;

    // base (translucent -> occludes ring particles that are behind)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(this.silCanvas, destX, destY, destW, destH);

    // tight, deep-blue outer glow (no huge white bloom)
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.2 * g;
    ctx.drawImage(this.silCanvas, destX - destW * 0.01, destY - destH * 0.01, destW * 1.02, destH * 1.02);
    ctx.globalAlpha = 0.09 * g;
    ctx.drawImage(this.silCanvas, destX - destW * 0.03, destY - destH * 0.03, destW * 1.06, destH * 1.06);

    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
}
