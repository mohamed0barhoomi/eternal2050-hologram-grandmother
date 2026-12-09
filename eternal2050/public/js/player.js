// First-person presence: pointer-lock look, smooth walking, head bob, collisions.
import * as THREE from 'three';

export class Player {
  constructor(camera, dom) {
    this.camera = camera; this.dom = dom;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.eye = 1.66; this.keys = {};
    this.enabled = false; this.locked = false; this.sens = 1; this.bob = 0; this.world = null;
    this.onStep = null; this._stepPhase = 0; this.cinematic = false;
    document.addEventListener('mousemove', e => {
      if (!this.locked || this.cinematic) return;
      this.yaw -= e.movementX * 0.0022 * this.sens; this.pitch -= e.movementY * 0.0022 * this.sens;
      this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch));
    });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.dom; this.onLockChange?.(this.locked); });
    addEventListener('keydown', e => { this.keys[e.code] = true; });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; });
  }
  lock() { try { this.dom.requestPointerLock({ unadjustedMovement: true })?.catch?.(() => this.dom.requestPointerLock()); } catch { this.dom.requestPointerLock(); } }
  setWorld(world) { this.world = world; }
  teleport(p, yaw) { this.pos.copy(p); this.vel.set(0, 0, 0); if (yaw !== undefined) { this.yaw = yaw; this.pitch = 0; } }
  forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  collide(nx, nz) {
    const w = this.world; if (!w) return false;
    if (w.blocked?.(nx, nz)) return true;
    const o = w.origin || new THREE.Vector3();
    const lx = nx - o.x, lz = nz - o.z;
    if (w.bounds && Math.hypot(lx, lz) > w.bounds) return true;
    for (const c of w.colliders || []) {
      if (c.r !== undefined) { if (Math.hypot(lx - c.c.x, lz - c.c.y) < c.r + 0.28) return true; }
      else if (lx > c.min.x - 0.28 && lx < c.max.x + 0.28 && lz > c.min.y - 0.28 && lz < c.max.y + 0.28) return true;
    }
    return false;
  }
  update(dt) {
    if (this.enabled && !this.cinematic) {
      const k = this.keys; const f = this.forward(), r = new THREE.Vector3(-f.z, 0, f.x);
      const want = new THREE.Vector3();
      if (k.KeyW || k.ArrowUp || k.KeyZ) want.add(f); if (k.KeyS || k.ArrowDown) want.sub(f);
      if (k.KeyD || k.ArrowRight) want.add(r); if (k.KeyA || k.ArrowLeft || k.KeyQ) want.sub(r);
      const speed = (k.ShiftLeft || k.ShiftRight) ? 3.6 : 1.9;
      if (want.lengthSq()) want.normalize().multiplyScalar(speed);
      this.vel.lerp(want, Math.min(1, dt * 7));
      const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
      if (!this.collide(nx, this.pos.z)) this.pos.x = nx; else this.vel.x = 0;
      if (!this.collide(this.pos.x, nz)) this.pos.z = nz; else this.vel.z = 0;
    } else this.vel.multiplyScalar(0.8);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.bob += dt * sp * 4.2;
    const prev = this._stepPhase; this._stepPhase = Math.floor(this.bob / Math.PI);
    if (this._stepPhase !== prev && sp > 0.5) this.onStep?.(sp);
    const bobY = Math.sin(this.bob * 2) * 0.028 * Math.min(1, sp / 2), bobX = Math.cos(this.bob) * 0.018 * Math.min(1, sp / 2);
    this.camera.position.set(this.pos.x, this.pos.y + this.eye + bobY, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, -bobX * 0.4, 'YXZ');
    if (bobX) this.camera.translateX(bobX);
  }
}
