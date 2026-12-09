// ETERNAL 2050 — the other people in the world: each one is a holographic character (gold or green)
// that walks where they walk, shows their name, and speaks in bubbles when they type to Iness.
import * as THREE from 'three';
import { Hologram } from './hologram.js';
import { labelTexture, sprite } from './labels.js';

export const CHARACTERS = {
  brunette:  { url: '/assets/brunette.glb',  body: 'F', tint: 'gold',  color: '#ffc870', title: 'Aurora', desc: 'Woman · gold hologram' },
  avatarsdk: { url: '/assets/avatarsdk.glb', body: 'M', tint: 'green', color: '#7dffb0', title: 'Atlas',  desc: 'Man · green hologram' },
};
const WALK = '/assets/walking.fbx';

export class Avatar {
  constructor(ctx, info) {
    this.ctx = ctx; this.id = info.id; this.name = info.name; this.host = info.host;
    this.ch = CHARACTERS[info.avatar] || CHARACTERS.brunette;
    this.holo = new Hologram(ctx, { url: this.ch.url, body: this.ch.body, tint: this.ch.tint, name: 'player-' + info.id, particles: 1800, light: false });
    this.target = new THREE.Vector3(); this.yaw = 0; this.world = ''; this.moving = false; this.anim = false; this.stillFor = 0;
    this.loaded = false; this.has = false; this.floaters = []; this.bubble = null; this.bubbleUntil = 0;
    this.anchor = new THREE.Object3D(); // head height: where Iness looks when she answers this person
    if (info.pose) this.setPose(info.pose);
  }
  async load() {
    await this.holo.load();
    const r = this.holo.root; r.add(this.anchor); this.anchor.position.y = 1.6;
    const tag = (this.host ? '★ ' : '') + this.name;
    this.label = sprite(labelTexture(tag, this.ch.color), 0.2); this.label.position.y = 2.02; r.add(this.label);
    this.ctx.scene.add(r);
    this.holo.root.position.copy(this.target); this.holo.root.rotation.y = this.yaw; this.holo.u.uBaseY.value = this.target.y;
    this.loaded = true;
    if (this.removed) { this.dispose(); return; }
    this.holo.materialize(2600);
  }
  setPose(pose) {
    const [x, y, z, yaw] = pose.p; this.target.set(x, y, z); this.yaw = yaw + Math.PI; this.moving = !!pose.mv; this.world = pose.w; this.has = true;
  }
  say(text, t) {
    if (!this.loaded) return; const r = this.holo.root;
    if (this.bubble) { r.remove(this.bubble); this.bubble.material.map.dispose(); }
    const tx = labelTexture(text, this.ch.color, 34, 520); this.bubble = sprite(tx, 0.12 * tx.lines + 0.07);
    this.bubble.position.y = 2.22 + this.bubble.scale.y / 2; r.add(this.bubble); this.bubbleUntil = t + 9;
    this.holo.head.lookAtCamera?.(1500);
  }
  act(kind, t) {
    if (!this.loaded) return;
    if (kind === 'wave') this.holo.head.playGesture('handup', 2.2, Math.random() < 0.5);
    else this.holo.head.playGesture('thumbup', 2.0);
    const tx = labelTexture(kind === 'heart' ? '❤' : '👋', this.ch.color, 64);
    const s = sprite(tx, 0.32); s.position.set(0, 2.0, 0); s.userData.t0 = t; this.holo.root.add(s); this.floaters.push(s);
  }
  update(dt, t, myWorld) {
    if (!this.loaded) return;
    const r = this.holo.root; const show = this.has && this.world === myWorld; r.visible = show;
    if (!show) return;
    const d = r.position.distanceTo(this.target);
    if (d > 4) r.position.copy(this.target); else r.position.lerp(this.target, Math.min(1, dt * 8));
    let dy = this.yaw - r.rotation.y; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    r.rotation.y += dy * Math.min(1, dt * 8); this.holo.u.uBaseY.value = r.position.y;
    // walking animation while they move (with a small grace period so it does not flicker)
    this.stillFor = this.moving ? 0 : this.stillFor + dt;
    if (this.moving && !this.anim) { this.anim = true; this.holo.head.playAnimation(WALK, null, 600); }
    else if (!this.moving && this.anim && this.stillFor > 0.25) { this.anim = false; this.holo.head.stopAnimation(); }
    this.holo.update(dt, t, null);
    if (this.bubble && t > this.bubbleUntil) { r.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble = null; }
    this.floaters = this.floaters.filter(s => { const k = (t - s.userData.t0) / 2.2; if (k >= 1) { r.remove(s); s.material.map.dispose(); return false; } s.position.y = 2.0 + k * 1.0; s.material.opacity = 1 - k; return true; });
  }
  dispose() {
    this.removed = true; if (!this.loaded) return;
    this.ctx.scene.remove(this.holo.root); this.ctx.scene.remove(this.holo.particles);
    try { this.holo.head.stop?.(); } catch {}
  }
}

export class Players {
  constructor(ctx) { this.ctx = ctx; this.map = new Map(); this.chain = Promise.resolve(); this.t = 0; }
  add(info) {
    if (this.map.has(info.id)) return;
    if (this.map.size >= 10) { console.info('[players] more than 10 characters: not drawing', info.name); return; } // keeps weak laptops smooth
    const a = new Avatar(this.ctx, info); this.map.set(info.id, a);
    // load one character at a time so nobody's screen freezes when several people join together
    this.chain = this.chain.then(() => a.removed ? null : a.load()).catch(e => console.warn('avatar load', e));
  }
  remove(id) { const a = this.map.get(id); if (!a) return; a.dispose(); this.map.delete(id); }
  pose(id, pose) { this.map.get(id)?.setPose(pose); }
  say(id, text) { this.map.get(id)?.say(text, this.t); }
  act(id, kind) { this.map.get(id)?.act(kind, this.t); }
  anchor(id) { const a = this.map.get(id); return a?.loaded ? a.anchor : null; }
  get(id) { return this.map.get(id); }
  names() { return [...this.map.values()].map(a => a.name); }
  update(dt, t, myWorld) { this.t = t; for (const a of this.map.values()) a.update(dt, t, myWorld); }
}
