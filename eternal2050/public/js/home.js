// EXPERIENCE 3 — "Together Again": a 2050 residence (kitchen, dining, living room)
import * as THREE from 'three';
import * as T from './textures.js';
import { skyMaterial } from './memorial.js';

export const HOME_ORIGIN = new THREE.Vector3(2000, 0, 0);

export function buildHome(ctx) {
  const group = new THREE.Group(); group.name = 'home'; group.position.copy(HOME_ORIGIN);
  const updaters = []; const colliders = []; const dummy = new THREE.Object3D();
  const W = 11, D = 7, H = 3.4;
  const add = (m, x, y, z, parent = group) => { m.position.set(x, y, z); parent.add(m); m.castShadow = m.receiveShadow = true; return m; };
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const collBox = (x0, z0, x1, z1) => colliders.push({ min: new THREE.Vector2(Math.min(x0, x1), Math.min(z0, z1)), max: new THREE.Vector2(Math.max(x0, x1), Math.max(z0, z1)) });

  // ---------- materials
  const M = {
    floor: new THREE.MeshStandardMaterial({ map: T.woodFloor(), roughness: 0.32, metalness: 0.0 }),
    wall: new THREE.MeshStandardMaterial({ map: T.plaster(), roughness: 0.9 }),
    walnut: new THREE.MeshStandardMaterial({ map: T.walnut(), roughness: 0.55 }),
    marble: new THREE.MeshStandardMaterial({ map: T.marble(), roughness: 0.6, metalness: 0.0 }),
    cabinet: new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.45, metalness: 0.3 }),
    cabinetLight: new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.5 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xbfc6cc, metalness: 0.95, roughness: 0.22 }),
    blackGlass: new THREE.MeshStandardMaterial({ color: 0x050607, metalness: 0.3, roughness: 0.25 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fc4d8, metalness: 0.2, roughness: 0.02, transparent: true, opacity: 0.12 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.8, roughness: 0.35 }),
    sofa: new THREE.MeshStandardMaterial({ map: T.fabric(214, 205, 190), roughness: 0.95 }),
    rug: new THREE.MeshStandardMaterial({ map: T.fabric(120, 130, 140), roughness: 1 }),
    cove: new THREE.MeshBasicMaterial({ color: 0xc9a77e }),
    coolLine: new THREE.MeshBasicMaterial({ color: 0x8eeaff }),
    plantPot: new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.6 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3f7f45, roughness: 0.6, side: THREE.DoubleSide }),
    chair: new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 0.6 }),
  };
  M.floor.map.repeat.set(4, 3);

  // ---------- shell
  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2).rotateX(-Math.PI / 2), M.floor), 0, 0, 0); floor.castShadow = false;
  const ceil = add(new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xbdb6ac, roughness: 0.95 })), 0, H, 0); ceil.castShadow = false;
  add(box(0.2, H, D * 2, M.wall), -W - 0.1, H / 2, 0); add(box(0.2, H, D * 2, M.wall), W + 0.1, H / 2, 0);
  add(box(W * 2, H, 0.2, M.walnut), 0, H / 2, D + 0.1);
  // cove lights
  for (const z of [-D + 0.6, D - 0.4]) add(box(W * 2 - 0.4, 0.04, 0.08, M.cove), 0, H - 0.06, z).castShadow = false;
  for (const x of [-W + 0.3, W - 0.3]) add(box(0.08, 0.04, D * 2 - 0.4, M.cove), x, H - 0.06, 0).castShadow = false;
  add(box(W * 2, 0.02, 0.05, M.coolLine), 0, 0.02, D - 0.05).castShadow = false;

  // ---------- panoramic window wall (north, z = -D)
  for (let i = 0; i <= 8; i++) add(box(0.08, H, 0.12, M.frame), -W + i * (W * 2 / 8), H / 2, -D);
  add(box(W * 2, 0.1, 0.14, M.frame), 0, 0.05, -D); add(box(W * 2, 0.12, 0.14, M.frame), 0, H - 0.06, -D);
  const glassPane = add(new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H), M.glass), 0, H / 2, -D); glassPane.castShadow = false;
  // terrace + city outside
  const terrace = add(box(W * 2 + 4, 0.2, 5, new THREE.MeshStandardMaterial({ color: 0xcfc8bd, roughness: 0.7 })), 0, -0.1, -D - 2.6);
  add(box(W * 2 + 4, 1.05, 0.05, M.glass), 0, 0.52, -D - 5.0).castShadow = false;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), skyMaterial({ sunDir: new THREE.Vector3(0.5, 0.06, -1), top: 0x0b1438, mid: 0x4c3a80, horizon: 0xffa060, glow: 0xffc080, stars: 0.6 }));
  sky.frustumCulled = false; group.add(sky); updaters.push((dt, t) => sky.material.uniforms.uTime.value = t);
  const city = buildCity(); city.position.set(0, -60, -20); group.add(city);

  // ---------- lighting (warm evening)
  const hemi = new THREE.HemisphereLight(0xffe8d0, 0x3a2e28, 0.5); group.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb27a, 1.25); sun.position.set(14, 26, -18); sun.target.position.set(-2, 0, 2); // high sun: its reflection on the island never hits the eye
  sun.castShadow = ctx.shadows; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 10, bottom: -10, near: 1, far: 60 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  group.add(sun, sun.target);
  const lamps = [[4.5, 2.5]]; // living-room lamp only: a point light over the glossy kitchen island caused glare around Iness
  lamps.forEach(([x, z], i) => { const l = new THREE.PointLight(0xffd6a8, 4, 10, 1.4); l.position.set(x, H - 0.3, z); group.add(l); });

  // ---------- KITCHEN (west)
  const K = {};
  // back counter along west wall
  const bcX = -W + 0.35;
  add(box(0.7, 0.88, 10, M.cabinet), bcX, 0.44, -0.4);
  add(box(0.74, 0.05, 10, M.marble), bcX, 0.905, -0.4);
  collBox(-W, -5.4, -W + 0.75, 4.6);
  // backsplash with warm light line
  add(box(0.03, 0.6, 10, M.marble), -W + 0.02, 1.23, -0.4).castShadow = false;
  add(box(0.04, 0.02, 10, M.cove), -W + 0.1, 1.5, -0.4).castShadow = false;
  // sink
  const sink = add(box(0.5, 0.06, 0.8, M.steel), bcX + 0.02, 0.9, -1.2); sink.scale.y = 0.6;
  add(box(0.44, 0.04, 0.72, new THREE.MeshStandardMaterial({ color: 0x2a2f33, metalness: 0.9, roughness: 0.3 })), bcX + 0.02, 0.915, -1.2);
  const tap = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 24, Math.PI), M.steel); tap.rotation.y = Math.PI / 2; add(tap, bcX - 0.22, 1.08, -1.2);
  K.sink = sink;
  // upper cabinets with openable doors
  K.upper = [];
  for (let i = 0; i < 6; i++) {
    const z = -4.6 + i * 1.0 + 0.5; const carcass = add(box(0.38, 0.8, 0.98, M.cabinetLight), -W + 0.2, 2.05, z);
    const shelf = add(box(0.34, 0.02, 0.94, M.cabinetLight), -W + 0.22, 1.85, z);
    const pivot = new THREE.Group(); pivot.position.set(-W + 0.4, 2.05, z - 0.49); group.add(pivot);
    const door = box(0.03, 0.78, 0.97, new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.35 })); door.position.set(0.0, 0, 0.485); door.castShadow = true; pivot.add(door);
    const handle = box(0.03, 0.2, 0.02, M.steel); handle.position.set(0.03, -0.25, 0.9); pivot.add(handle);
    K.upper.push({ pivot, door, z, shelfY: 1.86, open: false, label: 'cupboard' });
  }
  // fridge (tall column, glass display)
  const fx = -W + 0.45, fz = 5.6;
  add(box(0.9, 2.3, 1.1, M.cabinet), fx, 1.15, fz);
  collBox(-W, fz - 0.6, -W + 0.95, fz + 0.6);
  const fInside = add(box(0.7, 2.0, 0.9, new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.4, emissive: 0xbfd8ee, emissiveIntensity: 0.35, side: THREE.BackSide })), fx - 0.05, 1.15, fz);
  const fShelves = [0.6, 1.05, 1.5].map(y => add(box(0.68, 0.02, 0.86, M.glass), fx - 0.05, y, fz));
  const fPivot = new THREE.Group(); fPivot.position.set(fx + 0.47, 1.15, fz - 0.55); group.add(fPivot);
  const fDoor = box(0.06, 2.26, 1.08, M.steel); fDoor.position.set(0, 0, 0.54); fDoor.castShadow = true; fPivot.add(fDoor);
  const fScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshBasicMaterial({ toneMapped: false, map: T.textPanel(256, 160, (c, w, h) => { c.fillStyle = '#04121c'; c.fillRect(0, 0, w, h); c.fillStyle = '#8ff0ff'; c.font = '20px Segoe UI'; c.fillText('FRIDGE · 3°C', 16, 34); c.font = '15px Segoe UI'; c.fillStyle = '#cfefff'; ['Tomatoes ×3', 'Garlic', 'Fresh basil', 'Parmesan'].forEach((s, i) => c.fillText('• ' + s, 18, 64 + i * 22)); }) }));
  fScreen.rotation.y = Math.PI / 2; fScreen.position.set(0.035, 0.3, 0.75); fPivot.add(fScreen);
  const fLight = { intensity: 0 };
  K.fridge = { pivot: fPivot, door: fDoor, open: false, light: fLight, shelves: [0.62, 1.07, 1.52].map(y => new THREE.Vector3(fx, y, fz)) };

  // island with induction cooktop
  const IX = -6.5;
  add(box(1.15, 0.88, 5.2, M.walnut), IX, 0.44, 0);
  const islandTop = add(box(1.25, 0.06, 5.4, M.marble), IX, 0.91, 0);
  add(box(1.26, 0.02, 0.02, M.coolLine), IX, 0.05, 2.65).castShadow = false; add(box(1.26, 0.02, 0.02, M.coolLine), IX, 0.05, -2.65).castShadow = false;
  collBox(IX - 0.65, -2.75, IX + 0.65, 2.75);
  const cook = add(box(0.62, 0.012, 1.3, M.blackGlass), IX, 0.945, 1.3);
  K.burners = [0.95, 1.65].map(z => {
    const m = new THREE.MeshBasicMaterial({ color: 0xff3a10, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.16, 48).rotateX(-Math.PI / 2), m); ring.position.set(IX, 0.953, z); group.add(ring);
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.155, 0.162, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x444a50 })); mark.position.set(IX, 0.952, z); group.add(mark);
    const glow = { intensity: 0 };
    return { pos: new THREE.Vector3(IX, 0.952, z), ring: m, glow, on: false, level: 0 };
  });
  K.knobs = K.burners.map((b, i) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.025, 20), M.steel); k.position.set(IX + 0.5, 0.955, 0.95 + i * 0.7); group.add(k); return k; });
  // range hood
  const hood = add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 48), M.steel), IX, 2.55, 1.3);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.015, 8, 48).rotateX(Math.PI / 2), M.cove), IX, 2.49, 1.3).castShadow = false;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, H - 2.6, 12), M.steel), IX, (H + 2.6) / 2, 1.3);
  // pendant lights over the island
  for (const z of [-1.6, -0.6]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.1, 4), M.frame), IX, H - 0.55, z); add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe2b8 })), IX, H - 1.12, z).castShadow = false; }
  // bar stools on the visitor side
  for (const z of [-1.8, -0.2]) { const s = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 24), M.walnut), IX + 1.05, 0.72, z); add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.7, 12), M.steel), IX + 1.05, 0.35, z); colliders.push({ c: new THREE.Vector2(IX + 1.05, z), r: 0.18 }); }

  // ---------- DINING
  const TX = 0, TZ = 0.5;
  add(box(2.4, 0.06, 1.1, M.walnut), TX, 0.76, TZ);
  add(box(0.08, 0.73, 0.9, M.frame), TX - 1.0, 0.37, TZ); add(box(0.08, 0.73, 0.9, M.frame), TX + 1.0, 0.37, TZ);
  collBox(TX - 1.25, TZ - 0.6, TX + 1.25, TZ + 0.6);
  const chairs = [];
  for (const [dx, dz, ry] of [[-0.7, -0.85, 0], [0.7, -0.85, 0], [-0.7, 0.85, Math.PI], [0.7, 0.85, Math.PI]]) {
    const c = new THREE.Group(); c.position.set(TX + dx, 0, TZ + dz); c.rotation.y = ry; group.add(c);
    const seat = box(0.48, 0.05, 0.46, M.chair); seat.position.y = 0.46; const back = box(0.48, 0.5, 0.04, M.chair); back.position.set(0, 0.72, -0.22);
    seat.castShadow = back.castShadow = true; c.add(seat, back); chairs.push(c);
  }
  const pend = add(box(1.8, 0.03, 0.12, M.frame), TX, H - 0.8, TZ); add(box(1.76, 0.015, 0.1, M.cove), TX, H - 0.82, TZ).castShadow = false;
  // flowers on the table (jasmine)
  const vase = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 20), M.glass), TX, 0.9, TZ);
  const jas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x333333 }), 40);
  for (let i = 0; i < 40; i++) { dummy.position.set(TX + (Math.random() - 0.5) * 0.25, 1.05 + Math.random() * 0.15, TZ + (Math.random() - 0.5) * 0.25); dummy.updateMatrix(); jas.setMatrixAt(i, dummy.matrix); } group.add(jas);

  // ---------- LIVING (east)
  const LX = 7.4, LZ = 3.6;
  add(box(4.2, 0.02, 3.2, M.rug), LX, 0.011, 1.9).castShadow = false;
  const sofaG = new THREE.Group(); sofaG.position.set(LX, 0, LZ); group.add(sofaG);
  const sb = box(3.4, 0.42, 1.0, M.sofa); sb.position.y = 0.21; const sback = box(3.4, 0.5, 0.22, M.sofa); sback.position.set(0, 0.62, 0.42);
  const arm1 = box(0.22, 0.6, 1.0, M.sofa); arm1.position.set(-1.6, 0.3, 0); const arm2 = arm1.clone(); arm2.position.x = 1.6;
  const cush = [-1.0, 0, 1.0].map(x => { const c = box(1.0, 0.14, 0.8, M.sofa); c.position.set(x, 0.48, -0.05); return c; });
  [sb, sback, arm1, arm2, ...cush].forEach(m => { m.castShadow = m.receiveShadow = true; sofaG.add(m); });
  collBox(LX - 1.75, LZ - 0.55, LX + 1.75, LZ + 0.55);
  const ct = add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 40), M.marble), LX, 0.4, 1.7);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 0.38, 20), M.frame), LX, 0.19, 1.7);
  colliders.push({ c: new THREE.Vector2(LX, 1.7), r: 0.6 });
  // armchair facing sofa side
  const arm = new THREE.Group(); arm.position.set(LX + 2.8, 0, 1.2); arm.rotation.y = -Math.PI / 2; group.add(arm);
  { const s = box(0.9, 0.42, 0.9, M.sofa); s.position.y = 0.21; const b = box(0.9, 0.5, 0.2, M.sofa); b.position.set(0, 0.62, 0.36); s.castShadow = b.castShadow = true; arm.add(s, b); }
  collBox(LX + 2.3, 0.7, LX + 3.3, 1.7);
  // floor lamp
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6, 8), M.frame), W - 0.6, 0.8, D - 0.8);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.3, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff0dc, emissive: 0xffc890, emissiveIntensity: 1.2, side: THREE.DoubleSide })), W - 0.6, 1.65, D - 0.8);
  // memory frames on the walnut wall (environmental storytelling)
  const frames = [['Sidi Bou Said', '1975'], ['First day of school', '1982'], ['Friday couscous', '2031']];
  frames.forEach(([t1, t2], i) => {
    const tex = T.textPanel(512, 360, (c, w, h) => paintMemory(c, w, h, i, t1, t2));
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.84), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, opacity: 0.92 }));
    f.rotation.y = Math.PI; f.position.set(4.2 + i * 1.6, 1.7, D - 0.02); group.add(f);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.9), new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0.25 })); edge.rotation.y = Math.PI; edge.position.set(4.2 + i * 1.6, 1.7, D - 0.015); group.add(edge);
  });
  // plants
  const plant = (x, z, s = 1) => {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.17 * s, 0.45 * s, 20), M.plantPot), x, 0.225 * s, z);
    const n = 26, lg = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6).scale(0.35, 1.0, 0.12), M.leaf, n);
    for (let i = 0; i < n; i++) { dummy.position.set(x + (Math.random() - 0.5) * 0.3 * s, (0.6 + Math.random() * 0.8) * s, z + (Math.random() - 0.5) * 0.3 * s); dummy.rotation.set((Math.random() - 0.5) * 1.4, Math.random() * 6, (Math.random() - 0.5) * 1.4); dummy.scale.setScalar(s * (0.8 + Math.random() * 0.6)); dummy.updateMatrix(); lg.setMatrixAt(i, dummy.matrix); }
    lg.castShadow = true; group.add(lg); colliders.push({ c: new THREE.Vector2(x, z), r: 0.3 * s });
  };
  plant(W - 0.7, -D + 0.8, 1.6); plant(-3.4, -D + 0.7, 1.3); plant(3.6, D - 0.7, 1.2); plant(-3.6, D - 0.6, 1.0);
  // smart-home wall display
  const hub = T.textPanel(512, 256, () => {});
  const hubMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: hub, transparent: true, toneMapped: false }));
  hubMesh.position.set(-2.2, 1.6, D - 0.02); hubMesh.rotation.y = Math.PI; group.add(hubMesh);
  let hubT = 0;
  updaters.push((dt, t) => { hubT -= dt; if (hubT > 0) return; hubT = 1; hub.userData.redraw((c, w, h) => {
    c.fillStyle = 'rgba(4,18,30,.75)'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,230,255,.5)'; c.strokeRect(2, 2, w - 4, h - 4);
    const d = new Date(); c.fillStyle = '#eafcff'; c.font = '200 72px Segoe UI'; c.fillText(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), 28, 100);
    c.font = '20px Segoe UI'; c.fillStyle = '#8fe6ff'; c.fillText(d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + ' 2050', 30, 140);
    c.fillStyle = '#cdeffa'; c.fillText('Outside 19°C · clear sky · air quality excellent', 30, 180); c.fillText('Home: welcome back, Iness is here', 30, 214);
  }); });

  const fog = new THREE.Fog(0x2a2440, 40, 700);
  return {
    group, colliders, fog, updaters, kitchen: K, islandX: IX, chairs,
    origin: HOME_ORIGIN, sky,
    spawn: new THREE.Vector3(2.4, 0, 5.4).add(HOME_ORIGIN), spawnYaw: 0.35,
    holoSpawn: new THREE.Vector3(1.0, 0, 3.6).add(HOME_ORIGIN),
    seats: {
      sofa: { pos: new THREE.Vector3(LX - 0.9, 0.36, LZ - 0.05).add(HOME_ORIGIN), yaw: Math.PI, approach: new THREE.Vector3(LX - 0.9, 0, LZ - 0.9).add(HOME_ORIGIN) },
      table: { pos: new THREE.Vector3(TX - 0.7, 0.33, TZ + 0.85).add(HOME_ORIGIN), yaw: Math.PI, approach: new THREE.Vector3(TX - 0.7, 0, TZ + 1.5).add(HOME_ORIGIN) },
    },
    spots: {
      kitchen: new THREE.Vector3(IX - 1.05, 0, 0.2).add(HOME_ORIGIN), // behind the island, facing the visitor
      table: new THREE.Vector3(TX - 1.6, 0, TZ + 1.4).add(HOME_ORIGIN),
      sofa: new THREE.Vector3(LX - 1.2, 0, LZ - 1.1).add(HOME_ORIGIN),
      window: new THREE.Vector3(1.8, 0, -D + 1.0).add(HOME_ORIGIN),
      fridge: new THREE.Vector3(-W + 1.7, 0, 4.4).add(HOME_ORIGIN),
      stove: new THREE.Vector3(IX - 1.05, 0, 1.3).add(HOME_ORIGIN),
    },
    // walkable test in world coordinates
    blocked(x, z) { const lx = x - HOME_ORIGIN.x, lz = z - HOME_ORIGIN.z; return lx < -W + 0.3 || lx > W - 0.3 || lz < -D + 0.35 || lz > D - 0.3; },
    navPath(from, to) { return navPath(from, to); },
    update(dt, t) { for (const u of updaters) u(dt, t); },
  };
}

