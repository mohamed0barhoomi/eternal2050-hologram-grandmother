// The holographic human: a realistic rigged 3D person (TalkingHead: lip-sync, blinking,
// eye contact, gestures) rendered with a custom hologram shader that keeps facial detail.
import * as THREE from 'three';
import { TalkingHead } from '/lib/talkinghead/talkinghead.mjs';
import { glowSprite } from './textures.js';

const HOLO_VERT_PARS = `
varying vec3 vHoloWorld; varying vec3 vHoloN;
uniform float uHoloTime; uniform float uGlitch;
`;
const HOLO_FRAG_PARS = `
varying vec3 vHoloWorld; varying vec3 vHoloN;
uniform float uHoloTime, uReveal, uBaseY, uHolo, uOpacity, uGlitch, uScanBoost;
uniform vec3 uTDeep, uTBright, uTFres, uTMix;
float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
`;

// hologram colour themes: Iness is blue; the visitors' characters get their own colours
export const TINTS = {
  blue:  { deep: [0.02, 0.16, 0.42], bright: [0.62, 0.95, 1.0], fres: [0.30, 0.82, 1.0], mix: [0.7, 0.92, 1.15], glow: 0x55d6ff, ring: 0x66e6ff, part: [0.45, 0.9, 1.0] },
  gold:  { deep: [0.30, 0.13, 0.02], bright: [1.0, 0.88, 0.55], fres: [1.0, 0.70, 0.28], mix: [1.12, 0.95, 0.72], glow: 0xffb850, ring: 0xffc870, part: [1.0, 0.78, 0.4] },
  green: { deep: [0.02, 0.24, 0.12], bright: [0.66, 1.0, 0.78], fres: [0.32, 1.0, 0.6], mix: [0.78, 1.12, 0.88], glow: 0x5dff9e, ring: 0x7dffb0, part: [0.45, 1.0, 0.65] },
};

export class Hologram {
  constructor(ctx, opts = {}) {
    this.ctx = ctx;
    this.opts = { url: '/assets/avaturn.glb', body: 'F', tint: 'blue', name: 'iness', particles: ctx.quality === 'low' ? 3000 : 6500, ...opts };
    const T = TINTS[this.opts.tint] || TINTS.blue; this.tint = T;
    this.root = new THREE.Group(); this.root.name = this.opts.name;
    this.u = {
      uHoloTime: { value: 0 }, uReveal: { value: -0.2 }, uBaseY: { value: 0 }, uHolo: { value: 1 },
      uOpacity: { value: 1 }, uGlitch: { value: 0.25 }, uScanBoost: { value: 0 },
      uTDeep: { value: new THREE.Vector3(...T.deep) }, uTBright: { value: new THREE.Vector3(...T.bright) }, uTFres: { value: new THREE.Vector3(...T.fres) }, uTMix: { value: new THREE.Vector3(...T.mix) },
    };
    this.state = 'hidden';
    this.walkTarget = null; this.path = []; this.speed = 0.95; this.walking = false;
    this.faceTarget = null; this.sitting = false; this.lookObj = new THREE.Object3D();
    this.onArrive = null;
  }

