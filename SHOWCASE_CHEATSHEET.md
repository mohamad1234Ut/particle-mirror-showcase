# Particle Mirror — Showcase Cheatsheet
### “Hologram Silhouette + 3D Orbiting Stardust Rings”

## Launch

Double-click **`launch-showcase.bat`** (or run it in a terminal). It will:
1. Build the production bundle (`npm run build`)
2. Start the preview server on **http://localhost:4173**
3. Open Chrome in **app + fullscreen** mode

To stop: close the **“Particle Mirror Server”** console window.

> First run only: Chrome asks for **camera permission** — click **Allow**. It uses a
> dedicated profile (`\.chrome-showcase`) so this is remembered on every future launch.

---

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| **`F`** | Fullscreen on/off |
| **`M`** | Mirror the image (mirror ⇄ direct) |
| **`H`** | Show/hide the settings drawer (hidden by default — screen stays clean) |
| **`P`** | Toggle the FPS / stats readout (hidden by default) |
| **`C`** | Copy a full technical diagnostics report to the clipboard |

---

## Settings drawer (`H`)

Kept intentionally minimal:

- **Ring Speed** — how fast the 3D stardust rings orbit
- **Silhouette Glow** — brightness / bloom of the blue hologram
- **Ring Size** — radius of the orbiting rings around the person
- **Camera** — pick built-in webcam vs external USB cam (e.g. Logitech Brio)

---

## What you should see

- A **glowing electric-blue/cyan hologram silhouette** of each person — a smooth
  translucent body of light (icy-white core → electric-blue edges → soft outer
  bloom), with a subtle internal shimmer so it stays alive even when you stand still.
- **Three intersecting, tilted 3D rings** of fine white/ice-blue/cyan stardust,
  continually rotating on different axes, plus faint gossamer ring trails.
- The rings are **depth-sorted**: stardust passes **behind** the silhouette and in
  **front** of it, so you genuinely appear to be standing *inside* the spinning halo.
- **Motion reactivity:** move a hand and a delicate trail of stardust sparks is
  flung out and swept into the orbiting rings; the rings ripple and spin a touch faster.

---

## Booth notes

- **Everything is remembered.** Camera, Ring Speed, Silhouette Glow, Ring Size and
  mirror state are saved to `localStorage` and restored on reload.
- **Auto-pilot.** The app auto-tunes render resolution and, if FPS stays below 24 for
  >2s, trims the stardust count so the show keeps running smoothly.
- **Runs 100% offline** — model + WASM are bundled locally; no internet needed.
- The image is **mirrored** like a real mirror, on a **pure black** background.
- Exiting fullscreen: press `F` or `Esc`.