// Navigation for the hologram: waypoints around the island and furniture.
const NODES = {
  kBack: [-7.6, 0.2], kBackS: [-7.6, 3.4], kFrontS: [-5.2, 3.4], kFront: [-5.0, 0], kBackN: [-7.6, -3.4], kFrontN: [-5.0, -3.4],
  dining: [-2.2, 3.0], hall: [2.0, 3.0], living: [5.2, 1.2], window: [1.8, -5.6], mid: [0, -2.6], fridge: [-9.3, 4.4],
};
const EDGES = [['kBack', 'kBackS'], ['kBack', 'kBackN'], ['kBackS', 'kFrontS'], ['kBackN', 'kFrontN'], ['kFrontS', 'kFront'], ['kFrontN', 'kFront'], ['kBackS', 'fridge'],
  ['kFrontS', 'dining'], ['kFront', 'dining'], ['kFront', 'mid'], ['kFrontN', 'mid'], ['dining', 'hall'], ['hall', 'living'], ['mid', 'window'], ['mid', 'hall'], ['window', 'living'], ['mid', 'living'], ['dining', 'mid']];
function navPath(fromW, toW) {
  const O = HOME_ORIGIN; const f = [fromW.x - O.x, fromW.z - O.z], t = [toW.x - O.x, toW.z - O.z];
  const names = Object.keys(NODES); const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const nearest = p => names.reduce((best, n) => dist(NODES[n], p) < dist(NODES[best], p) ? n : best, names[0]);
  const s = nearest(f), e = nearest(t);
  const adj = {}; names.forEach(n => adj[n] = []); EDGES.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
  // Dijkstra
  const d = {}, prev = {}; names.forEach(n => d[n] = Infinity); d[s] = 0; const q = new Set(names);
  while (q.size) { let u = null; for (const n of q) if (u === null || d[n] < d[u]) u = n; q.delete(u); if (u === e) break; for (const v of adj[u]) { const nd = d[u] + dist(NODES[u], NODES[v]); if (nd < d[v]) { d[v] = nd; prev[v] = u; } } }
  const route = []; let c = e; while (c) { route.unshift(c); c = prev[c]; }
  const pts = route.map(n => new THREE.Vector3(NODES[n][0] + O.x, 0, NODES[n][1] + O.z));
  // skip the first node if we are already past it
  if (pts.length > 1 && dist(f, [pts[1].x - O.x, pts[1].z - O.z]) < dist(NODES[route[0]], [pts[1].x - O.x, pts[1].z - O.z])) pts.shift();
  pts.push(new THREE.Vector3(toW.x, 0, toW.z));
  return pts;
}

