import { useState, useEffect, useRef } from 'react';

const THEMES = [
  { name: 'Cyan',     bg: '#08080f', binder: '#0c0c1a', accent: '#00f0ff' },
  { name: 'Magenta',  bg: '#0f0810', binder: '#1a0c1c', accent: '#ff2d78' },
  { name: 'Volt',     bg: '#0a0b08', binder: '#14160c', accent: '#c8ff00' },
  { name: 'Ultraviolet', bg: '#0a0812', binder: '#120c1e', accent: '#8b5cf6' },
  { name: 'Plasma',   bg: '#0f0a08', binder: '#1c120c', accent: '#ff6b2d' },
  { name: 'Jade',     bg: '#080f0c', binder: '#0c1a14', accent: '#00ffa3' },
];

const STORAGE_KEY = 'binder-theme';

function hexToSpineMid(hex) {
  // Lighten the binder color slightly for the spine gradient
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 0xff) + 40);
  const g = Math.min(255, ((n >> 8) & 0xff) + 40);
  const b = Math.min(255, (n & 0xff) + 40);
  return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
}

function hexLighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 0xff) + amount);
  const g = Math.min(255, ((n >> 8) & 0xff) + amount);
  const b = Math.min(255, (n & 0xff) + amount);
  return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 0xff}, ${(n >> 8) & 0xff}, ${n & 0xff}`;
}

function applyTheme({ bg, binder, accent }) {
  const root = document.documentElement;
  root.style.setProperty('--color-bg', bg);
  root.style.setProperty('--color-binder', binder);
  root.style.setProperty('--color-accent', accent);
  root.style.setProperty('--accent-rgb', hexToRgb(accent));
  root.style.setProperty('--color-surface', hexLighten(binder, 20));
  root.style.setProperty('--color-surface-deep', hexLighten(binder, 10));
  root.style.setProperty('--color-spine-mid', hexToSpineMid(binder));
}

export default function ColorThemer() {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || THEMES[0];
  const [open, setOpen] = useState(false);
  const [bg, setBg] = useState(saved.bg);
  const [binder, setBinder] = useState(saved.binder);
  const [accent, setAccent] = useState(saved.accent);
  const panelRef = useRef(null);

  // Apply on mount
  useEffect(() => {
    applyTheme({ bg, binder, accent });
  }, []);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const update = (newBg, newBinder, newAccent) => {
    setBg(newBg); setBinder(newBinder); setAccent(newAccent);
    applyTheme({ bg: newBg, binder: newBinder, accent: newAccent });
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bg: newBg, binder: newBinder, accent: newAccent }));
  };

  const pickTheme = (t) => update(t.bg, t.binder, t.accent);

  return (
    <div className="color-themer" ref={panelRef}>
      <button
        className="color-themer-btn"
        onClick={() => setOpen(o => !o)}
        title="Change colors"
      >
        🎨
      </button>

      {open && (
        <div className="color-themer-panel">
          <p className="color-themer-title">Theme</p>

          <div className="color-themer-presets">
            {THEMES.map(t => (
              <button
                key={t.name}
                className="color-preset"
                title={t.name}
                style={{ background: t.binder, borderColor: t.accent }}
                onClick={() => pickTheme(t)}
              />
            ))}
          </div>

          <div className="color-themer-pickers">
            <label>
              <span>Background</span>
              <input type="color" value={bg}
                onChange={e => update(e.target.value, binder, accent)} />
            </label>
            <label>
              <span>Binder</span>
              <input type="color" value={binder}
                onChange={e => update(bg, e.target.value, accent)} />
            </label>
            <label>
              <span>Accent</span>
              <input type="color" value={accent}
                onChange={e => update(bg, binder, e.target.value)} />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
