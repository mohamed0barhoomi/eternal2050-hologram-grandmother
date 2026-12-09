// ETERNAL 2050 — classmates who join from their phones appear as hologram characters next to the visitor
import * as THREE from 'three';
import { Avatar } from './avatars.js';

const SLOTS = [[3.2, 22], [3.2, -22], [3.6, 34], [3.6, -34], [4.4, 14], [4.4, -14], [4.8, 26], [4.8, -26],
  [5.4, 8], [5.4, -8], [5.8, 19], [5.8, -19], [3.4, 46], [3.4, -46], [6.4, 32], [6.4, -32]];
export const POLL = { question: 'Would you meet a hologram of a loved one who passed away?', options: ['Yes', 'No', 'Only with strict rules'] };

export class Guests {
  constructor({ scene, ui, ctx }) {
    this.scene = scene; this.ui = ui; this.ctx = ctx; this.chain = Promise.resolve(); this.figs = new Map(); this.queue = []; this.joined = []; this.poll = { open: false }; this.url = '';
    this.panel = document.createElement('div'); this.panel.id = 'joinpanel';
    this.panel.innerHTML = '<div class="jt">JOIN THE EXHIBITION</div><img id="joinqr" alt="QR code"><div id="joinurl"></div><div class="jl">Laptop (3D character)</div><div id="playurl"></div><div id="joincount">No classmates yet</div><div class="jk"><kbd>J</kbd> hide · <kbd>O</kbd> poll</div>';
    this.pollEl = document.createElement('div'); this.pollEl.id = 'pollpanel'; this.pollEl.className = 'hidden';
    const hud = document.getElementById('hud'); hud.append(this.panel, this.pollEl);
    this.connect();
  }
  connect() {
    const es = new EventSource('/api/host/stream');
    es.addEventListener('hello', e => { const d = JSON.parse(e.data); this.url = d.url; this.panel.querySelector('#joinurl').textContent = d.url.replace(/^http:\/\//, ''); this.panel.querySelector('#playurl').textContent = (d.play || '').replace(/^http:\/\//, ''); this.panel.querySelector('#joinqr').src = '/api/host/qr.svg?' + Date.now(); d.guests.forEach(g => this.add(g, false)); this.setPoll(d.poll); });
    es.addEventListener('join', e => { const g = JSON.parse(e.data); this.add(g, true); this.ui.toast(`${g.name} joined the exhibition`, 2500); });
    es.addEventListener('leave', e => this.remove(JSON.parse(e.data).id));
    es.addEventListener('say', e => { const d = JSON.parse(e.data); this.figs.get(d.id)?.say(d.text, this.t || 0); this.queue.push(d); });
    es.addEventListener('act', e => { const d = JSON.parse(e.data); this.figs.get(d.id)?.act(d.kind, this.t || 0); });
    es.addEventListener('poll', e => this.setPoll(JSON.parse(e.data)));
  }
  add(g, greet) {
    if (this.figs.has(g.id)) return;
    const f = new Avatar(this.ctx, { id: g.id, name: g.name, avatar: g.avatar, host: false }); f.phone = true; this.figs.set(g.id, f);
    this.chain = this.chain.then(() => f.removed ? null : f.load()).catch(e => console.warn('guest avatar', e));
    if (greet) this.joined.push(g.name); this.count();
  }
  remove(id) { const f = this.figs.get(id); if (!f) return; f.dispose(); this.figs.delete(id); this.count(); }
  count() { const names = [...(this.worldNames?.() || []), ...[...this.figs.values()].map(f => f.name)], n = names.length; this.panel.querySelector('#joincount').textContent = n ? `${n} classmate${n > 1 ? 's' : ''} here: ${names.join(', ')}` : 'No classmates yet'; }
  togglePanel() { this.panel.classList.toggle('hidden'); }
  async togglePoll() { await fetch('/api/host/poll', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.poll.open ? { open: false } : { open: true, ...POLL }) }); }
  hand(i, delta) { if (this.poll.open && i < this.poll.options.length) fetch('/api/host/poll', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hand: i, delta }) }); }
  setPoll(p) {
    this.poll = p; this.pollEl.classList.toggle('hidden', !p.open); if (!p.open) return;
    const total = p.counts.reduce((a, b) => a + b, 0) || 1;
    this.pollEl.innerHTML = `<div class="pq">${esc(p.question)}</div>` + p.options.map((o, i) => `<div class="pr"><span class="pl">${i + 1}. ${esc(o)}</span><span class="pb"><i style="width:${(100 * p.counts[i] / total).toFixed(0)}%"></i></span><span class="pc">${p.counts[i]}</span></div>`).join('') +
      `<div class="pf">Vote on your phone · or raise your hand (presenter adds with 1 2 3) · <kbd>O</kbd> close</div>`;
  }
  // next guest message for Iness, once she is free
  next() { return this.queue.shift(); }
  takeJoined() { const j = this.joined; this.joined = []; return j; }
  update(dt, t, playerPos, herPos, show, blocked, world) {
    this.t = t; let i = 0;
    const dir = new THREE.Vector3().subVectors(herPos, playerPos).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, -1); dir.normalize();
    for (const f of this.figs.values()) {
      const [r0, a] = SLOTS[i % SLOTS.length]; i++;
      const v = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(a));
      let r = r0, goal = playerPos.clone().addScaledVector(v, r);
      while (blocked && r > 1 && blocked(goal.x, goal.z)) { r -= 0.3; goal = playerPos.clone().addScaledVector(v, r); }
      goal.y = playerPos.y;
      // they stand in a half circle around the meeting, facing Iness, and walk along when the group moves
      f.has = show; f.world = show ? world : 'none';
      if (!f.loaded) { f.target.copy(goal); continue; }
      const far = f.holo.root.position.distanceTo(goal);
      if (far > 6 || !f.placed) { f.target.copy(goal); f.holo.root.position.copy(goal); f.placed = true; }
      else f.target.lerp(goal, Math.min(1, dt * 1.6));
      f.moving = far > 0.35;
      f.yaw = f.moving ? Math.atan2(goal.x - f.target.x, goal.z - f.target.z) || f.yaw : Math.atan2(herPos.x - f.target.x, herPos.z - f.target.z);
      f.update(dt, t, world);
    }
  }
  // where each phone visitor stands, for the laptops' screens
  poses() { return [...this.figs.values()].filter(f => f.loaded && f.has).map(f => ({ id: 'g_' + f.id, p: [+f.target.x.toFixed(3), +f.target.y.toFixed(3), +f.target.z.toFixed(3), +(f.yaw - Math.PI).toFixed(3), 0], mv: f.moving, w: f.world })); }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
