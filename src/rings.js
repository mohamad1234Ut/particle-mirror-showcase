// rings.js — huge, wavy, breathing cosmic loops built ONLY from stardust
// particles (no strokes, no lineTo, no tubes, no blurs-with-lines).
//
// Four intersecting, softly 3D-tilted loops (1 tall vertical oval, 2 diagonal
// crossing loops, 1 wide sweeping horizontal loop) are drawn as multi-strand
// filaments of crisp tiny pinpoints, continuously displaced by layered sine
// waves and gently "breathing" their scale. A very faint pre-rendered glow
// sprite (opacity 0.02–0.05, additive) sits under a subset of particles for a
// misty substrate — no per-particle shadowBlur, so it stays fast.
//
// Depth-sorted by the scene: z<0 behind the silhouette, z>=0 in front.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Silvery pearl-white / pale ice-blue / deep royal blue.
const PALETTE = [
  [238, 246, 255],
  [159, 212, 255],
  [59, 130, 246],
];
const COLOR_STRS = PALETTE.map((c) => `rgb(${c[0]},${c[1]},${c[2]})`);
const GLOW_STRS = PALETTE.map((c) => `rgb(${c[0]},${c[1]},${c[2]})`);
const SPARK_STR = 'rgb(214,238,255)';

function makeGlow(rgb, sizePx = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = sizePx;
  const g = c.getContext('2d');
  const r = sizePx / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0.0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.55)`);
  grad.addColorStop(0.4, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.18)`);
  grad.addColorStop(1.0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(r, r, r, 0, TAU);
  g.fill();
  return c;
}

function rnd(a, b) {
  return a + Math.random() * (b - a);
}

export class Rings {
  constructor({ starCount = 1100 } = {}) {
    this.detail = clamp(starCount / 1100, 0.2, 1.5);

    // Four loops: ux/uy = radii as fractions of screen w/h; az = screen angle.
    this.cfg = [
      { ux: 0.3, uy: 0.45, az: 0.15, depthAmp: 0.28, wav: 0.06, breathe: 0.1, flow: 0.12, cyOff: 0.0, ph: 0.0 },
      { ux: 0.42, uy: 0.38, az: -0.7, depthAmp: 0.4, wav: 0.07, breathe: 0.12, flow: 0.1, cyOff: 0.0, ph: 1.6 },
      { ux: 0.42, uy: 0.38, az: 0.7, depthAmp: 0.4, wav: 0.07, breathe: 0.12, flow: 0.1, cyOff: 0.0, ph: 3.2 },
      { ux: 0.47, uy: 0.3, az: 0.02, depthAmp: 0.3, wav: 0.05, breathe: 0.09, flow: 0.13, cyOff: 0.1, ph: 4.8 },
    ];

    this.loopMaxPer = 1500;
    const total = 4 * this.loopMaxPer;
    this.pLoop = new Uint8Array(total);
    this.pA0 = new Float32Array(total);
    this.pO = new Float32Array(total); // radial strand offset
    this.pSize = new Float32Array(total);
    this.pCol = new Uint8Array(total);
    this.pBright = new Float32Array(total);
    this.pPh = new Float32Array(total);
    this.pPh2 = new Float32Array(total);
    // computed
    this.px = new Float32Array(total);
    this.py = new Float32Array(total);
    this.pz = new Float32Array(total);
    this.pa = new Float32Array(total);

    // Multi-strand filaments: some thin/crisp, some wide/wispy.
    const OFF = [-0.065, -0.03, 0, 0.02, 0.05, 0.078];
    const WID = [0.005, 0.005, 0.008, 0.022, 0.012, 0.04];

    for (let L = 0; L < 4; L++) {
      for (let k = 0; k < this.loopMaxPer; k++) {
        const i = L * this.loopMaxPer + k;
        this.pLoop[i] = L;
        this.pA0[i] = Math.random() * TAU;
        const s = k % 6;
        // gaussian-ish jitter
        const jit = (Math.random() + Math.random() - 1);
        this.pO[i] = OFF[s] + jit * WID[s];
        this.pSize[i] = rnd(0.9, 1.9);
        const r = Math.random();
        this.pCol[i] = r < 0.45 ? 0 : r < 0.85 ? 1 : 2;
        this.pBright[i] = 0.78 + Math.random() * 0.22; // uniform -> less grainy
        this.pPh[i] = Math.random() * TAU;
        this.pPh2[i] = Math.random() * TAU;
      }
    }

    // Pole convergence clusters (top + bottom).
    this.poleMax = 560; // soft, visible convergence clusters (between 800 and 320)
    this.qSide = new Uint8Array(this.poleMax);
    this.qDx = new Float32Array(this.poleMax);
    this.qDy = new Float32Array(this.poleMax);
    this.qSize = new Float32Array(this.poleMax);
    this.qCol = new Uint8Array(this.poleMax);
    this.qBright = new Float32Array(this.poleMax);
    this.qPh = new Float32Array(this.poleMax);
    this.qx = new Float32Array(this.poleMax);
    this.qy = new Float32Array(this.poleMax);
    this.qz = new Float32Array(this.poleMax);
    this.qa = new Float32Array(this.poleMax);
    for (let i = 0; i < this.poleMax; i++) {
      this.qSide[i] = i % 2;
      const ang = Math.random() * TAU;
      const rad = Math.pow(Math.random(), 0.6); // denser toward centre
      this.qDx[i] = Math.cos(ang) * rad;
      this.qDy[i] = Math.sin(ang) * rad;
      this.qSize[i] = rnd(0.6, 1.6);
      const r = Math.random();
      this.qCol[i] = r < 0.55 ? 0 : r < 0.9 ? 1 : 2;
      this.qBright[i] = 0.5 + Math.random() * 0.5;
      this.qPh[i] = Math.random() * TAU;
    }

    this.glowSprites = PALETTE.map((c) => makeGlow(c));

    // params / viewport
    this.speed = 1;
    this.sizeMul = 1;
    this.glow = 1;
    this.motionEnergy = 0;
    this.boost = 1;
    this.cx = 0;
    this.cy = 0;
    this.W = 1920;
    this.H = 1080;
    this.dpr = 1;

    // sparks
    this.maxSparks = 260;
    this.spx = new Float32Array(this.maxSparks);
    this.spy = new Float32Array(this.maxSparks);
    this.spvx = new Float32Array(this.maxSparks);
    this.spvy = new Float32Array(this.maxSparks);
    this.slife = new Float32Array(this.maxSparks);
    this.sparkHead = 0;

    this.stars = 0;
  }

