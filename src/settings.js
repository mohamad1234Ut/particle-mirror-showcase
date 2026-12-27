// settings.js — persists booth calibration (camera, theme, sliders, toggles)
// in localStorage so a reload remembers the setup.

const KEY = 'particle-mirror.settings.v1';

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

let saveTimer = null;
let pending = {};

/** Merge a patch into the stored settings (debounced write). */
export function saveSettings(patch) {
  Object.assign(pending, patch);
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 250);
}

function flush() {
  saveTimer = null;
  if (!Object.keys(pending).length) return;
  try {
    const cur = loadSettings();
    localStorage.setItem(KEY, JSON.stringify({ ...cur, ...pending }));
  } catch (e) {
    /* ignore quota / privacy errors */
  }
  pending = {};
}

// Make sure a final change lands even if the tab closes mid-debounce.
window.addEventListener('beforeunload', flush);