  async load(onprogress) {
    const { scene, camera, audioCtx } = this.ctx;
    this.head = new TalkingHead(document.body, {
      avatarOnly: true, avatarOnlyCamera: camera, avatarOnlyScene: null,
      lipsyncModules: ['en'], lipsyncLang: 'en', audioCtx,
      modelFPS: 60, avatarIdleEyeContact: 0.6, avatarSpeakingEyeContact: 0.85,
      avatarIdleHeadMove: 0.5, avatarSpeakingHeadMove: 0.6, mixerGainSpeech: 1.6,
    });
    const isIness = this.opts.url.includes('avaturn');
    await this.head.showAvatar({
      url: this.opts.url, body: this.opts.body, avatarMood: 'neutral', lipsyncLang: 'en',
      ...(isIness ? {
        retarget: { Hips: { y: 0.03 }, Spine: { y: 0.02 }, Spine1: { y: 0.02, z: 0.01 }, Spine2: { y: 0.02, z: 0.01 }, Neck: { z: 0.02, y: 0.01 }, Head: { z: 0.02 }, LeftShoulder: { rx: -0.5 }, RightShoulder: { rx: -0.5 }, scaleToHipsLevel: 1.0 },
        baseline: { headRotateX: -0.05, eyeBlinkLeft: 0.15, eyeBlinkRight: 0.15 },
      } : {}),
    }, onprogress);
    this.armature = this.head.armature;
    this.root.add(this.armature);
    this.applyHoloMaterials();
    this.buildParticles();
    this.buildAura();
    this.setVisible(false);
    // preload walking animation
    try { await this.head.playAnimation('/assets/walking.fbx', null, 0.01); this.head.stopAnimation(); } catch (e) { console.warn('walk anim', e); }
    return this;
  }