function buildCity() {
  const g = new THREE.Group();
  const tower = new THREE.MeshStandardMaterial({ color: 0x1b2230, emissive: 0xffffff, emissiveMap: T.windowLights(), emissiveIntensity: 0.8, roughness: 0.5, metalness: 0.4 });
  const green = new THREE.MeshStandardMaterial({ color: 0x24452a, roughness: 0.9 });
  const white = new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.4, metalness: 0.3 });
  const geo = new THREE.CylinderGeometry(1, 1.1, 1, 16);
  const dummy = new THREE.Object3D(); const n = 70;
  const tw = new THREE.InstancedMesh(geo, tower, n), gr = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 16), green, n * 6), rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.04, 6, 24), white, n * 6);
  let gi = 0;
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - 0.5) * 900, z = -120 - Math.random() * 520, h = 60 + Math.random() * 180, r = 8 + Math.random() * 14;
    dummy.position.set(x, h / 2, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(r, h, r); dummy.updateMatrix(); tw.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 6; k++) { const y = h * (0.2 + k * 0.14); dummy.position.set(x, y, z); dummy.scale.set(r * 1.25, 3, r * 1.25); dummy.updateMatrix(); gr.setMatrixAt(gi, dummy.matrix); dummy.rotation.x = Math.PI / 2; dummy.scale.set(r * 1.3, r * 1.3, 3); dummy.position.y = y + 1.6; dummy.updateMatrix(); rings.setMatrixAt(gi, dummy.matrix); dummy.rotation.x = 0; gi++; }
  }
  g.add(tw, gr, rings);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1d3322, roughness: 1 })); g.add(ground);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(40, 1400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x223a55, metalness: 0.9, roughness: 0.1 })); river.position.set(-30, 0.3, -300); river.rotation.y = 0.3; g.add(river);
  return g;
}

