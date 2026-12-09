// Procedural textures (no external downloads needed)
import * as THREE from 'three';

let maxAniso = 8;
export function setAniso(a) { maxAniso = a; }

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// value noise
function makeNoise(seed = 1) {
  const p = new Uint8Array(512); let s = seed * 9301 + 49297;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const perm = [...Array(256).keys()].sort(() => rnd() - 0.5);
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const fade = t => t * t * (3 - 2 * t);
  const g = (x, y) => p[(p[x & 255] + y) & 511] / 255;
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1);
    const u = fade(xf), v = fade(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
export const noise2 = makeNoise(7);
export function fbm(x, y, oct = 5) { let v = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { v += a * noise2(x * f, y * f); f *= 2.03; a *= 0.5; } return v; }

function pixels(size, fn, srgb = true, repeat = 1) {
  const [c, ctx] = canvas(size); const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b] = fn(x / size, y / size, x, y); const i = (y * size + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); return tex(c, repeat, srgb);
}
// tileable fbm via wrapping coordinates
function tfbm(u, v, scale, oct = 5) {
  const a = fbm(u * scale, v * scale, oct), b = fbm((u - 1) * scale, v * scale, oct), c = fbm(u * scale, (v - 1) * scale, oct), d = fbm((u - 1) * scale, (v - 1) * scale, oct);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

export function grassTexture() {
  return pixels(512, (u, v) => {
    const n = tfbm(u, v, 8), m = tfbm(u, v, 40, 3);
    const k = 0.55 + n * 0.6 + m * 0.25;
    return [28 * k, 62 * k + 10, 30 * k];
  }, true, 60);
}
export function stoneTiles() {
  return pixels(512, (u, v) => {
    const tu = (u * 4) % 1, tv = (v * 2) % 1;
    const seam = Math.min(tu, 1 - tu, tv, 1 - tv) < 0.012 ? 0.55 : 1;
    const n = 0.85 + tfbm(u, v, 30, 4) * 0.25;
    const k = seam * n;
    return [196 * k, 196 * k, 204 * k];
  }, true, 1);
}
export function woodFloor() {
  return pixels(1024, (u, v) => {
    const plank = Math.floor(u * 8), off = (plank * 0.37) % 1;
    const vv = (v + off) % 1, seam = (u * 8 % 1) < 0.012 || (vv * 2 % 1) < 0.004 ? 0.6 : 1;
    const grain = Math.sin((u * 8 % 1) * 40 + noise2(u * 30, vv * 4 + plank) * 8) * 0.5 + 0.5;
    const tone = 0.82 + ((plank * 7919) % 13) / 60 + grain * 0.08 + tfbm(u, v, 20, 3) * 0.1;
    const k = tone * seam;
    return [205 * k, 160 * k, 118 * k];
  }, true, 3);
}
export function marble() {
  return pixels(1024, (u, v) => {
    const n = tfbm(u, v, 3, 6);
    const vein = Math.pow(Math.abs(Math.sin((u * 4 + v * 2 + n * 4) * Math.PI)), 0.12);
    const k = 0.86 + vein * 0.12 + tfbm(u, v, 25, 3) * 0.04;
    const g = 1 - (1 - vein) * 0.35;
    return [236 * k * g, 234 * k * g, 230 * k * g];
  }, true, 1);
}
export function fabric(r, g, b) {
  return pixels(256, (u, v, x, y) => {
    const w = ((x % 4 < 2) ^ (y % 4 < 2)) ? 0.94 : 1.04; const n = 0.92 + tfbm(u, v, 16, 3) * 0.15;
    return [r * w * n, g * w * n, b * w * n];
  }, true, 6);
}
export function plaster() {
  return pixels(512, (u, v) => { const k = 0.93 + tfbm(u, v, 12, 4) * 0.08; return [242 * k, 236 * k, 226 * k]; }, true, 4);
}
export function walnut() {
  return pixels(512, (u, v) => {
    const grain = Math.sin(v * 120 + noise2(u * 6, v * 30) * 10) * 0.5 + 0.5;
    const k = 0.75 + grain * 0.15 + tfbm(u, v, 10, 3) * 0.15; return [96 * k, 62 * k, 40 * k];
  }, true, 2);
}
export function waterNormals() {
  const size = 256, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, e = 1 / size;
    const h = (a, b) => tfbm(a, b, 6, 5);
    const dx = (h(u + e, v) - h(u - e, v)) * 6, dy = (h(u, v + e) - h(u, v - e)) * 6;
    const nz = 1 / Math.hypot(dx, dy, 1); const i = (y * size + x) * 4;
    data[i] = (-dx * nz * 0.5 + 0.5) * 255; data[i + 1] = (-dy * nz * 0.5 + 0.5) * 255; data[i + 2] = (nz * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
export function leafSprite(color = '#e7a6d8') {
  const [c, ctx] = canvas(128);
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 48;
    const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r;
    ctx.fillStyle = color; ctx.globalAlpha = 0.5 + Math.random() * 0.5;
    ctx.beginPath(); ctx.ellipse(x, y, 7 + Math.random() * 6, 4 + Math.random() * 3, Math.random() * 3, 0, Math.PI * 2); ctx.fill();
  }
  return tex(c);
}
export function glowSprite() {
  const [c, ctx] = canvas(64); const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); return tex(c);
}
export function memorialScreen(name, years, line, accent = '#6fe3ff', portrait = true) {
  const [c, ctx] = canvas(512, 1024);
  const bg = ctx.createLinearGradient(0, 0, 0, 1024); bg.addColorStop(0, '#04121f'); bg.addColorStop(0.5, '#0a2b45'); bg.addColorStop(1, '#03101b');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 1024);
  // rays
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 60; i++) { ctx.strokeStyle = `rgba(90,210,255,${Math.random() * 0.08})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(256, 380); const a = Math.random() * Math.PI * 2; ctx.lineTo(256 + Math.cos(a) * 700, 380 + Math.sin(a) * 700); ctx.stroke(); }
  if (portrait) {
    const g = ctx.createRadialGradient(256, 380, 10, 256, 380, 230); g.addColorStop(0, 'rgba(120,230,255,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 100, 512, 560);
    // tree of life glyph
    ctx.strokeStyle = 'rgba(200,245,255,.9)'; ctx.lineWidth = 3; ctx.shadowColor = accent; ctx.shadowBlur = 18;
    const branch = (x, y, a, l, d) => { if (d === 0) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; ctx.lineWidth = d * 0.9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke(); branch(x2, y2, a - 0.45, l * 0.72, d - 1); branch(x2, y2, a + 0.45, l * 0.72, d - 1); };
    branch(256, 560, -Math.PI / 2, 95, 7);
    ctx.beginPath(); ctx.moveTo(256, 560); ctx.lineTo(220, 600); ctx.moveTo(256, 560); ctx.lineTo(292, 600); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 20; ctx.shadowColor = accent;
  ctx.fillStyle = '#eafcff'; ctx.textAlign = 'center';
  ctx.font = '300 64px Segoe UI'; ctx.fillText(name, 256, 740);
  ctx.font = '300 28px Segoe UI'; ctx.fillStyle = '#9fe8ff'; ctx.fillText(years, 256, 790);
  ctx.font = 'italic 300 26px Segoe UI'; ctx.fillStyle = '#cdeffa'; ctx.fillText(line, 256, 860);
  ctx.shadowBlur = 0; ctx.font = '16px Segoe UI'; ctx.fillStyle = 'rgba(140,220,255,.6)'; ctx.fillText('ETERNAL · HOLOGRAPHIC MEMORIAL', 256, 970);
  ctx.strokeStyle = 'rgba(120,225,255,.5)'; ctx.lineWidth = 2; ctx.strokeRect(14, 14, 484, 996);
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
export function textPanel(w, h, draw) {
  const [c, ctx] = canvas(w, h); draw(ctx, w, h); const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.userData.redraw = (fn) => { ctx.clearRect(0, 0, w, h); fn(ctx, w, h); t.needsUpdate = true; }; return t;
}
export function windowLights() {
  return pixels(256, (u, v, x, y) => {
    const cx = Math.floor(x / 8), cy = Math.floor(y / 6);
    const on = noise2(cx * 3.1, cy * 7.7) > 0.55; const edge = (x % 8 < 2) || (y % 6 < 2);
    if (edge || !on) return [8, 12, 20];
    const w = noise2(cx, cy * 2) > 0.5; return w ? [255, 200, 130] : [170, 220, 255];
  }, true, 1);
}