  // ------------------------------------------------------------ hologram shader
  applyHoloMaterials() {
    const u = this.u; this.meshes = [];
    this.armature.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = false; this.meshes.push(o);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => {
        m.transparent = true; m.depthWrite = true; m.side = THREE.FrontSide;
        const name = (m.name + o.name).toLowerCase();
        const isHair = /hair|lash|brow/.test(name);
        const isEye = /eye/.test(name) && !/lash|brow/.test(name);
        m.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, u);
          s.vertexShader = HOLO_VERT_PARS + s.vertexShader
            .replace('#include <skinning_vertex>', `#include <skinning_vertex>
              vHoloWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
              float band = floor(vHoloWorld.y * 18.0 + floor(uHoloTime * 7.0));
              float gl = step(0.992, fract(sin(band * 12.9898 + floor(uHoloTime * 9.0)) * 43758.5)) * uGlitch;
              transformed.x += gl * 0.035;`)
            .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
              vHoloN = normalize(mat3(modelMatrix) * objectNormal);`);
          s.fragmentShader = HOLO_FRAG_PARS + s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
            {
              vec3 Vv = normalize(cameraPosition - vHoloWorld);
              float fres = pow(1.0 - clamp(abs(dot(normalize(vHoloN), Vv)), 0.0, 1.0), 2.4);
              float litL = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
              float albL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
              float detail = clamp(litL * 1.25 + albL * 0.55, 0.0, 1.4);
              float scan = 0.86 + 0.14 * sin(vHoloWorld.y * 310.0 - uHoloTime * 5.0);
              float sweep = smoothstep(0.05, 0.0, abs(fract(vHoloWorld.y * 0.35 - uHoloTime * 0.22) - 0.5)) * (0.5 + uScanBoost);
              vec3 deep = uTDeep, bright = uTBright;
              vec3 holo = mix(deep, bright, clamp(detail * 0.9, 0.0, 1.0)) * (0.18 + 0.95 * detail) * scan;
              // keep a hint of the real colours so clothes/skin read naturally
              holo = mix(holo, outgoingLight * uTMix + holo * 0.3, ${isEye ? '0.6' : '0.38'});
              holo += uTFres * fres * ${isHair ? '0.6' : '0.95'};
              holo += mix(uTFres, vec3(1.0), 0.4) * sweep * 0.6;
              vec3 col = mix(outgoingLight, holo, uHolo);
              float a = mix(diffuseColor.a, diffuseColor.a * clamp(${isEye ? '0.95' : '0.66'} + fres * 0.35 + detail * 0.12, 0.0, 1.0), uHolo);
              // materialization reveal (bottom -> top) with glowing edge
              float rh = vHoloWorld.y - uBaseY;
              float nz = hh(floor(vHoloWorld.xz * 55.0) + floor(rh * 55.0));
              float edge = uReveal - rh + nz * 0.05;
              if (edge < 0.0) discard;
              col += mix(uTFres, vec3(1.0), 0.5) * smoothstep(0.09, 0.0, edge) * 3.5 * step(uReveal, 2.15);
              gl_FragColor = vec4(col, a * uOpacity);
            }`);
        };
        m.customProgramCacheKey = () => 'holo' + (isHair ? 'h' : '') + (isEye ? 'e' : '');
        m.needsUpdate = true;
      });
      o.renderOrder = /hair/i.test(o.name) ? 12 : 10;
    });
    // soft light emitted by the hologram onto the environment
    if (this.opts.light === false) { this.light = { intensity: 0 }; return; } // visitors' characters: no extra lights (keeps every PC fast)
    this.light = new THREE.PointLight(this.tint.glow, 0, 4, 1.8); this.light.position.set(0, 0.25, 0.35);
    this.armature.add(this.light);
  }

  // ------------------------------------------------------------ particles
  sampleBody(n) {
    const pts = []; const v = new THREE.Vector3();
    const skinned = this.meshes.filter(m => m.isSkinnedMesh && m.geometry.attributes.position.count > 200);
    const weights = skinned.map(m => m.geometry.attributes.position.count); const total = weights.reduce((a, b) => a + b, 0);
    this.armature.updateMatrixWorld(true);
    for (let i = 0; i < n; i++) {
      let r = Math.random() * total, k = 0; while (r > weights[k]) { r -= weights[k]; k++; }
      const m = skinned[k]; const idx = Math.floor(Math.random() * weights[k]);
      m.getVertexPosition(idx, v); v.applyMatrix4(m.matrixWorld); pts.push(v.x, v.y, v.z);
    }
    return pts;
  }

  buildParticles() {
    const N = this.opts.particles; this.pN = N;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('aStart', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(N).map(() => Math.random()), 1));
    this.pMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uProg: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 }, uMap: { value: glowSprite() }, uBaseY: { value: 0 }, uMode: { value: 0 }, uCol: { value: new THREE.Vector3(...this.tint.part) } },
      vertexShader: `attribute vec3 aStart; attribute float aSeed; uniform float uProg, uTime, uBaseY, uMode; varying float vA;
        void main(){
          float h = clamp((position.y - uBaseY) / 1.8, 0.0, 1.0);
          float delay = h * 0.45 + aSeed * 0.2;
          float t = clamp((uProg - delay) / 0.4, 0.0, 1.0); t = t*t*(3.0-2.0*t);
          vec3 p = mix(aStart, position, t);
          float sw = (1.0 - t) * 1.6; float ang = uTime * (1.2 + aSeed) + aSeed * 30.0;
          p.x += cos(ang) * sw * 0.35; p.z += sin(ang) * sw * 0.35;
          p += vec3(sin(uTime*3.0+aSeed*50.0), cos(uTime*2.3+aSeed*40.0), sin(uTime*2.7+aSeed*60.0)) * 0.006;
          vA = smoothstep(0.0, 0.15, uProg - delay + 0.1) * (1.0 - smoothstep(0.85, 1.0, t) * 0.6);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (10.0 + aSeed * 14.0) / -mv.z * (1.0 + (1.0 - t) * 1.2);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uFade; uniform vec3 uCol; varying float vA;
        void main(){ vec4 c = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(uCol * 0.9, c.a * vA * uFade * 0.42); }`,
    });
    this.particles = new THREE.Points(g, this.pMat); this.particles.frustumCulled = false; this.particles.visible = false;
    this.ctx.scene.add(this.particles);
  }

  buildAura() {
    const N = 500, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { seed[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.auraMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uMap: { value: glowSprite() }, uAlpha: { value: 0 }, uCol: { value: new THREE.Vector3(...this.tint.part) } },
      vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
        void main(){ float life = fract(uTime * (0.08 + aSeed * 0.08) + aSeed * 7.0);
          float ang = aSeed * 60.0 + uTime * (0.3 + aSeed * 0.4); float r = 0.25 + 0.3 * fract(aSeed * 13.7);
          vec3 p = vec3(cos(ang) * r, life * 2.0, sin(ang) * r);
          vA = sin(life * 3.14159) * (0.4 + 0.6 * fract(aSeed * 91.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (6.0 + aSeed * 10.0) / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uAlpha; uniform vec3 uCol; varying float vA; void main(){ vec4 c = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(uCol*1.5, c.a*vA*uAlpha); }`,
    });
    this.aura = new THREE.Points(g, this.auraMat); this.aura.frustumCulled = false; this.root.add(this.aura);
    // projection ring under her feet (she carries her own emitter)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: this.tint.ring, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ring.position.y = 0.015; this.root.add(this.ring);
  }

  setVisible(v) { this.armature.visible = v; this.aura.visible = v; this.ring.visible = v; }

  // ------------------------------------------------------------ materialization
  async materialize(durMs = 7000, sfx) {
    this.state = 'materializing';
    const baseY = this.root.position.y; this.u.uBaseY.value = baseY; this.pMat.uniforms.uBaseY.value = baseY;
    this.u.uReveal.value = -0.1; this.setVisible(true); this.u.uOpacity.value = 1;
    // particles: targets on her body, starting from a swirling column above the platform
    const tgt = this.sampleBody(this.pN);
    const g = this.particles.geometry, P = g.attributes.position.array, S = g.attributes.aStart.array;
    const c = this.root.position;
    for (let i = 0; i < this.pN; i++) {
      P[i * 3] = tgt[i * 3]; P[i * 3 + 1] = tgt[i * 3 + 1]; P[i * 3 + 2] = tgt[i * 3 + 2];
      const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 1.6;
      S[i * 3] = c.x + Math.cos(a) * r; S[i * 3 + 1] = baseY + Math.random() * 3.6; S[i * 3 + 2] = c.z + Math.sin(a) * r;
    }
    g.attributes.position.needsUpdate = true; g.attributes.aStart.needsUpdate = true;
    this.particles.visible = true; this.pMat.uniforms.uFade.value = 1;
    sfx?.materialize?.();
    const t0 = performance.now();
    await new Promise(res => {
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / durMs);
        this.pMat.uniforms.uProg.value = k * 1.25;
        this.u.uReveal.value = -0.1 + Math.max(0, (k - 0.32) / 0.6) * 2.35;
        this.u.uGlitch.value = 1.0 - k * 0.8; this.u.uScanBoost.value = 1 - k;
        this.light.intensity = k * 3;
        this.auraMat.uniforms.uAlpha.value = k; this.ring.material.opacity = k * 0.5;
        if (k > 0.85) this.pMat.uniforms.uFade.value = 1 - (k - 0.85) / 0.15;
        if (k < 1) requestAnimationFrame(step); else res();
      };
      step();
    });
    this.particles.visible = false; this.u.uReveal.value = 5; this.u.uGlitch.value = 0.2;
    this.state = 'present';
  }

  // appear at once, already fully formed (someone joining an experience in progress)
  presentNow() {
    this.setVisible(true); this.particles.visible = false; this.u.uReveal.value = 5; this.u.uGlitch.value = 0.2; this.u.uScanBoost.value = 0;
    this.auraMat.uniforms.uAlpha.value = 1; this.ring.material.opacity = 0.4; this.light.intensity = 1.6; this.state = 'present';
  }
  hideNow() { this.setVisible(false); this.particles.visible = false; this.state = 'hidden'; }

  // brief energy flicker (used on arrival after teleport)
  pulse() { this.u.uScanBoost.value = 2; this.u.uGlitch.value = 1.5; setTimeout(() => { this.u.uGlitch.value = 0.2; }, 500); }

  // ------------------------------------------------------------ behaviour
  placeAt(pos, yaw = 0) { this.root.position.copy(pos); this.root.rotation.y = yaw; this.u.uBaseY.value = pos.y; }

  walkPath(points, onArrive) { this.path = points.map(p => p.clone()); this.onArrive = onArrive; this.standUp(); this.nextWaypoint(); }
  walkTo(p, onArrive) { this.walkPath([p], onArrive); }
  nextWaypoint() {
    this.walkTarget = this.path.shift() || null;
    if (this.walkTarget && !this.walking) { this.walking = true; this.head.playAnimation('/assets/walking.fbx', null, 600); }
    if (!this.walkTarget && this.walking) { this.walking = false; this.head.stopAnimation(); const cb = this.onArrive; this.onArrive = null; cb?.(); }
  }
  stopWalking() { this.path = []; this.walkTarget = null; if (this.walking) { this.walking = false; this.head.stopAnimation(); } }

  sit(seatPos, yaw) {
    this.stopWalking(); this.sitting = true; this.root.position.copy(seatPos); this.root.rotation.y = yaw; this.u.uBaseY.value = seatPos.y;
    this.head.setPoseFromTemplate(this.head.poseTemplates['sitting']); this.head.poseName = 'sitting';
  }
  standUp() {
    if (!this.sitting) return; this.sitting = false;
    this.root.position.y = this.floorY ?? 0; this.u.uBaseY.value = this.root.position.y;
    this.head.poseName = 'side'; this.head.setPoseFromTemplate(this.head.poseTemplates['side']);
  }

  lookAtObject(obj, ms = 2500) {
    if (!obj) return; const p = new THREE.Vector3(); obj.getWorldPosition(p);
    this.lookObj.position.copy(p); this.lookObj.updateMatrixWorld();
    this.head.speakTo = this.lookObj; this.faceTarget = p.clone();
    clearTimeout(this._lookT); this._lookT = setTimeout(() => { this.head.speakTo = null; this.faceTarget = null; }, ms);
  }

  update(dt, t, playerPos) {
    this.u.uHoloTime.value = t; this.pMat.uniforms.uTime.value = t; this.auraMat.uniforms.uTime.value = t;
    if (!this.head) return;
    this.head.animate(dt * 1000);
    if (this.state === 'hidden') return;
    const pos = this.root.position;
    if (this.walkTarget) {
      const d = new THREE.Vector3().subVectors(this.walkTarget, pos); d.y = 0; const dist = d.length();
      if (dist < 0.12) { this.nextWaypoint(); }
      else {
        const yaw = Math.atan2(d.x, d.z); this.turnTo(yaw, dt, 5);
        const facing = Math.cos(yaw - this.root.rotation.y);
        pos.addScaledVector(d.normalize(), Math.min(dist, this.speed * dt * Math.max(0.15, facing)));
      }
    } else if (!this.sitting) {
      // turn the body toward whoever she pays attention to
      const target = this.faceTarget || playerPos;
      if (target) { const yaw = Math.atan2(target.x - pos.x, target.z - pos.z); const diff = Math.abs(angDiff(yaw, this.root.rotation.y)); if (diff > 0.35 || this._turning) { this._turning = diff > 0.08; this.turnTo(yaw, dt, 2.2); } }
    } else if (this.head.poseName !== 'sitting') {
      this.head.poseName = 'sitting'; this.head.setPoseFromTemplate(this.head.poseTemplates['sitting']);
    }
    // gentle breathing glow
    this.light.intensity = this.state === 'present' ? 1.6 + Math.sin(t * 1.3) * 0.3 : this.light.intensity;
    this.ring.material.opacity = this.state === 'present' ? 0.35 + Math.sin(t * 2) * 0.1 : this.ring.material.opacity;
  }
  turnTo(yaw, dt, rate) { this.root.rotation.y += angDiff(yaw, this.root.rotation.y) * Math.min(1, dt * rate); }
}
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
