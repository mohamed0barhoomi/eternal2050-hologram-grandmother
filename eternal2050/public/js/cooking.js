// Interactive kitchen: real objects you can take, place, chop, pour and cook with.
import * as THREE from 'three';
import { textPanel, glowSprite } from './textures.js';

const STEPS = [
  ['water', 'Fill the pot with water at the sink'],
  ['heat', 'Put the pot on the cooktop and turn on the heat'],
  ['salt', 'Add a pinch of salt to the water'],
  ['chop', 'Chop the tomatoes and the garlic on the board'],
  ['sauce', 'Pan on the heat: olive oil, garlic, then tomatoes'],
  ['pasta', 'Spaghetti into the boiling water'],
  ['serve', 'Serve on the plate · basil & parmesan on top'],
];

export class Kitchen {
  constructor(ctx, home) {
    this.ctx = ctx; this.home = home; this.K = home.kitchen; this.g = home.group;
    this.items = []; this.held = null; this.done = {}; this.targets = [];
    this.raycaster = new THREE.Raycaster(); this.raycaster.far = 2.7;
    this.onEvent = null; this.started = false; this.t = 0;
    this.build();
  }
  local(x, y, z) { return new THREE.Vector3(x, y, z); }
  mat(c, r = 0.5, m = 0, extra = {}) { return new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra }); }

  addItem(id, label, mesh, pos, props = {}) {
    mesh.position.copy(pos); mesh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.item = id; } });
    this.g.add(mesh);
    this.addHitbox(mesh, id);
    const it = { id, label, mesh, ...props, contents: [], heat: 0, home: pos.clone() }; this.items.push(it); (this.all ||= []).push(it); return it;
  }
  item(id) { return this.items.find(i => i.id === id); }
  // generous invisible hit area so small objects are easy to aim at
  addHitbox(mesh, id) {
    mesh.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(mesh); const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const hb = new THREE.Mesh(new THREE.BoxGeometry(Math.max(size.x, 0.06) + 0.05, Math.max(size.y, 0.05) + 0.04, Math.max(size.z, 0.06) + 0.05), new THREE.MeshBasicMaterial({ visible: false }));
    hb.position.copy(mesh.worldToLocal(c.clone())); hb.userData.item = id; hb.userData.hitbox = true; mesh.add(hb);
  }

  build() {
    const IX = this.home.islandX, K = this.K, W = 11;
    // --- tools on the island
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.6), this.mat(0xb07a45, 0.7)); this.board = this.addItem('board', 'Cutting board', board, this.local(IX, 0.955, -1.3), { surface: true, fixed: true });
    const knife = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.004, 0.2), this.mat(0xdde3e8, 0.15, 1)); b.position.z = -0.1; const h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.12), this.mat(0x1a1a1a, 0.6)); h.position.z = 0.06; knife.add(b, h); }
    this.addItem('knife', 'Chef knife', knife, this.local(IX + 0.32, 0.955, -1.25), { tool: 'knife' });
    const spoon = new THREE.Group(); { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.3, 8), this.mat(0xc08a50, 0.7)); s.rotation.x = Math.PI / 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8).scale(1, 0.4, 1.4), this.mat(0xc08a50, 0.7)); b.position.z = -0.17; spoon.add(s, b); }
    this.addItem('spoon', 'Wooden spoon', spoon, this.local(IX + 0.32, 0.96, -0.6), { tool: 'spoon' });
    // --- cookware on back counter
    const pot = new THREE.Group();
    { const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.2, 32, 1, true), this.mat(0xc8ced4, 0.2, 1, { side: THREE.DoubleSide })); body.position.y = 0.1;
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32).rotateX(-Math.PI / 2), this.mat(0x9aa2a8, 0.3, 1)); bottom.position.y = 0.005;
      for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI), this.mat(0x222222, 0.5)); h.position.set(s * 0.18, 0.17, 0); h.rotation.set(0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0); pot.add(h); }
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.148, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6fa8c8, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.8 })); water.position.y = 0.14; water.visible = false; water.name = 'water';
      const pasta = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 24), this.mat(0xf1d38a, 0.6)); pasta.position.y = 0.12; pasta.visible = false; pasta.name = 'pasta';
      pot.add(body, bottom, water, pasta); }
    this.pot = this.addItem('pot', 'Pot', pot, this.local(-W + 0.4, 0.93, 1.4), { container: 'pot', water: false, salt: false, pasta: false, boil: 0, cook: 0 });
    const pan = new THREE.Group();
    { const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.05, 32, 1, true), this.mat(0x2a2a2e, 0.4, 0.7, { side: THREE.DoubleSide })); body.position.y = 0.025;
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32).rotateX(-Math.PI / 2), this.mat(0x202024, 0.5, 0.6)); bottom.position.y = 0.004;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), this.mat(0x111111, 0.6)); handle.rotation.z = Math.PI / 2; handle.position.set(0.25, 0.04, 0);
      const sauce = new THREE.Mesh(new THREE.CircleGeometry(0.125, 32).rotateX(-Math.PI / 2), this.mat(0xd8b040, 0.3)); sauce.position.y = 0.015; sauce.visible = false; sauce.name = 'sauce';
      pan.add(body, bottom, handle, sauce); }
    this.pan = this.addItem('pan', 'Frying pan', pan, this.local(-W + 0.4, 0.93, 2.3), { container: 'pan', oil: false, garlic: false, tomato: false, cook: 0 });
    const plate = new THREE.Group();
    { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.025, 40), this.mat(0xf6f4ef, 0.25)); p.position.y = 0.012;
      const food = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), this.mat(0xf1d38a, 0.6)); food.position.y = 0.02; food.visible = false; food.name = 'food';
      const sauce = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1), this.mat(0xb8321e, 0.35)); sauce.position.y = 0.055; sauce.visible = false; sauce.name = 'psauce';
      const basil = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6).scale(1.4, 0.3, 1), this.mat(0x2f8a32, 0.6)); basil.position.set(0.02, 0.085, 0.01); basil.visible = false; basil.name = 'pbasil';
      const cheese = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.2, 1), this.mat(0xfff3c4, 0.8)); cheese.position.y = 0.07; cheese.visible = false; cheese.name = 'pcheese';
      plate.add(p, food, sauce, basil, cheese); }
    this.plate = this.addItem('plate', 'Plate', plate, this.local(-W + 0.4, 0.93, 3.3), { container: 'plate', pasta: false, sauce: false, basil: false, cheese: false });
    // --- ingredients in the fridge
    const sh = K.fridge.shelves.map(v => v.clone());
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 14).scale(1, 0.85, 1), this.mat(0xd8261a, 0.3)); b.position.y = 0.035;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.015, 6), this.mat(0x2f6a1e, 0.7)); st.position.y = 0.072; t.add(b, st);
      this.addItem('tomato' + i, 'Tomato', t, new THREE.Vector3(sh[1].x - 0.15, sh[1].y, sh[1].z - 0.25 + i * 0.1), { ingredient: 'tomato', cuttable: true, chop: 0 });
    }
    const garlic = new THREE.Group(); { const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10).scale(1, 0.8, 1), this.mat(0xf2eee2, 0.6)); b.position.y = 0.025; const tip = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.025, 8), this.mat(0xe8e2d0, 0.6)); tip.position.y = 0.06; garlic.add(b, tip); }
    this.addItem('garlic', 'Garlic', garlic, new THREE.Vector3(sh[1].x - 0.15, sh[1].y, sh[1].z + 0.15), { ingredient: 'garlic', cuttable: true, chop: 0 });
    const basil = new THREE.Group(); for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6).scale(1.5, 0.25, 0.8), this.mat(0x2f8a32, 0.6)); l.position.set((Math.random() - 0.5) * 0.06, 0.02 + i * 0.008, (Math.random() - 0.5) * 0.06); l.rotation.y = Math.random() * 6; basil.add(l); }
    this.addItem('basil', 'Fresh basil', basil, new THREE.Vector3(sh[2].x - 0.15, sh[2].y, sh[2].z - 0.15), { ingredient: 'basil' });
    const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.06), this.mat(0xf3dc8c, 0.7)); cheese.geometry.translate(0, 0.025, 0);
    this.addItem('cheese', 'Parmesan', cheese, new THREE.Vector3(sh[2].x - 0.15, sh[2].y, sh[2].z + 0.15), { ingredient: 'cheese' });
    // --- pantry in the upper cupboards
    const cupZ = (i) => K.upper[i].z;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.25, 0.14), new THREE.MeshStandardMaterial({ roughness: 0.6, map: textPanel(128, 256, (c, w, h) => { c.fillStyle = '#1d4fa0'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 22px Segoe UI'; c.save(); c.translate(70, 230); c.rotate(-Math.PI / 2); c.fillText('SPAGHETTI', 0, 0); c.restore(); c.fillStyle = '#f1d38a'; c.fillRect(20, 20, 20, 120); }) }));
    box.geometry.translate(0, 0.125, 0);
    this.addItem('pasta', 'Spaghetti', box, this.local(-W + 0.2, K.upper[2].shelfY, cupZ(2) - 0.2), { ingredient: 'pasta' });
    const oil = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 16), new THREE.MeshStandardMaterial({ color: 0x5f7a1a, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.85 })); b.position.y = 0.11; const n = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.06, 12), b.material); n.position.y = 0.25; const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 12), this.mat(0x111111)); cap.position.y = 0.29; oil.add(b, n, cap); }
    this.addItem('oil', 'Olive oil', oil, this.local(-W + 0.2, K.upper[2].shelfY, cupZ(2) + 0.2), { ingredient: 'oil' });
    const salt = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 16), this.mat(0xffffff, 0.4)); b.position.y = 0.05; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 16), this.mat(0x2a6fd0, 0.4)); l.position.y = 0.11; salt.add(b, l); }
    this.addItem('salt', 'Salt', salt, this.local(-W + 0.2, K.upper[3].shelfY, cupZ(3)), { ingredient: 'salt' });

    // --- steam + bubbles
    const sN = 120, sp = new Float32Array(sN * 3), ss = new Float32Array(sN).map(() => Math.random());
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aSeed', new THREE.BufferAttribute(ss, 1));
    this.steamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uMap: { value: glowSprite() }, uTime: { value: 0 }, uLevel: { value: 0 } },
      vertexShader: `attribute float aSeed; uniform float uTime, uLevel; varying float vA; void main(){ float l = fract(uTime*0.35 + aSeed); vec3 p = position + vec3(sin(aSeed*40.+uTime)*0.05*l, l*0.7, cos(aSeed*30.+uTime)*0.05*l); vA = uLevel*sin(l*3.14)*0.35; vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = (30.0 + l*90.0)/-mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D uMap; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.95), texture2D(uMap, gl_PointCoord).a*vA); }` });
    for (let i = 0; i < sN; i++) { sp[i * 3] = (Math.random() - 0.5) * 0.18; sp[i * 3 + 1] = 0.16; sp[i * 3 + 2] = (Math.random() - 0.5) * 0.18; }
    this.steam = new THREE.Points(sg, this.steamMat); this.steam.frustumCulled = false; pot.add(this.steam);
    // holographic recipe panel above the island, facing the visitor
    this.panelTex = textPanel(640, 520, () => {});
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.77), new THREE.MeshBasicMaterial({ map: this.panelTex, transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
    this.panel.position.set(IX + 0.1, 1.75, -0.2); this.panel.rotation.y = Math.PI / 2; this.panel.visible = false; this.g.add(this.panel);
    this.drawPanel();

    // things the crosshair can target
    this.zones = [];
    const zone = (name, w, h, d, pos, extra = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.copy(pos); m.userData.zone = name; Object.assign(m.userData, extra); this.g.add(m); this.zones.push(m); return m; };
    zone('sink', 0.5, 0.12, 0.8, this.local(-W + 0.37, 0.92, -1.2));
    K.burners.forEach((b, i) => zone('burner', 0.4, 0.04, 0.5, b.pos.clone().setY(0.96), { burner: i }));
    K.knobs.forEach((k, i) => { k.userData.zone = 'knob'; k.userData.burner = i; this.zones.push(k); });
    zone('island', 1.2, 0.01, 5.3, this.local(IX, 0.935, 0), { surface: true });
    zone('counter', 0.7, 0.01, 10, this.local(-W + 0.35, 0.925, -0.4), { surface: true });
    zone('table', 2.4, 0.04, 1.1, this.local(0, 0.8, 0.5), { surface: true });
    this.fridgeZone = zone('fridge', 0.1, 2.2, 1.05, this.local(-W + 0.95, 1.15, 5.6)); this.fridgeZone.userData.door = 'fridge';
    K.fridge.door.userData.zone = 'fridge'; this.zones.push(K.fridge.door);
    K.upper.forEach((u, i) => { u.door.userData.zone = 'cupboard'; u.door.userData.idx = i; this.zones.push(u.door); });
    K.fridge.shelves.forEach((v, i) => zone('shelf', 0.6, 0.03, 0.8, v.clone().setY(v.y - 0.01), { surface: true }));
  }

  // ---------------------------------------------------------------- targeting
  pick(camera) {
    this.raycaster.setFromCamera({ x: 0, y: 0 }, camera);
    const busy = new Set([this.held, ...Object.values(this.holders || {})]);
    const objs = [...this.items.filter(i => !busy.has(i)).map(i => i.mesh), ...this.zones.filter(z => !(this.K.fridge.open && z === this.fridgeZone))];
    let hits = this.raycaster.intersectObjects(objs, true);
    // an open fridge/cupboard door must not hide the items right behind it
    const isDoor = (o) => o.userData.zone === 'fridge' || o.userData.zone === 'cupboard' || o.parent?.userData.zone === 'fridge' || o.parent?.userData.zone === 'cupboard';
    if (hits.length && isDoor(hits[0].object)) {
      const behind = hits.find(h => (h.object.userData.item || h.object.parent?.userData.item) && h.distance - hits[0].distance < 1.2);
      if (behind) hits = [behind, ...hits];
    }
    for (const h of hits) {
      let o = h.object; while (o && !o.userData.item && !o.userData.zone && o.parent) { if (o.userData.item || o.userData.zone) break; o = o.parent; }
      const id = h.object.userData.item || o?.userData.item; const zoneO = h.object.userData.zone ? h.object : (o?.userData.zone ? o : null);
      if (id) { const it = this.item(id); if (it && !busy.has(it)) return { item: it, point: h.point, normal: h.face?.normal }; }
      if (zoneO) return { zone: zoneO.userData.zone, data: zoneO.userData, obj: zoneO, point: h.point };
    }
    return null;
  }

  describe(t) {
    const H = this.held;
    if (!t) return H ? '' : '';
    if (t.zone === 'fridge') return `<kbd>E</kbd>${this.K.fridge.open ? 'Close' : 'Open'} the fridge`;
    if (t.zone === 'cupboard') return `<kbd>E</kbd>${this.K.upper[t.data.idx].open ? 'Close' : 'Open'} cupboard`;
    if (t.zone === 'knob' || (t.zone === 'burner' && !H)) { const b = this.K.burners[t.data.burner]; return `<kbd>E</kbd>Turn ${b.on ? 'off' : 'on'} the heat`; }
    if (t.item) {
      const it = t.item;
      if (H) {
        const verb = this.combineVerb(H, it); if (verb) return `<kbd>E</kbd>${verb}`;
        if (H.tool === 'knife' && it.cuttable) return it.onBoard ? `<kbd>Click</kbd>Cut the ${it.label.toLowerCase()}` : `Put the ${it.label.toLowerCase()} on the cutting board first`;
        if (H.tool === 'spoon' && (it === this.pot || it === this.pan)) return `<kbd>Click</kbd>Stir`;
        if (it.surface) return `<kbd>E</kbd>Place ${H.label.toLowerCase()} on the board`;
        return '';
      }
      return it.fixed ? "" : `<kbd>E</kbd>Take ${it.label.toLowerCase()}`;
    }
    if (H) {
      if (t.zone === 'sink' && H === this.pot) return this.pot.water ? 'The pot is full' : '<kbd>E</kbd>Fill the pot with water';
      if (t.zone === 'burner' && (H === this.pot || H === this.pan)) return `<kbd>E</kbd>Put the ${H.label.toLowerCase()} on the cooktop`;
      if (t.data?.surface) return `<kbd>E</kbd>Place ${H.label.toLowerCase()}`;
    }
    return '';
  }

  combineVerb(H, target) {
    if (target === this.pot) { if (H.ingredient === 'salt') return 'Add salt to the water'; if (H.ingredient === 'pasta') return 'Add the spaghetti'; }
    if (target === this.pan) { if (H.ingredient === 'oil') return 'Pour olive oil'; if (H.ingredient === 'garlic') return H.chopped ? 'Add the chopped garlic' : null; if (H.ingredient === 'tomato') return H.chopped ? 'Add the chopped tomato' : null; }
    if (target === this.plate) { if (H === this.pot && this.pot.pasta) return 'Serve the spaghetti'; if (H === this.pan && this.pan.tomato) return 'Spoon the sauce on top'; if (H.ingredient === 'basil') return 'Add basil'; if (H.ingredient === 'cheese') return 'Grate parmesan on top'; }
    return null;
  }

  // ---------------------------------------------------------------- actions
  interact(camera) {
    const t = this.pick(camera); const H = this.held; const s = this.ctx.sfx;
    if (!t) { return false; }
    if (t.zone === 'fridge') { this.toggleFridge(); return true; }
    if (t.zone === 'cupboard') { const u = this.K.upper[t.data.idx]; u.open = !u.open; s.door(); if (u.open) this.emit('opened a kitchen cupboard', true); return true; }
    if (t.zone === 'knob' || (t.zone === 'burner' && !H)) { this.toggleBurner(t.data.burner); return true; }
    if (!H && t.item) { if (t.item.fixed) return false; this.take(t.item); return true; }
    if (H && t.item) {
      const verb = this.combineVerb(H, t.item); if (verb) { this.combine(H, t.item); return true; }
      if (t.item.surface) { this.place(H, t.point); return true; }
      if (H.tool === 'knife' && t.item.cuttable) return false;
      this.place(H, t.point.clone().add(new THREE.Vector3(0.12, 0, 0.12))); return true;
    }
    if (H && t.zone === 'sink' && H === this.pot) { if (!this.pot.water) { this.pot.water = true; this.pot.mesh.getObjectByName('water').visible = true; s.pour(); this.mark('water'); this.emit('filled the pot with water at the sink'); } return true; }
    if (H && t.zone === 'burner' && (H === this.pot || H === this.pan)) { const b = this.K.burners[t.data.burner]; this.place(H, this.g.localToWorld(b.pos.clone().setY(b.pos.y + 0.001))); H.onBurner = t.data.burner; this.emit(`put the ${H.label.toLowerCase()} on the cooktop`); return true; }
    if (H && t.data?.surface) { this.place(H, t.point); return true; }
    return false;
  }

  use(camera) { // left click
    const H = this.held; if (!H) return false; const t = this.pick(camera); if (!t?.item) return false;
    if (H.tool === 'knife' && t.item.cuttable && t.item.onBoard && !t.item.chopped) {
      t.item.chop++; this.ctx.sfx.chop(); t.item.mesh.scale.y *= 0.9; t.item.mesh.rotation.y += 0.4;
      if (t.item.chop >= 4) this.chopUp(t.item);
      return true;
    }
    if (H.tool === 'spoon' && (t.item === this.pot || t.item === this.pan)) { t.item.stirred = (t.item.stirred || 0) + 1; this.ctx.sfx.place(); if (t.item.stirred === 3) this.emit(`is stirring the ${t.item.label.toLowerCase()}`); return true; }
    return false;
  }

  take(it) {
    this.held = it; it.onBoard = false; it.onBurner = undefined;
    this.ctx.camera.add(it.mesh); it.mesh.position.set(0.26, -0.24, -0.5); it.mesh.rotation.set(0.2, -0.3, 0);
    this.ctx.sfx.pickup(); this.started = true; this.panel.visible = true;
    this.emit(`picked up the ${it.label.toLowerCase()}`, true);
    this.onFocus?.(it);
  }
  place(it, worldPoint) {
    this.held = null; this.g.add(it.mesh); const lp = this.g.worldToLocal(worldPoint.clone()); it.mesh.position.copy(lp); it.mesh.rotation.set(0, Math.random() * 0.6, 0);
    const b = this.board.mesh.position; it.onBoard = Math.abs(lp.x - b.x) < 0.24 && Math.abs(lp.z - b.z) < 0.32 && Math.abs(lp.y - b.y) < 0.1;
    if (it.onBoard) { it.mesh.position.y = b.y + 0.016; }
    it.onBurner = undefined;
    this.ctx.sfx.place();
    if (it.onBoard && it.cuttable && !it.chopped) this.emit(`put the ${it.label.toLowerCase()} on the cutting board`, true);
  }
  chopUp(it) {
    it.chopped = true; it.label = 'Chopped ' + it.label.toLowerCase();
    const col = it.ingredient === 'tomato' ? 0xd8261a : 0xf2eee2; const g = new THREE.Group();
    for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.018, 0.025), this.mat(col, 0.35)); p.position.set((Math.random() - 0.5) * 0.09, 0.01, (Math.random() - 0.5) * 0.09); p.rotation.y = Math.random() * 3; p.castShadow = true; p.userData.item = it.id; g.add(p); }
    const pos = it.mesh.position.clone(); this.g.remove(it.mesh); it.mesh = g; g.position.copy(pos); this.g.add(g); g.updateMatrixWorld(true); this.addHitbox(g, it.id);
    const allTom = this.items.filter(i => i.ingredient === 'tomato'); const tomDone = allTom.some(i => i.chopped);
    if (tomDone && this.item('garlic').chopped) this.mark('chop');
    this.emit(`finished chopping the ${it.ingredient}`);
  }
  combine(H, target) {
    const s = this.ctx.sfx; const consume = () => { H.mesh.parent?.remove(H.mesh); this.held = null; H.used = true; this.items = this.items.filter(i => i !== H); };
    if (target === this.pot) {
      if (H.ingredient === 'salt') { this.pot.salt = true; s.pour(); this.mark('salt'); this.emit('added salt to the pot'); return; }
      if (H.ingredient === 'pasta') { if (!this.pot.water) { this.emit('tried to put dry spaghetti in a pot with no water'); this.ctx.ui.toast('The pot has no water yet'); return; } this.pot.pasta = true; this.pot.cook = 0; this.pot.mesh.getObjectByName('pasta').visible = true; consume(); this.mark('pasta'); this.emit(this.pot.boil > 0.9 ? 'put the spaghetti into the boiling water' : 'put the spaghetti into water that is NOT boiling yet'); return; }
    }
    if (target === this.pan) {
      const sauce = this.pan.mesh.getObjectByName('sauce');
      if (H.ingredient === 'oil') { this.pan.oil = true; sauce.visible = true; sauce.material.color.set(0xd8b040); s.pour(); this.emit('poured olive oil into the pan'); return; }
      if (H.ingredient === 'garlic') { this.pan.garlic = true; consume(); sauce.visible = true; sauce.material.color.set(0xe0c070); s.place(); this.emit('added chopped garlic to the pan'); return; }
      if (H.ingredient === 'tomato') { this.pan.tomato = (this.pan.tomato || 0) + 1; consume(); sauce.visible = true; sauce.material.color.set(0xc03a20); s.place(); this.emit('added chopped tomato to the pan'); return; }
    }
    if (target === this.plate) {
      const p = this.plate, m = p.mesh;
      if (H === this.pot) { p.pasta = true; m.getObjectByName('food').visible = true; this.pot.pasta = false; this.pot.mesh.getObjectByName('pasta').visible = false; s.place(); this.emit(`served the spaghetti on the plate (pasta was ${this.pot.cook > 70 ? 'overcooked' : this.pot.cook > 25 ? 'perfectly al dente' : 'still undercooked'})`); }
      else if (H === this.pan) { p.sauce = true; m.getObjectByName('psauce').visible = true; s.place(); this.emit(`spooned the tomato sauce on the plate (sauce was ${this.pan.cook > 18 ? 'well cooked' : 'barely cooked'})`); }
      else if (H.ingredient === 'basil') { p.basil = true; m.getObjectByName('pbasil').visible = true; consume(); this.emit('added fresh basil on top'); }
      else if (H.ingredient === 'cheese') { p.cheese = true; m.getObjectByName('pcheese').visible = true; consume(); this.emit('grated parmesan on top'); }
      if (p.pasta && p.sauce && !this.done.serve) { this.mark('serve'); this.ctx.ui.toast('Iness\'s tomato pasta · served'); this.emit('THE DISH IS FINISHED: spaghetti with tomato garlic sauce is on the plate. Celebrate together!', false, true); }
    }
  }
  toggleFridge() { const f = this.K.fridge; f.open = !f.open; this.ctx.sfx.door(); if (f.open) this.emit('opened the fridge', true); }
  toggleBurner(i) {
    const b = this.K.burners[i]; b.on = !b.on; this.ctx.sfx.click();
    const pot = this.pot.onBurner === i ? 'pot' : this.pan.onBurner === i ? 'pan' : null;
    if (b.on && pot === 'pot' && this.pot.water) this.mark('heat');
    this.emit(`turned ${b.on ? 'on' : 'off'} the cooktop${pot ? ' under the ' + pot : ' (nothing on it)'}`);
  }
  mark(step) { if (this.done[step]) return; this.done[step] = true; this.drawPanel(); this.ctx.sfx.chime(); }
  emit(text, minor = false, important = false) { this.onEvent?.(text, minor, important); }

  // ---------------------------------------------------------------- simulation
  update(dt, t) {
    this.t = t; const K = this.K;
    // doors
    const f = K.fridge; f.pivot.rotation.y += ((f.open ? 1.9 : 0) - f.pivot.rotation.y) * Math.min(1, dt * 6); f.light.intensity = f.open ? 3 : 0;
    K.upper.forEach(u => { u.pivot.rotation.y += ((u.open ? 1.7 : 0) - u.pivot.rotation.y) * Math.min(1, dt * 6); });
    // burners
    K.burners.forEach((b, i) => { b.level += ((b.on ? 1 : 0) - b.level) * Math.min(1, dt * 2); b.ring.opacity = b.level * (0.75 + Math.sin(t * 8 + i) * 0.05); b.glow.intensity = b.level * 1.5; K.knobs[i].rotation.y = b.on ? 1.2 : 0; });
    // pot
    const pot = this.pot; const potHeat = pot.onBurner !== undefined && K.burners[pot.onBurner].on && pot.water && this.held !== pot;
    pot.boil = Math.max(0, Math.min(1, pot.boil + (potHeat ? dt / 12 : -dt / 20)));
    if (pot.boil > 0.95 && !pot.boilAnnounced) { pot.boilAnnounced = true; this.emit('the water in the pot is now boiling', false, true); }
    if (pot.boil < 0.5) pot.boilAnnounced = false;
    this.steamMat.uniforms.uLevel.value = pot.water ? pot.boil : 0; this.steamMat.uniforms.uTime.value = t;
    const w = pot.mesh.getObjectByName('water'); w.position.y = 0.14 + Math.sin(t * 25) * 0.002 * pot.boil; w.material.color.setHSL(0.55, 0.4, 0.55 + pot.boil * 0.15);
    if (pot.pasta && pot.boil > 0.85) { pot.cook += dt; if (pot.cook > 25 && !pot.alDente) { pot.alDente = true; this.emit('the spaghetti is now perfectly al dente and ready to serve', false, true); } if (pot.cook > 70 && !pot.over) { pot.over = true; this.emit('the spaghetti has been boiling too long and is getting overcooked', false, true); } }
    this.ctx.sfx.loop('boil', pot.water ? pot.boil : 0);
    // pan
    const pan = this.pan; const panHeat = pan.onBurner !== undefined && K.burners[pan.onBurner].on && this.held !== pan;
    if (panHeat && pan.oil) { pan.cook += pan.tomato ? dt : 0; if (pan.tomato && pan.garlic && pan.cook > 18 && !this.done.sauce) { this.mark('sauce'); this.emit('the tomato and garlic sauce in the pan smells wonderful and is ready', false, true); } }
    this.ctx.sfx.loop('sizzle', panHeat && pan.oil ? 1 : 0);
    if (pan.tomato) pan.mesh.getObjectByName('sauce').material.color.setHSL(0.02, 0.7, Math.max(0.28, 0.42 - pan.cook * 0.006));
    // panel faces the visitor gently
    if (this.panel.visible) this.panel.position.y = 1.75 + Math.sin(t * 1.2) * 0.01;
    // held item sway
    if (this.held) { this.held.mesh.position.y = -0.24 + Math.sin(t * 2) * 0.004; }
  }

  // ---------------------------------------------------------------- visitors cook too
  // The presenter's PC runs the kitchen. A visitor's action (E / click) arrives here with their camera,
  // and runs exactly like the presenter's own, with the visitor's own hands (what they hold).
  actAs(key, cam, actor, op) {
    const hostHeld = this.held, hostCam = this.ctx.camera; this.holders ||= {};
    this.held = this.holders[key] || null; this.ctx.camera = cam; this.actor = actor;
    let ok = false;
    try { ok = op === 'use' ? this.use(cam) : this.interact(cam); }
    finally { if (this.held) this.holders[key] = this.held; else delete this.holders[key]; this.held = hostHeld; this.ctx.camera = hostCam; this.actor = null; }
    return ok;
  }
  // a visitor left while holding something: put it back where it came from
  release(key) {
    const it = this.holders?.[key]; if (!it) return; delete this.holders[key];
    this.g.add(it.mesh); it.mesh.position.copy(it.home); it.mesh.rotation.set(0, 0, 0);
  }

  // ---------------------------------------------------------------- shared world: the presenter's kitchen, mirrored on visitors' screens
  snapshot() {
    const v = new THREE.Vector3(), r = n => Math.round(n * 1000) / 1000;
    const items = this.all.map(it => {
      if (it.used) return [it.id, 1];
      it.mesh.getWorldPosition(v); this.g.worldToLocal(v);
      return [it.id, 0, it.chopped ? 1 : 0, r(v.x), r(v.y), r(v.z), r(it.mesh.rotation.y), r(it.mesh.scale.y), it.onBoard ? 1 : 0];
    });
    const p = this.pot, pn = this.pan, pl = this.plate, K = this.K;
    return {
      items, fr: K.fridge.open ? 1 : 0, cup: K.upper.map(u => u.open ? 1 : 0), bur: K.burners.map(b => b.on ? 1 : 0),
      pot: [p.water, p.salt, p.pasta, r(p.boil), r(p.cook)].map(x => typeof x === 'boolean' ? +x : x),
      pan: [+!!pn.oil, +!!pn.garlic, pn.tomato || 0, r(pn.cook)], plate: [pl.pasta, pl.sauce, pl.basil, pl.cheese].map(x => +!!x),
      done: Object.keys(this.done), panel: this.panel.visible ? 1 : 0,
      hold: Object.fromEntries(Object.entries(this.holders || {}).map(([k, it]) => [k, it.id])),
    };
  }
  applySnapshot(s) {
    if (!s?.items) return;
    const mine = s.hold?.[this.myKey];
    this.held = mine ? this.all.find(i => i.id === mine) : null;
    this.holders = Object.fromEntries(Object.entries(s.hold || {}).filter(([k]) => k !== this.myKey).map(([k, id]) => [k, this.all.find(i => i.id === id)]));
    for (const [id, used, chopped, x, y, z, ry, sy, onBoard] of s.items) {
      const it = this.all.find(i => i.id === id); if (!it) continue;
      if (used) { if (!it.used) { it.used = true; it.mesh.parent?.remove(it.mesh); this.items = this.items.filter(i => i !== it); } continue; }
      if (chopped && !it.chopped) { const e = this.onEvent; this.onEvent = null; this.chopUp(it); this.onEvent = e; }
      it.onBoard = !!onBoard; if (!it.chopped) it.mesh.scale.y = sy;
      if (it === this.held) { // what I hold stays in my hands, steady, not where the network says
        if (it.mesh.parent !== this.ctx.camera) { this.ctx.camera.add(it.mesh); it.mesh.position.set(0.26, -0.24, -0.5); it.mesh.rotation.set(0.2, -0.3, 0); }
        continue;
      }
      if (it.mesh.parent !== this.g) this.g.add(it.mesh);
      it.mesh.position.set(x, y, z); it.mesh.rotation.set(0, ry, 0);
    }
    const K = this.K; K.fridge.open = !!s.fr; s.cup.forEach((o, i) => { if (K.upper[i]) K.upper[i].open = !!o; }); s.bur.forEach((o, i) => { if (K.burners[i]) K.burners[i].on = !!o; });
    const p = this.pot; [p.water, p.salt, p.pasta] = s.pot.slice(0, 3).map(Boolean); p.boil = s.pot[3]; p.cook = s.pot[4];
    p.mesh.getObjectByName('water').visible = p.water; p.mesh.getObjectByName('pasta').visible = p.pasta;
    const pn = this.pan; pn.oil = !!s.pan[0]; pn.garlic = !!s.pan[1]; pn.tomato = s.pan[2]; pn.cook = s.pan[3];
    const sauce = pn.mesh.getObjectByName('sauce'); sauce.visible = pn.oil || pn.garlic || !!pn.tomato; if (!pn.tomato) sauce.material.color.set(pn.garlic ? 0xe0c070 : 0xd8b040);
    const pl = this.plate, m = pl.mesh; [pl.pasta, pl.sauce, pl.basil, pl.cheese] = s.plate.map(Boolean);
    m.getObjectByName('food').visible = pl.pasta; m.getObjectByName('psauce').visible = pl.sauce; m.getObjectByName('pbasil').visible = pl.basil; m.getObjectByName('pcheese').visible = pl.cheese;
    // a pot or pan on a lit burner keeps heating between updates
    p.onBurner = K.burners.findIndex((b, i) => b.on && p.mesh.position.distanceTo(b.pos) < 0.3); if (p.onBurner < 0) p.onBurner = undefined;
    pn.onBurner = K.burners.findIndex((b, i) => b.on && pn.mesh.position.distanceTo(b.pos) < 0.3); if (pn.onBurner < 0) pn.onBurner = undefined;
    const done = new Set(s.done); if (done.size !== Object.keys(this.done).length) { this.done = Object.fromEntries([...done].map(k => [k, true])); this.drawPanel(); }
    this.panel.visible = !!s.panel; this.started = this.started || !!s.panel;
  }

  status() { // short text for the AI's context
    const p = this.pot, pn = this.pan, pl = this.plate;
    const parts = [];
    parts.push(`steps done: ${STEPS.filter(s => this.done[s[0]]).map(s => s[0]).join(', ') || 'none'}`);
    parts.push(`pot: ${p.water ? 'water' : 'empty'}${p.salt ? ', salted' : ''}${p.onBurner !== undefined ? ', on cooktop' : ''}${p.boil > 0.9 ? ', BOILING' : p.boil > 0.2 ? ', heating' : ''}${p.pasta ? `, spaghetti cooking ${Math.round(p.cook)}s (ready at 25s)` : ''}`);
    parts.push(`pan: ${pn.oil ? 'oil' : 'empty'}${pn.garlic ? ', garlic' : ''}${pn.tomato ? ', tomatoes' : ''}${pn.onBurner !== undefined ? ', on cooktop' : ''}`);
    parts.push(`plate: ${pl.pasta ? 'pasta' : 'empty'}${pl.sauce ? ' + sauce' : ''}${pl.basil ? ' + basil' : ''}${pl.cheese ? ' + parmesan' : ''}`);
    if (this.held) parts.push(`visitor is holding: ${this.held.label}`);
    const next = STEPS.find(s => !this.done[s[0]]); if (next) parts.push(`suggested next step: ${next[1]}`);
    parts.push('Ingredients: tomatoes, garlic, basil, parmesan are in the fridge; spaghetti, olive oil, salt are in the upper cupboards on the left wall; pot, pan and plate on the back counter; knife, board and spoon on the island.');
    return parts.join('; ');
  }

  drawPanel() {
    this.panelTex.userData.redraw((c, w, h) => {
      c.fillStyle = 'rgba(6,30,48,0.62)'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(130,235,255,0.8)'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#eafcff'; c.font = '300 40px Segoe UI'; c.fillText("Iness's Tomato Pasta", 28, 62);
      c.fillStyle = '#8fe6ff'; c.font = '20px Segoe UI'; c.fillText('SPAGHETTI · TOMATO · GARLIC · BASIL', 30, 96);
      STEPS.forEach(([k, txt], i) => {
        const y = 150 + i * 50, ok = this.done[k];
        c.strokeStyle = ok ? '#8fffc8' : 'rgba(150,230,255,.7)'; c.lineWidth = 2; c.strokeRect(30, y - 22, 26, 26);
        if (ok) { c.strokeStyle = '#8fffc8'; c.lineWidth = 4; c.beginPath(); c.moveTo(35, y - 9); c.lineTo(42, y - 1); c.lineTo(53, y - 18); c.stroke(); }
        c.fillStyle = ok ? 'rgba(200,255,230,.7)' : '#e6fbff'; c.font = '22px Segoe UI'; c.fillText(txt, 70, y);
      });
    });
  }
}
