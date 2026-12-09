// name tags and speech bubbles drawn on canvas
import * as THREE from 'three';

export function labelTexture(text, color, font = 44, maxW = 0) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = `600 ${font}px Segoe UI, sans-serif`;
  let lines = [text];
  if (maxW) { lines = []; let cur = ''; for (const w of text.split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); lines = lines.slice(0, 4); }
  const w = Math.ceil(Math.max(...lines.map(l => g.measureText(l).width))) + 40, h = lines.length * font * 1.25 + 24;
  c.width = w; c.height = h;
  g.fillStyle = 'rgba(2,10,20,0.72)'; g.strokeStyle = color; g.lineWidth = 3;
  g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 16); g.fill(); g.stroke();
  g.font = `600 ${font}px Segoe UI, sans-serif`; g.fillStyle = maxW ? '#eafcff' : color; g.textBaseline = 'top';
  lines.forEach((l, i) => g.fillText(l, 20, 12 + i * font * 1.25));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, aspect: w / h, lines: lines.length };
}
export function sprite(t, height) {
  const m = new THREE.SpriteMaterial({ map: t.tex, transparent: true, depthWrite: false, toneMapped: false });
  const s = new THREE.Sprite(m); s.scale.set(height * t.aspect, height, 1); s.renderOrder = 10; return s;
}