  setParams({ speed, size, glow }) {
    if (speed != null) this.speed = speed;
    if (size != null) this.sizeMul = size;
    if (glow != null) this.glow = glow;
  }
  setViewport(cx, cy, w, h, dpr) {
    this.cx = cx;
    this.cy = cy;
    this.W = w;
    this.H = h;
    this.dpr = dpr;
  }
  setStarCount(n) {
    this.detail = clamp(n / 1100, 0.2, 1.5);
  }
  setMotion(energy) {
    // Person-motion is intentionally NOT coupled to the orbit speed: the loops
    // glide smoothly and constantly regardless of what the person does.
    this.motionEnergy = energy;
    this.boost = 1;
  }

  spawnSpark(x, y, vx, vy) {
    const i = this.sparkHead;
    this.sparkHead = (this.sparkHead + 1) % this.maxSparks;
    this.spx[i] = x;
    this.spy[i] = y;
    this.spvx[i] = vx;
    this.spvy[i] = vy;
    this.slife[i] = 1;
  }

  update(dt, time) {
    const cx = this.cx, cy = this.cy, W = this.W, H = this.H;
    const sizeMul = this.sizeMul;
    const boost = this.boost;
    const t = time * this.speed;
    const azDrift = time * 0.015;

    this.loopActive = Math.max(150, Math.round(this.loopMaxPer * this.detail));

    for (let L = 0; L < 4; L++) {
      const cfg = this.cfg[L];
      const az = cfg.az + azDrift;
      const ca = Math.cos(az), sa = Math.sin(az);
      const rx = cfg.ux * W * sizeMul;
      const ry = cfg.uy * H * sizeMul;
      const cyOff = cfg.cyOff * H;

      for (let k = 0; k < this.loopActive; k++) {
        const i = L * this.loopMaxPer + k;
        const a = this.pA0[i] + t * cfg.flow * boost;
        const ph = this.pPh[i], ph2 = this.pPh2[i];

        // layered sine waves => organic wavy radius + perpendicular displacement
        const wA = 0.6 * Math.sin(a * 3 + t * 0.6 + ph) + 0.4 * Math.sin(a * 5 - t * 0.45 + ph * 1.7);
        const breath = 1 + cfg.breathe * Math.sin(t * 0.22 + ph2);
        const lr = (1 + this.pO[i]) * (1 + cfg.wav * wA) * breath;
        const perp = cfg.wav * 0.6 * Math.sin(a * 4 + t * 0.5 + ph2);

        const lx = Math.cos(a) * lr + Math.cos(a + 1.5708) * perp;
        const ly = Math.sin(a) * lr + Math.sin(a + 1.5708) * perp;

        const ex = lx * rx;
        const ey = ly * ry;
        let sx = cx + ex * ca - ey * sa;
        let sy = cy + ex * sa + ey * ca + cyOff;

        const z = cfg.depthAmp * Math.sin(a + t * 0.05);
        const s = 1 + 0.16 * z;
        sx = cx + (sx - cx) * s;
        sy = cy + (sy - cy) * s;

        this.px[i] = sx;
        this.py[i] = sy;
        this.pz[i] = z;
        const tw = 0.92 + 0.08 * Math.sin(t * 1.1 + ph2); // slow, subtle shimmer (less noisy)
        this.pa[i] = this.pBright[i] * tw * (z < 0 ? 0.5 : 1) * (0.85 + 0.15 * this.glow);
      }
    }

    // ---- pole clusters ----
    this.poleActive = Math.max(80, Math.round(this.poleMax * this.detail));
    const poleR = 0.075 * H * sizeMul;
    for (let i = 0; i < this.poleActive; i++) {
      const side = this.qSide[i];
      const pcy = side === 0 ? cy - 0.37 * H * sizeMul : cy + 0.37 * H * sizeMul;
      const ang = this.qPh[i] + time * (side === 0 ? 0.18 : -0.15);
      const dx = this.qDx[i] * Math.cos(ang) - this.qDy[i] * Math.sin(ang);
      const dy = this.qDx[i] * Math.sin(ang) + this.qDy[i] * Math.cos(ang);
      this.qx[i] = cx + dx * poleR;
      this.qy[i] = pcy + dy * poleR;
      this.qz[i] = 0.35 * Math.sin(this.qPh[i] + time * 0.4);
      const tw = 0.85 + 0.15 * Math.sin(time * 1.4 + this.qPh[i]);
      this.qa[i] = this.qBright[i] * tw * (0.8 + 0.2 * this.glow);
    }

    this.stars = this.loopActive * 4 + this.poleActive;

    // ---- sparks: drift into the loops (toward centre) ----
    const drag = 0.985, attr = 70, swirl = 110;
    for (let i = 0; i < this.maxSparks; i++) {
      if (this.slife[i] <= 0) continue;
      const dx = cx - this.spx[i];
      const dy = cy - this.spy[i];
      const d = Math.hypot(dx, dy) + 1e-3;
      const nx = dx / d, ny = dy / d;
      this.spvx[i] += (nx * attr - ny * swirl) * dt;
      this.spvy[i] += (ny * attr + nx * swirl) * dt;
      this.spvx[i] *= drag;
      this.spvy[i] *= drag;
      this.spx[i] += this.spvx[i] * dt;
      this.spy[i] += this.spvy[i] * dt;
      this.slife[i] -= dt * 0.46; // linger ~20% longer before drifting back
    }
  }

