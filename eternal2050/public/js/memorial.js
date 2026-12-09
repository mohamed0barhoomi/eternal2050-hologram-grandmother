// EXPERIENCE 1 — The memorial sanctuary at dusk
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import * as T from './textures.js';

export const PLATFORM = new THREE.Vector3(0, 0, -6);
const POOL_C = new THREE.Vector3(0, 0, -6), POOL_R = 15;

export function skyMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: (opts.sunDir || new THREE.Vector3(-1, 0.05, -0.3)).normalize() },
      uTop: { value: new THREE.Color(opts.top || 0x060a24) },
      uMid: { value: new THREE.Color(opts.mid || 0x3b2a6e) },
      uHorizon: { value: new THREE.Color(opts.horizon || 0xff8a55) },
      uGlow: { value: new THREE.Color(opts.glow || 0xffb070) },
      uStars: { value: opts.stars ?? 1 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime; uniform vec3 uSunDir,uTop,uMid,uHorizon,uGlow; uniform float uStars;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.03; a*=.5;} return v; }
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        float sun = max(dot(d, uSunDir), 0.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, y));
        col = mix(col, uTop, smoothstep(0.18, 0.75, y));
        col += uGlow * pow(sun, 6.0) * 0.6 * (1.0 - smoothstep(0.0,0.4,y));
        col += vec3(1.0,0.85,0.6) * pow(sun, 400.0) * 0.9;
        // clouds
        vec2 uv = d.xz / max(y + 0.12, 0.05);
        float c = fbm(uv * 0.55 + vec2(uTime * 0.004, 0.0));
        float cm = smoothstep(0.5, 0.8, c) * smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.35, 0.8, y));
        vec3 ccol = mix(vec3(0.08,0.06,0.16), uGlow * 1.2, pow(sun, 3.0) * 0.9 + 0.12);
        col = mix(col, ccol, cm * 0.85);
        // stars
        if (uStars > 0.0) { vec2 sp = d.xz / (y + 1.0) * 220.0; float s = step(0.9965, h(floor(sp))); col += s * smoothstep(0.25, 0.8, y) * uStars * (0.6 + 0.4 * sin(uTime * 2.0 + h(floor(sp)) * 40.0)); }
        // below horizon
        col = mix(col, uHorizon * 0.25, smoothstep(0.0, -0.08, y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

export function buildMemorial(ctx) {
  const { renderer, quality } = ctx;
  const group = new THREE.Group(); group.name = 'memorial';
  const colliders = []; const updaters = [];
  const hi = quality !== 'low';

  // ---------------- sky + light
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMaterial());
  sky.frustumCulled = false; group.add(sky);
  updaters.push((dt, t) => { sky.material.uniforms.uTime.value = t; });

  const hemi = new THREE.HemisphereLight(0x8a7cd6, 0x16261c, 1.1); group.add(hemi);
  const sun = new THREE.DirectionalLight(0xffa36b, 1.7);
  sun.position.set(-70, 16, -18); sun.target.position.set(0, 0, -4);
  sun.castShadow = ctx.shadows; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  group.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x5a8cff, 0.5); fill.position.set(30, 20, 40); group.add(fill);

  // ---------------- ground
  const grassMat = new THREE.MeshStandardMaterial({ map: T.grassTexture(), roughness: 0.95, color: 0xc8d8c8 });
  const groundGeo = new THREE.PlaneGeometry(500, 500, 120, 120); groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), r = Math.hypot(x, z - 0);
    gp.setY(i, r > 95 ? Math.pow((r - 95) / 140, 2) * 16 * (0.6 + T.fbm(x * 0.01, z * 0.01)) : -0.02);
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, grassMat); ground.receiveShadow = true; group.add(ground);

  // ---------------- reflecting pool with a bridge + island
  const poolEdge = new THREE.Mesh(new THREE.RingGeometry(POOL_R, POOL_R + 0.6, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8d8de, roughness: 0.4, metalness: 0.1 }));
  poolEdge.position.copy(POOL_C).setY(0.05); poolEdge.receiveShadow = true; group.add(poolEdge);
  const edgeGlow = new THREE.Mesh(new THREE.RingGeometry(POOL_R - 0.05, POOL_R + 0.04, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x55dfff }));
  edgeGlow.position.copy(POOL_C).setY(0.07); group.add(edgeGlow);
  let water;
  if (hi) {
    water = new Water(new THREE.CircleGeometry(POOL_R, 96), {
      textureWidth: quality === 'high' ? 1024 : 512, textureHeight: quality === 'high' ? 1024 : 512,
      waterNormals: T.waterNormals(), sunDirection: new THREE.Vector3(-1, 0.25, -0.3).normalize(),
      sunColor: 0xffb380, waterColor: 0x061a2a, distortionScale: 1.2, fog: true
    });
    water.material.uniforms.size.value = 3.5;
    updaters.push((dt) => { water.material.uniforms.time.value += dt * 0.35; });
  } else {
    water = new THREE.Mesh(new THREE.CircleGeometry(POOL_R, 64), new THREE.MeshStandardMaterial({ color: 0x07131f, roughness: 0.05, metalness: 0.9 }));
  }
  water.rotation.x = -Math.PI / 2; water.position.copy(POOL_C).setY(-0.05); group.add(water);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(POOL_R, POOL_R, 0.6, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x111820, side: THREE.BackSide }));
  basin.position.copy(POOL_C).setY(-0.35); group.add(basin);

  const stone = new THREE.MeshStandardMaterial({ map: T.stoneTiles(), roughness: 0.55, metalness: 0.05 });
  const path = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 46), stone);
  stone.map.repeat.set(1, 12); path.position.set(0, 0.04, 14); path.receiveShadow = true; group.add(path);
  // light strips along the path
  const stripMat = new THREE.MeshBasicMaterial({ color: 0x7ae8ff });
  for (const sx of [-1.82, 1.82]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 46), stripMat); s.position.set(sx, 0.13, 14); group.add(s); }
  // island
  const island = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.3, 64), stone); island.position.copy(PLATFORM).setY(0.0); island.receiveShadow = true; group.add(island);

  // ---------------- projection platform
  const platform = new THREE.Group(); platform.position.copy(PLATFORM); group.add(platform);
  const metal = new THREE.MeshStandardMaterial({ color: 0x1a2028, metalness: 0.85, roughness: 0.28 });
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.25, 0.32, 64), metal); dais.position.y = 0.3; dais.castShadow = dais.receiveShadow = true; platform.add(dais);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.02, 64), new THREE.MeshStandardMaterial({ color: 0x0a1118, metalness: 0.6, roughness: 0.15 })); top.position.y = 0.47; platform.add(top);
  const ringMats = [];
  [0.6, 1.05, 1.5, 1.95].forEach((r, i) => {
    const m = new THREE.MeshBasicMaterial({ color: 0x47d7ff, transparent: true, opacity: 0.15 }); ringMats.push(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, i === 3 ? 0.03 : 0.015, 8, 96), m); ring.rotation.x = -Math.PI / 2; ring.position.y = i === 3 ? 0.42 : 0.485; platform.add(ring);
  });
  const glyphTex = T.textPanel(1024, 64, (c, w, h) => { c.fillStyle = '#8ff0ff'; c.font = '36px Consolas'; let s = ''; for (let i = 0; i < 80; i++) s += String.fromCharCode(0x30A0 + Math.random() * 90); c.fillText(s, 0, 46); });
  const glyphMat = new THREE.MeshBasicMaterial({ map: glyphTex, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const glyphRing = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.14, 96, 1, true), glyphMat); glyphRing.position.y = 0.62; platform.add(glyphRing);
  // beam
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uLevel: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime,uLevel;
      float h(float x){return fract(sin(x*91.3)*4375.5);}
      void main(){ float y=vUv.y; float streak = 0.55+0.45*sin(vUv.x*80.0+uTime*1.5)*sin(vUv.x*23.0-uTime*0.7);
        float a = pow(clamp(1.0-y,0.0,1.0),1.6)*streak*uLevel*0.55; a *= smoothstep(0.0,0.04,y);
        gl_FragColor=vec4(vec3(0.25,0.85,1.0)*a*1.6, a); }`
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.7, 3.6, 64, 1, true), beamMat); beam.position.y = 0.48 + 1.8; beam.renderOrder = 5; platform.add(beam);
  const platLight = new THREE.PointLight(0x4fd8ff, 0, 9, 1.6); platLight.position.y = 1.4; platform.add(platLight);
  let platLevel = 0, platTarget = 0.15;
  updaters.push((dt, t) => {
    platLevel += (platTarget - platLevel) * Math.min(1, dt * 1.6);
    ringMats.forEach((m, i) => { m.opacity = 0.12 + platLevel * (0.6 + 0.35 * Math.sin(t * 3 - i * 0.8)); });
    glyphMat.opacity = Math.max(0, platLevel - 0.2) * 0.9; glyphRing.rotation.y += dt * 0.25;
    glyphTex.offset.x = (t * 0.02) % 1;
    beamMat.uniforms.uTime.value = t; beamMat.uniforms.uLevel.value = Math.max(0, platLevel - 0.35) * 1.5;
    platLight.intensity = Math.max(0, platLevel - 0.5) * 18;
  });
  colliders.push({ c: new THREE.Vector2(PLATFORM.x, PLATFORM.z), r: 2.3 });

  // ---------------- memorial stones
  const monoMat = new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.4, roughness: 0.22 });
  const baseGlow = new THREE.MeshBasicMaterial({ color: 0x4fd8ff });
  const names = [
    ['ELENA ROSSI', '1960 – 2047', 'Her laughter still lights the room'], ['YOUSSEF BEN ALI', '1955 – 2046', 'A father, a teacher, a friend'],
    ['HANA KIMURA', '1972 – 2048', 'Gardens bloom where she walked'], ['DAVID OKAFOR', '1968 – 2045', 'Music was his language'],
    ['AMIRA SAIDI', '1949 – 2044', 'Patience. Kindness. Home.'], ['LUCAS MOREAU', '1980 – 2049', 'Always curious, always kind'],
    ['FATMA TRABELSI', '1958 – 2048', 'The sea remembers you'], ['OMAR HADDAD', '1963 – 2047', 'Strong hands, gentle heart'],
    ['SOFIA LINDQVIST', '1975 – 2046', 'Fly high, little bird'], ['KARIM MANSOUR', '1950 – 2043', 'Forever in our prayers'],
  ];
  function monolith(x, z, rot, data, scale = 1, main = false) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; g.scale.setScalar(scale);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.8), monoMat); base.position.y = 0.17; base.castShadow = base.receiveShadow = true;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.3, 0.3), monoMat); body.position.y = 1.5; body.castShadow = true;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.9), new THREE.MeshBasicMaterial({ map: T.memorialScreen(data[0], data[1], data[2], '#6fe3ff', true), toneMapped: false }));
    scr.position.set(0, 1.5, 0.152);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.03, 0.82), baseGlow); glow.position.y = 0.36;
    g.add(base, body, scr, glow); group.add(g);
    colliders.push({ c: new THREE.Vector2(x, z), r: 0.9 * scale });
    return g;
  }
  let k = 0;
  for (let row = 0; row < 5; row++) for (const side of [-1, 1]) {
    const z = 26 - row * 5.5, x = side * (8 + (row % 2) * 1.2);
    if (Math.hypot(x - POOL_C.x, z - POOL_C.z) < POOL_R + 2) continue;
    monolith(x, z, side > 0 ? -Math.PI / 2 + 0.25 : Math.PI / 2 - 0.25, names[k++ % names.length]);
    monolith(x + side * 4.5, z + 1.5, side > 0 ? -Math.PI / 2 + 0.15 : Math.PI / 2 - 0.15, names[k++ % names.length], 0.9);
  }
  // Iness's memorial — beside the platform, facing the visitor
  const persona = ctx.persona;
  const mainStone = monolith(3.4, -3.6, -0.55, [persona.displayName, persona.years, persona.epitaph], 1.15, true);
  const nameLight = new THREE.PointLight(0x6fe3ff, 6, 5, 2); nameLight.position.set(2.9, 1.8, -2.8); group.add(nameLight);

  // ---------------- pavilion (curved futuristic architecture)
  const pav = new THREE.Group(); pav.position.set(0, 0, -27); group.add(pav);
  const white = new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 0.3, roughness: 0.25 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2b4b66, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.35 });
  const stripGlow = new THREE.MeshBasicMaterial({ color: 0x9feaff });
  const warm = new THREE.MeshBasicMaterial({ color: 0xffd3a1 });
  for (let i = 0; i < 9; i++) {
    const s = 1 - i * 0.045, r = 9 * s;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 10, 64, Math.PI), white); rib.position.z = -i * 1.6; rib.scale.y = 0.9; rib.castShadow = true; pav.add(rib);
    const st = new THREE.Mesh(new THREE.TorusGeometry(r - 0.24, 0.04, 6, 64, Math.PI), i % 2 ? stripGlow : warm); st.position.z = -i * 1.6; st.scale.y = 0.9; pav.add(st);
  }
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 7.4, 13, 48, 1, true, -Math.PI / 2, Math.PI), glass);
  shell.rotation.x = Math.PI / 2; shell.scale.set(1, 1, 0.9); shell.position.z = -6.4; pav.add(shell);
  const pfloor = new THREE.Mesh(new THREE.CircleGeometry(9.2, 48, 0, Math.PI).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.2, metalness: 0.2 }));
  pfloor.scale.z = 1.5; pfloor.position.set(0, 0.06, 0); pfloor.rotation.y = Math.PI; pav.add(pfloor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ toneMapped: false, map: T.textPanel(1024, 800, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a3440'); g.addColorStop(1, '#141a22'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,220,170,.9)'; c.shadowColor = '#ffcf8f'; c.shadowBlur = 25;
    const br = (x, y, a, l, d) => { if (!d) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.lineWidth = d; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); br(x2, y2, a - 0.42, l * 0.74, d - 1); br(x2, y2, a + 0.42, l * 0.74, d - 1); };
    br(512, 600, -Math.PI / 2, 120, 8);
    c.fillStyle = '#fff2df'; c.font = '200 70px Segoe UI'; c.textAlign = 'center'; c.fillText('Forever in our hearts', 512, 720);
  }) }));
  wall.position.set(0, 3.5, -11); pav.add(wall);
  const pavLight = new THREE.PointLight(0xffc89a, 25, 26, 1.5); pavLight.position.set(0, 6, -6); pav.add(pavLight);
  for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) colliders.push({ c: new THREE.Vector2(sx * 8.6 * (1 - i * 0.045), -27 - i * 1.6), r: 0.6 });

  // ---------------- bollard lamps along the path
  const bollGeo = new THREE.CylinderGeometry(0.07, 0.09, 0.9, 12), bollMat = new THREE.MeshStandardMaterial({ color: 0x20262e, metalness: 0.7, roughness: 0.3 });
  const bollTop = new THREE.MeshBasicMaterial({ color: 0xffe0b0 });
  for (let z = 34; z > 10; z -= 4) for (const sx of [-2.6, 2.6]) {
    const b = new THREE.Mesh(bollGeo, bollMat); b.position.set(sx, 0.45, z); b.castShadow = true; group.add(b);
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12), bollTop); tp.position.set(sx, 0.92, z); group.add(tp);
  }
  [[-2.6, 26], [2.6, 18]].forEach(([x, z]) => { const l = new THREE.PointLight(0xffcf9a, 4, 8, 2); l.position.set(x, 1.1, z); group.add(l); });

  // ---------------- trees (blossom + green), instanced leaf cards
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.9 });
  const leafGeo = new THREE.PlaneGeometry(1, 1);
  const leafSets = [
    { tex: T.leafSprite('#f0a8dc'), color: 0xffffff },
    { tex: T.leafSprite('#9b6fd6'), color: 0xffffff },
    { tex: T.leafSprite('#3f7a3a'), color: 0xffffff },
  ];
  const treeSpots = [];
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + Math.random() * 0.1, r = 30 + Math.random() * 26;
    treeSpots.push([Math.cos(a) * r, Math.sin(a) * r * 0.9 - 2]);
  }
  [[-6, 30], [6, 28], [-13, 12], [13, 8], [-18, -14], [18, -16], [-12, -30], [12, -32], [-22, 22], [22, 20]].forEach(p => treeSpots.push(p));
  const perSet = [[], [], []];
  treeSpots.forEach(([x, z], i) => {
    if (Math.abs(x) < 3.5 && z > -2) return;
    const hgt = 4 + Math.random() * 3.5, set = i % 5 === 0 ? 1 : (i % 3 === 0 ? 2 : 0);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, hgt, 7), trunkMat); trunk.position.set(x, hgt / 2, z); trunk.castShadow = true; group.add(trunk);
    for (let b = 0; b < 3; b++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, hgt * 0.45, 5), trunkMat); br.position.set(x, hgt * 0.75, z); br.rotation.set(Math.random() - 0.5, Math.random() * 6, 0.6 + Math.random() * 0.4); br.translateY(hgt * 0.2); group.add(br); }
    const n = hi ? 220 : 120;
    for (let j = 0; j < n; j++) {
      const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), rr = Math.cbrt(Math.random());
      perSet[set].push([x + Math.sin(v) * Math.cos(u) * 2.2 * rr, hgt + 0.4 + Math.cos(v) * 1.5 * rr, z + Math.sin(v) * Math.sin(u) * 2.2 * rr]);
    }
    colliders.push({ c: new THREE.Vector2(x, z), r: 0.5 });
  });
  const dummy = new THREE.Object3D();
  const leafMeshes = [];
  perSet.forEach((pts, s) => {
    if (!pts.length) return;
    const mat = new THREE.MeshLambertMaterial({ map: leafSets[s].tex, alphaTest: 0.45, side: THREE.DoubleSide, emissive: s === 2 ? 0x000000 : 0x2a1030 });
    const im = new THREE.InstancedMesh(leafGeo, mat, pts.length); im.castShadow = true;
    pts.forEach((p, i) => { dummy.position.set(...p); dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); dummy.scale.setScalar(0.9 + Math.random() * 0.8); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    group.add(im); leafMeshes.push(im);
  });

  // ---------------- grass blades
  const bladeGeo = new THREE.PlaneGeometry(0.06, 0.45, 1, 3); bladeGeo.translate(0, 0.225, 0);
  { const p = bladeGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y / 0.5)); } }
  const grassBladeMat = new THREE.MeshLambertMaterial({ color: 0x3f7a3c, side: THREE.DoubleSide });
  const grassU = { uTime: { value: 0 } };
  grassBladeMat.onBeforeCompile = (s) => {
    s.uniforms.uTime = grassU.uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp = instanceMatrix * vec4(0.,0.,0.,1.);
      float sway = sin(uTime*1.6 + wp.x*0.35 + wp.z*0.25)*0.5 + sin(uTime*2.7 + wp.x*1.3)*0.2;
      transformed.x += sway * position.y * position.y * 0.6; transformed.z += sway * position.y * position.y * 0.3;`);
  };
  updaters.push((dt, t) => { grassU.uTime.value = t; });
  const nBlades = quality === 'high' ? 110000 : quality === 'medium' ? 60000 : 20000;
  const grass = new THREE.InstancedMesh(bladeGeo, grassBladeMat, nBlades);
  const col = new THREE.Color(); let placed = 0;
  while (placed < nBlades) {
    const x = (Math.random() - 0.5) * 80, z = (Math.random() - 0.5) * 80 + 4;
    if (Math.abs(x) < 2.3 && z > -2 && z < 38) continue;
    if (Math.hypot(x - POOL_C.x, z - POOL_C.z) < POOL_R + 0.8) continue;
    if (z < -18 && Math.abs(x) < 10 && z > -44) continue;
    dummy.position.set(x, 0, z); dummy.rotation.set(0, Math.random() * Math.PI, 0); dummy.scale.set(1, 0.6 + Math.random() * 0.9, 1); dummy.updateMatrix();
    grass.setMatrixAt(placed, dummy.matrix); col.setHSL(0.27 + Math.random() * 0.06, 0.45, 0.2 + Math.random() * 0.16); grass.setColorAt(placed, col); placed++;
  }
  group.add(grass);

  // flowers near the island
  const flowerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: false });
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 4), flowerMat, 900);
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * Math.PI * 2, r = POOL_R + 1 + Math.random() * 6; const x = POOL_C.x + Math.cos(a) * r, z = POOL_C.z + Math.sin(a) * r;
    if (Math.abs(x) < 2.3 && z > -2) { dummy.position.set(0, -10, 0); } else dummy.position.set(x, 0.25 + Math.random() * 0.2, z);
    dummy.scale.setScalar(1); dummy.updateMatrix(); flowers.setMatrixAt(i, dummy.matrix);
    flowers.setColorAt(i, col.setHSL([0.92, 0.75, 0.55, 0.13][i % 4], 0.7, 0.75));
  }
  group.add(flowers);

  // ---------------- fireflies
  const ffN = 260, ffPos = new Float32Array(ffN * 3), ffSeed = [];
  for (let i = 0; i < ffN; i++) { const x = (Math.random() - 0.5) * 60, z = (Math.random() - 0.5) * 60, y = 0.4 + Math.random() * 3; ffSeed.push([x, y, z, Math.random() * 10]); }
  const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ff = new THREE.Points(ffGeo, new THREE.PointsMaterial({ map: T.glowSprite(), size: 0.18, color: 0xffe6a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(ff);
  updaters.push((dt, t) => { for (let i = 0; i < ffN; i++) { const s = ffSeed[i]; ffPos[i * 3] = s[0] + Math.sin(t * 0.3 + s[3]) * 1.5; ffPos[i * 3 + 1] = s[1] + Math.sin(t * 0.7 + s[3] * 2) * 0.4; ffPos[i * 3 + 2] = s[2] + Math.cos(t * 0.25 + s[3]) * 1.5; } ffGeo.attributes.position.needsUpdate = true; });

  // ---------------- distant futuristic skyline
  const winTex = T.windowLights(); winTex.repeat.set(6, 10);
  const cityMat = new THREE.MeshStandardMaterial({ color: 0x0d1220, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.45, roughness: 0.6 });
  const cityGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const city = new THREE.InstancedMesh(cityGeo, cityMat, 140);
  for (let i = 0; i < 140; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.0, r = 480 + Math.random() * 260, h = 40 + Math.random() * 140;
    dummy.position.set(Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r); dummy.rotation.set(0, 0, 0); dummy.scale.set(8 + Math.random() * 12, h, 8 + Math.random() * 12); dummy.updateMatrix(); city.setMatrixAt(i, dummy.matrix);
  }
  group.add(city);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(3, 9, 260, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x5fdcff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
  beacon.position.set(-60, 120, -380); group.add(beacon);

  // ---------------- update + API
  const fog = new THREE.FogExp2(0x3a2c5e, 0.0065);
  return {
    group, colliders, fog, platform, mainStone, sky,
    spawn: new THREE.Vector3(0, 0, 31), spawnYaw: 0,
    bounds: 48,
    blocked(x, z) {
      const dp = Math.hypot(x - POOL_C.x, z - POOL_C.z);
      if (dp < POOL_R + 0.2 && !(Math.abs(x) < 1.7 && z > PLATFORM.z) && Math.hypot(x - PLATFORM.x, z - PLATFORM.z) > 4.0) return true;
      if (dp < POOL_R + 0.2 && Math.hypot(x - PLATFORM.x, z - PLATFORM.z) <= 4.0) return false;
      return false;
    },
    setPlatform(level) { platTarget = level; },
    update(dt, t) { for (const u of updaters) u(dt, t); },
  };
}
