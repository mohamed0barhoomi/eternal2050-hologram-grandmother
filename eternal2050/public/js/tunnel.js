// EXPERIENCE 2 — portal, energy swirl and the light tunnel between worlds
import * as THREE from 'three';
import { glowSprite } from './textures.js';

export const TUNNEL_ORIGIN = new THREE.Vector3(1000, 0, 0);
export const TUNNEL_LEN = 320;

export function buildTunnel() {
  const group = new THREE.Group(); group.position.copy(TUNNEL_ORIGIN); group.visible = false;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: false, depthWrite: true,
    uniforms: { uTime: { value: 0 }, uSpeed: { value: 1 }, uIntensity: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uTime, uSpeed, uIntensity;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        float a = vUv.x * 6.2831; float z = vUv.y * 60.0 + uTime * 6.0 * uSpeed;
        float streams = 0.0;
        for (int i = 0; i < 3; i++) { float fi = float(i); streams += pow(n(vec2(vUv.x * (24.0 + fi * 11.0), z * (0.15 + fi * 0.05) + fi * 7.0)), 6.0 - fi); }
        float rings = pow(0.5 + 0.5 * sin(z * 2.0), 40.0) * 0.6;
        // hexagonal-ish grid
        vec2 g = vec2(vUv.x * 64.0, z * 1.2); vec2 gf = abs(fract(g) - 0.5); float grid = smoothstep(0.47, 0.5, max(gf.x, gf.y)) * 0.18;
        float swirl = n(vec2(vUv.x * 8.0 + z * 0.08, z * 0.25));
        vec3 base = mix(vec3(0.01, 0.03, 0.12), vec3(0.12, 0.04, 0.3), swirl);
        vec3 col = base + vec3(0.2, 0.62, 0.95) * (streams * 0.75 + grid * 0.6) + vec3(0.6, 0.4, 0.95) * rings * 0.5;
        gl_FragColor = vec4(col * uIntensity, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, TUNNEL_LEN, 64, 32, true), mat);
  tube.rotation.x = Math.PI / 2; tube.position.z = -TUNNEL_LEN / 2; group.add(tube);
  // light streaks racing past
  const N = 1400, pos = new Float32Array(N * 3), seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 5; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r + 1.6; pos[i * 3 + 2] = -Math.random() * TUNNEL_LEN; seeds[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uMap: { value: glowSprite() }, uTime: { value: 0 } },
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vS; void main(){ vec3 p = position; p.z = mod(p.z + uTime * (40.0 + aSeed * 60.0), ${TUNNEL_LEN.toFixed(1)}) - ${TUNNEL_LEN.toFixed(1)}; vS = aSeed; vec4 mv = modelViewMatrix * vec4(p,1.); gl_PointSize = min(36.0, (18.0 + aSeed * 30.0) / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uMap; varying float vS; void main(){ float a = texture2D(uMap, gl_PointCoord).a; gl_FragColor = vec4(mix(vec3(0.4,0.9,1.0), vec3(0.8,0.6,1.0), vS) * 0.9, a * 0.55); }` });
  const streaks = new THREE.Points(g, pm); streaks.frustumCulled = false; group.add(streaks);
  // exit light
  const exit = new THREE.Mesh(new THREE.CircleGeometry(6.5, 64), new THREE.MeshBasicMaterial({ color: 0xfff4e0, toneMapped: false }));
  exit.position.z = -TUNNEL_LEN + 2; group.add(exit);
  return { group, update(dt, t) { mat.uniforms.uTime.value = t; pm.uniforms.uTime.value = t; }, mat };
}

// Portal ring + vortex disc, placed in the world when travel begins.
export function buildPortal() {
  const group = new THREE.Group(); group.visible = false;
  const vortex = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uOpen;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); float a = atan(p.y, p.x);
        float sw = n(vec2(a * 3.0 + r * 6.0 - uTime * 3.0, r * 8.0 - uTime * 2.0));
        float arms = pow(0.5 + 0.5 * sin(a * 5.0 + r * 14.0 - uTime * 6.0), 3.0);
        float edge = smoothstep(uOpen, uOpen - 0.08, r);
        float rim = smoothstep(0.1, 0.0, abs(r - uOpen * 0.97)) ;
        vec3 col = mix(vec3(0.1,0.3,0.9), vec3(0.6,0.95,1.0), sw) * (0.4 + arms) + vec3(1.0) * pow(clamp(1.0 - r, 0.0, 1.0), 6.0) * 2.0;
        col += vec3(0.5, 0.9, 1.0) * rim * 3.0;
        gl_FragColor = vec4(col, (edge * (0.55 + sw * 0.4) + rim) * step(0.01, uOpen)); }`
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), vortex); disc.position.y = 2.3; group.add(disc);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x9aa8b8, metalness: 0.95, roughness: 0.2, emissive: 0x2a9fff, emissiveIntensity: 0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.12, 16, 120), ringMat); ring.position.y = 2.3; group.add(ring);
  const segs = [];
  for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 0.3), ringMat); const a = i / 12 * Math.PI * 2; s.position.set(Math.cos(a) * 2.95, 2.3 + Math.sin(a) * 2.95, 0); s.rotation.z = a; group.add(s); segs.push(s); }
  const light = new THREE.PointLight(0x55c8ff, 0, 14, 1.5); light.position.set(0, 2.3, 0.5); group.add(light);
  return {
    group,
    set(open, t) { vortex.uniforms.uOpen.value = open; vortex.uniforms.uTime.value = t; ring.scale.setScalar(0.3 + open * 0.7); ringMat.emissiveIntensity = open * 3; ring.rotation.z = t * 0.6; segs.forEach((s, i) => { const a = i / 12 * Math.PI * 2 - t * 0.4; s.position.set(Math.cos(a) * 2.95 * (0.3 + open * 0.7), 2.3 + Math.sin(a) * 2.95 * (0.3 + open * 0.7), 0); s.rotation.z = a; s.visible = open > 0.05; }); light.intensity = open * 40; },
  };
}

// Swirl of energy particles around a set of anchor points (player + hologram)
export function buildSwirl(scene) {
  const N = 2400, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uMap: { value: glowSprite() }, uTime: { value: 0 }, uLevel: { value: 0 }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() } },
    vertexShader: `attribute float aSeed; uniform float uTime, uLevel; uniform vec3 uA, uB; varying float vA;
      void main(){ vec3 c = aSeed < 0.5 ? uA : uB; float s = fract(aSeed * 2.0);
        float ang = s * 80.0 + uTime * (1.5 + s * 2.5); float hgt = fract(s * 7.3 + uTime * (0.15 + s * 0.2)) * 2.6;
        float r = (0.5 + s * 0.9) * (1.2 - uLevel * 0.4);
        vec3 p = c + vec3(cos(ang) * r, hgt, sin(ang) * r);
        vA = uLevel * sin(fract(s * 7.3 + uTime * (0.15 + s * 0.2)) * 3.14159);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = (14.0 + s * 26.0) / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uMap; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.45,0.9,1.0)*1.7, texture2D(uMap, gl_PointCoord).a * vA); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
  return { set(level, t, a, b) { m.uniforms.uLevel.value = level; m.uniforms.uTime.value = t; m.uniforms.uA.value.copy(a); m.uniforms.uB.value.copy(b); pts.visible = level > 0.001; } };
}