  _drawLoopPoints(ctx, behind) {
    const { px, py, pz, pa, pSize, pCol } = this;
    ctx.globalCompositeOperation = 'lighter';
    for (let L = 0; L < 4; L++) {
      for (let k = 0; k < this.loopActive; k++) {
        const i = L * this.loopMaxPer + k;
        const z = pz[i];
        if (behind ? z >= 0 : z < 0) continue;
        const a = pa[i] * 1.5; // ~1.5x brighter loop filaments
        if (a <= 0.02) continue;
        const s = pSize[i];
        ctx.globalAlpha = a > 1 ? 1 : a;
        ctx.fillStyle = COLOR_STRS[pCol[i]];
        ctx.fillRect(px[i], py[i], s, s);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  _drawLoopGlow(ctx, behind) {
    // faint soft substrate under a subset of particles
    const { px, py, pz, pa, pCol } = this;
    ctx.globalCompositeOperation = 'lighter';
    const d = 30;
    for (let L = 0; L < 4; L++) {
      for (let k = 0; k < this.loopActive; k += 14) {
        const i = L * this.loopMaxPer + k;
        const z = pz[i];
        if (behind ? z >= 0 : z < 0) continue;
        const a = pa[i];
        if (a <= 0.02) continue;
        ctx.globalAlpha = 0.053 * a; // was 0.035 -> ~1.5x soft substrate
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  _drawPoles(ctx, behind) {
    const { qx, qy, qz, qa, qSize, qCol } = this;
    const n = this.poleActive || 0;
    ctx.globalCompositeOperation = 'lighter';
    // soft convergence glow
    const d = 46;
    for (let i = 0; i < n; i++) {
      const z = qz[i];
      if (behind ? z >= 0 : z < 0) continue;
      ctx.globalAlpha = 0.045 * qa[i]; // soft, visible convergence glow
      ctx.drawImage(this.glowSprites[qCol[i]], qx[i] - d / 2, qy[i] - d / 2, d, d);
    }
    // crisp points
    for (let i = 0; i < n; i++) {
      const z = qz[i];
      if (behind ? z >= 0 : z < 0) continue;
      const a = qa[i] * 0.8; // soft but clearly visible points
      const s = qSize[i];
      ctx.globalAlpha = a > 1 ? 1 : a;
      ctx.fillStyle = COLOR_STRS[qCol[i]];
      ctx.fillRect(qx[i], qy[i], s, s);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  _drawSparks(ctx) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = SPARK_STR;
    for (let i = 0; i < this.maxSparks; i++) {
      const l = this.slife[i];
      if (l <= 0) continue;
      const a = clamp(l, 0, 1) * 1.0; // brighter spark trails
      ctx.globalAlpha = a;
      ctx.fillRect(this.spx[i] - 1.2, this.spy[i] - 1.2, 2.4, 2.4);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  renderBehind(ctx) {
    this._drawLoopGlow(ctx, true);
    this._drawLoopPoints(ctx, true);
    this._drawPoles(ctx, true);
  }

  renderFront(ctx) {
    this._drawLoopGlow(ctx, false);
    this._drawLoopPoints(ctx, false);
    this._drawPoles(ctx, false);
    this._drawSparks(ctx);
  }
}