function paintMemory(c, w, h, i, title, year) {
  const g = c.createLinearGradient(0, 0, 0, h);
  if (i === 0) { // white house, blue door, sea
    g.addColorStop(0, '#7fc8ff'); g.addColorStop(0.55, '#bfe6ff'); g.addColorStop(0.56, '#1f6fa8'); g.addColorStop(1, '#0e4a78'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f7f7f2'; c.fillRect(90, 120, 260, 170); c.fillStyle = '#1d5fb5'; c.fillRect(190, 190, 60, 100); c.beginPath(); c.arc(220, 190, 30, Math.PI, 0); c.fill(); c.fillRect(120, 160, 40, 40); c.fillRect(290, 160, 40, 40);
    c.fillStyle = '#d14a8a'; for (let k = 0; k < 40; k++) { c.beginPath(); c.arc(340 + Math.random() * 60, 130 + Math.random() * 120, 6, 0, 7); c.fill(); }
  } else if (i === 1) { // classroom chalkboard
    c.fillStyle = '#2f4a3a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c49a6c'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14);
    c.fillStyle = '#f2f2e8'; c.font = '44px Segoe Script, cursive'; c.fillText('A  B  C', 140, 130); c.font = '30px Segoe Script, cursive'; c.fillText('1 + 1 = 2', 170, 200);
  } else { // family table
    g.addColorStop(0, '#5a3a24'); g.addColorStop(1, '#2a1a10'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e9d8b6'; c.beginPath(); c.ellipse(256, 210, 190, 80, 0, 0, 7); c.fill(); c.fillStyle = '#d9a441'; c.beginPath(); c.ellipse(256, 200, 90, 40, 0, 0, 7); c.fill();
    c.fillStyle = '#c0502e'; for (let k = 0; k < 14; k++) { c.beginPath(); c.arc(200 + Math.random() * 110, 185 + Math.random() * 28, 7, 0, 7); c.fill(); }
  }
  c.fillStyle = 'rgba(0,10,20,.55)'; c.fillRect(0, h - 60, w, 60); c.fillStyle = '#eafcff'; c.font = '26px Segoe UI'; c.fillText(title, 20, h - 24); c.fillStyle = '#8fe6ff'; c.fillText(year, w - 80, h - 24);
  // holographic scanlines
  c.fillStyle = 'rgba(120,220,255,.08)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
}
