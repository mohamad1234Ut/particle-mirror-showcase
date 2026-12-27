// ui.js — minimal hidden settings drawer (Ring Speed, Silhouette Glow, Ring
// Size, Camera). Hidden by default; toggled with H. Kept intentionally sparse.

const CSS = `
#drawer{position:fixed;top:18px;right:18px;width:264px;max-height:calc(100vh - 36px);overflow:auto;
  background:rgba(4,10,20,.72);border:1px solid rgba(56,189,248,.30);border-radius:14px;
  padding:14px 15px 12px;color:#bfe6ff;font:12px/1.55 ui-monospace,Consolas,monospace;
  -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);z-index:10;
  box-shadow:0 10px 40px rgba(0,0,0,.6), inset 0 0 30px rgba(56,189,248,.05)}
#drawer::-webkit-scrollbar{width:8px}
#drawer::-webkit-scrollbar-thumb{background:rgba(56,189,248,.25);border-radius:4px}
#drawer .hd{display:flex;align-items:center;justify-content:space-between;margin:0 0 10px}
#drawer .hd b{font-size:11px;letter-spacing:2.5px;color:#7dd3fc;text-transform:uppercase;font-weight:700}
#drawer .x{cursor:pointer;color:#5b93ad;font-size:15px;line-height:1;background:none;border:0}
#drawer .x:hover{color:#7dd3fc}
#drawer .row{margin:11px 0}
#drawer .lab{display:flex;justify-content:space-between;margin-bottom:5px;color:#8fd0f0}
#drawer .lab .val{color:#7dd3fc}
#drawer input[type=range]{width:100%;accent-color:#38bdf8;background:transparent}
#drawer select{width:100%;background:#061321;color:#bfe6ff;border:1px solid rgba(56,189,248,.3);
  border-radius:8px;padding:6px;font:inherit;outline:none}
#drawer .sec{margin:14px 0 6px;color:#5b93ad;font-size:10px;letter-spacing:1.6px;text-transform:uppercase}
#drawer .hint{margin-top:13px;padding-top:10px;border-top:1px solid rgba(56,189,248,.14);
  color:#5b93ad;font-size:11px;line-height:1.8}
#drawer .hint kbd{color:#9fe6ff;background:rgba(56,189,248,.1);border:1px solid rgba(56,189,248,.25);
  border-radius:4px;padding:0 5px}
`;

function injectCss() {
  if (document.getElementById('drawer-style')) return;
  const s = document.createElement('style');
  s.id = 'drawer-style';
  s.textContent = CSS;
  document.head.appendChild(s);
}

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
function fmt(s, v) {
  if (s.step && s.step < 1) return v.toFixed(2);
  return String(Math.round(v));
}

/** Copy text to the clipboard, with a legacy fallback. */
export async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.top = '-1000px';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
}

/**
 * cfg: { sliders:[{key,label,min,max,step,value}], cameras, activeCameraId,
 *        onSlider(key,value), onCamera(id) }
 */
export function createControls(cfg) {
  injectCss();

  const root = el('div');
  root.id = 'drawer';
  root.style.display = 'none';

  const hd = el('div', 'hd');
  hd.appendChild(el('b', null, 'Hologram Controls'));
  const closeBtn = el('button', 'x', '&#10005;');
  hd.appendChild(closeBtn);
  root.appendChild(hd);

  const sliderVals = {};
  const sliderInputs = {};
  const sliderSpecs = {};
  for (const s of cfg.sliders) {
    const row = el('div', 'row');
    const lab = el('div', 'lab');
    lab.appendChild(el('span', null, s.label));
    const val = el('span', 'val', fmt(s, s.value));
    lab.appendChild(val);
    sliderVals[s.key] = val;
    sliderSpecs[s.key] = s;
    row.appendChild(lab);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = s.min;
    input.max = s.max;
    input.step = s.step;
    input.value = s.value;
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      val.textContent = fmt(s, v);
      cfg.onSlider(s.key, v);
    });
    sliderInputs[s.key] = input;
    row.appendChild(input);
    root.appendChild(row);
  }

  root.appendChild(el('div', 'sec', 'Camera'));
  const camSel = document.createElement('select');
  camSel.addEventListener('change', () => cfg.onCamera(camSel.value));
  root.appendChild(camSel);

  root.appendChild(
    el(
      'div',
      'hint',
      '<kbd>F</kbd> fullscreen · <kbd>M</kbd> mirror · <kbd>H</kbd> hide · ' +
        '<kbd>P</kbd> fps · <kbd>C</kbd> copy diagnostics',
    ),
  );

  document.body.appendChild(root);

  const api = {
    el: root,
    toggle() {
      api.setVisible(root.style.display === 'none');
    },
    setVisible(v) {
      root.style.display = v ? 'block' : 'none';
    },
    isVisible() {
      return root.style.display !== 'none';
    },
    setSlider(key, value) {
      const input = sliderInputs[key];
      const val = sliderVals[key];
      const spec = sliderSpecs[key];
      if (input) input.value = value;
      if (val && spec) val.textContent = fmt(spec, value);
    },
    setCameras(list, activeId) {
      camSel.innerHTML = '';
      if (!list.length) {
        const o = document.createElement('option');
        o.textContent = 'Default camera';
        o.value = '';
        camSel.appendChild(o);
        return;
      }
      list.forEach((d, i) => {
        const o = document.createElement('option');
        o.value = d.deviceId;
        o.textContent = d.label || `Camera ${i + 1}`;
        camSel.appendChild(o);
      });
      if (activeId) camSel.value = activeId;
    },
  };

  closeBtn.addEventListener('click', () => api.setVisible(false));
  if (cfg.cameras) api.setCameras(cfg.cameras, cfg.activeCameraId);
  return api;
}
