// ETERNAL 2050 — orchestration of the three experiences
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildMemorial, PLATFORM, skyMaterial } from './memorial.js';
import { buildHome } from './home.js';
import { buildTunnel, buildPortal, buildSwirl, TUNNEL_ORIGIN, TUNNEL_LEN } from './tunnel.js';
import { Hologram } from './hologram.js';
import { Player } from './player.js';
import { Voice, isEcho } from './voice.js';
import { Brain } from './brain.js';
import { Sfx } from './sfx.js';
import { Kitchen } from './cooking.js';
import { ui } from './ui.js';
import { setAniso } from './textures.js';
import { Guests } from './guests.js';
import { Net } from './net.js';
import { Players, CHARACTERS } from './avatars.js';

// The presenter's PC (http://localhost:2050) is the HOST: it runs Iness's mind, voice and microphone.
// Classmates open http://<presenter-ip>:2050/play on their laptops: they are VISITORS with their own character.
const HOST = !location.pathname.startsWith('/play');
if (!HOST) document.body.classList.add('player');

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const QUALITY = localStorage.getItem('e2050q') || 'medium';
$('quality').value = QUALITY; $('quality2').value = QUALITY;
$('quality').onchange = e => { localStorage.setItem('e2050q', e.target.value); location.reload(); };
$('quality2').onchange = e => { localStorage.setItem('e2050q', e.target.value); location.reload(); };
// who am I: a name and one of the two characters
const ME = { name: localStorage.e2050name || '', avatar: CHARACTERS[localStorage.e2050avatar] ? localStorage.e2050avatar : 'brunette' };
$('myname').value = ME.name;
function pickChar(a) { ME.avatar = a; document.querySelectorAll('.char').forEach(b => b.classList.toggle('on', b.dataset.avatar === a)); }
document.querySelectorAll('.char').forEach(b => b.onclick = () => pickChar(b.dataset.avatar)); pickChar(ME.avatar);
document.querySelectorAll('.cimg img').forEach(i => i.onerror = () => { i.style.visibility = 'hidden'; });
$('myname').addEventListener('keydown', e => { if (e.key === 'Enter' && !$('enter').disabled) $('enter').click(); });
if (!HOST) {
  document.querySelector('.brand-sub').textContent = 'ETERNAL MEMORIAL SERVICES · VISITOR ACCESS';
  $('enter').textContent = 'ENTER THE EXHIBITION';
  document.querySelector('.intro-grid').innerHTML = '<div><b>Move</b> W A S D · <b>Look</b> mouse · <b>Run</b> Shift</div><div><b>Talk to Iness</b> press Enter, type, Enter · <b>Wave</b> G</div><div><b>Menu</b> Esc</div>';
}

// ------------------------------------------------------------------ renderer
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const PR = { low: 0.7, medium: Math.min(devicePixelRatio, 1), high: Math.min(devicePixelRatio, 1.25) }[QUALITY];
renderer.setPixelRatio(PR); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = QUALITY !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 2000);
scene.add(camera);
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

// post-processing
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: QUALITY === 'high' ? 4 : QUALITY === 'medium' ? 2 : 0 }));
composer.setPixelRatio(PR); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.55, 0.82); composer.addPass(bloom);
const fx = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAberr: { value: 0.00015 }, uDissolve: { value: 0 }, uWarp: { value: 0 }, uGrain: { value: 0.035 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uAberr, uDissolve, uWarp, uGrain; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 c = vUv - 0.5; float r = length(c);
      vec2 uv = vUv;
      vec3 col = vec3(0.0);
      if (uWarp > 0.0) { for (int i = 0; i < 8; i++) { float s = 1.0 - uWarp * 0.06 * float(i) * r; col += texture2D(tDiffuse, 0.5 + c * s).rgb; } col /= 8.0; }
      else { float a = uAberr * (1.0 + r * 4.0); col.r = texture2D(tDiffuse, uv + c * a * 8.0).r; col.g = texture2D(tDiffuse, uv).g; col.b = texture2D(tDiffuse, uv - c * a * 8.0).b; }
      if (uDissolve > 0.0) { vec2 cell = floor(vUv * uRes / 6.0); float n = h(cell); float th = uDissolve * 1.3 - r * 0.5;
        float m = step(n, th); float edge = step(n, th + 0.08) - m;
        col = mix(col, vec3(0.6, 0.95, 1.0) * 1.6, edge); col = mix(col, vec3(0.75, 0.97, 1.0) * (0.8 + 0.4 * h(cell + floor(uTime * 20.0))), m); }
      col += (h(vUv * uRes + fract(uTime) * 100.0) - 0.5) * uGrain;
      gl_FragColor = vec4(col, 1.0); }`,
});
composer.addPass(fx); composer.addPass(new OutputPass());

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); fx.uniforms.uRes.value.set(innerWidth, innerHeight); });

// ------------------------------------------------------------------ world
const ctx = { renderer, scene, camera, audioCtx, quality: QUALITY, shadows: QUALITY !== 'low', ui };
const sfx = new Sfx(audioCtx); ctx.sfx = sfx;
const player = new Player(camera, canvas);
let memorial, home, tunnel, portal, swirl, holo, kitchen, brain, voice, envMemorial, envHome, persona, guests, players, net = null;
let inessSync = null, lastPose = 0, lastIness = 0, lastKitchen = 0, worldJoined = [];
const S = { mode: 'intro', world: 'memorial', reunited: false, follow: true, activity: '', travelling: false, paused: false, typing: false };

async function load() {
  ui.loading(0.05, 'Connecting to the memorial archive…');
  persona = await (await fetch('/api/persona')).json(); ctx.persona = persona;
  ui.loading(0.12, 'Building the sanctuary…'); await sleep(30);
  memorial = buildMemorial(ctx); scene.add(memorial.group);
  ui.loading(0.3, 'Building the home…'); await sleep(30);
  home = buildHome(ctx); scene.add(home.group); home.group.visible = false;
  kitchen = new Kitchen(ctx, home);
  tunnel = buildTunnel(); scene.add(tunnel.group);
  portal = buildPortal(); scene.add(portal.group);
  swirl = buildSwirl(scene);
  // environment maps for reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene(); skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMaterial()));
  envMemorial = pmrem.fromScene(skyScene, 0.02).texture;
  envHome = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  ui.loading(0.42, 'Reconstructing Iness…');
  holo = new Hologram(ctx);
  await holo.load(ev => { if (ev.lengthComputable) ui.loading(0.42 + 0.45 * ev.loaded / ev.total, 'Reconstructing Iness… ' + Math.round(100 * ev.loaded / ev.total) + '%'); });
  scene.add(holo.root);
  holo.floorY = 0.48; holo.placeAt(PLATFORM.clone().setY(0.48), 0);
  brain = new Brain({ holo, ui, getCtx: worldContext, onAction: doAction });
  players = new Players(ctx);
  if (HOST) {
    guests = new Guests({ scene, ui, ctx }); guests.worldNames = () => players.names();
    brain.onSpeak = m => net?.send({ t: 'speak', ...m }); // her words + lip timing go to every visitor's screen
    brain.onStop = () => net?.send({ t: 'stop' });
  } else { brain.volume = 0; $('vol').value = 0; holo.head.setMixerGain(0); } // her voice comes from the presenter's speakers
  setWorld('memorial');
  ui.loading(0.95, 'Warming up the graphics…');
  renderer.compile(scene, camera); composer.render();
  ui.loading(1, 'Ready');
  $('enter').disabled = false;
}

function setWorld(w) {
  S.world = w;
  memorial.group.visible = w === 'memorial'; home.group.visible = w === 'home'; tunnel.group.visible = w === 'tunnel';
  scene.environment = w === 'home' ? envHome : envMemorial; scene.environmentIntensity = w === 'home' ? 0.35 : 0.7; renderer.toneMappingExposure = w === 'home' ? 0.85 : 1.0;
  scene.fog = w === 'memorial' ? memorial.fog : w === 'home' ? home.fog : null;
  scene.background = w === 'tunnel' ? new THREE.Color(0x02040a) : null;
  player.setWorld(w === 'memorial' ? memorial : w === 'home' ? home : null);
  if (w === 'memorial') ui.location('ETERNAL SANCTUARY<br>MEMORIAL GARDEN · DUSK'); else if (w === 'home') ui.location("INESS'S HOME<br>LIVING SPACE · EVENING"); else ui.location('IN TRANSIT');
  if (w !== 'tunnel') sfx.startAmbience(w);
  if (HOST) net?.send({ t: 'world', w });
}

// ------------------------------------------------------------------ enter
$('enter').onclick = async () => {
  ME.name = $('myname').value.trim().slice(0, 20) || (HOST ? 'Presenter' : '');
  if (!ME.name) { $('myname').focus(); $('myname').placeholder = 'Please type your first name'; return; }
  localStorage.e2050name = ME.name; localStorage.e2050avatar = ME.avatar;
  if (!HOST) return enterAsVisitor();
  await audioCtx.resume();
  $('intro').classList.add('fade'); setTimeout(() => $('intro').classList.add('hidden'), 1700);
  $('hud').classList.remove('hidden');
  player.teleport(memorial.spawn, memorial.spawnYaw); player.enabled = true; player.lock();
  S.mode = 'memorial';
  sfx.setAmbient(+$('amb').value);
  ui.status('', 'Sanctuary');
  ui.hint('Walk along the path to the memorial platform');
  setTimeout(() => ui.toast('ETERNAL SANCTUARY\nWelcome'), 1200);
  fetch('/api/visit', { method: 'POST' });
  startNet();
  // microphone
  voice = new Voice(audioCtx); voice.enabled = false; voice.pttOnly = $('pttOnly').checked;
  try { const label = await voice.start(); setTimeout(() => ui.toast('Microphone: ' + label, 3500), 3500); fillMics(); }
  catch (e) { ui.toast('Microphone unavailable — press Enter to type'); console.warn(e); }
  voice.isSpeakingOut = () => brain.isSpeaking();
  const _td = new Float32Array(256);
  voice.outLevel = () => { // RMS of her voice as it goes to the speakers
    const an = holo.head?.audioAnalyzerNode; if (!an || !brain.isSpeaking()) return 0;
    an.getFloatTimeDomainData(_td); let s = 0; for (let i = 0; i < _td.length; i++) s += _td[i] * _td[i];
    return Math.sqrt(s / _td.length) * (brain.ducked ? 0.18 : 1) * brain.gain();
  };
  const meter = $('micmeter');
  voice.onLevel = (rms) => { if (meter) meter.style.transform = `scaleX(${Math.min(1, Math.sqrt(rms) * 4.5).toFixed(3)})`; };
  // soft barge-in: lower her voice at once, stop her only when the words are really the visitor's
  voice.onBargeIn = () => brain.duck();
  let _pttWarn = 0;
  voice.onIgnoredSpeech = () => { const n = performance.now(); if (n - _pttWarn > 6000) { _pttWarn = n; ui.toast('Push-to-talk only is ON: hold V while you speak (or untick it in the Esc menu)', 3500); } };
  voice.onSpeechStart = () => { ui.status('hearing', 'Hearing you'); holo.head?.lookAtCamera(2000); };
  voice.onSpeechEnd = async (wav, barge, ptt) => {
    if (!wav) { brain.unduck(); ui.status(brain.isActive() ? 'speaking' : 'listening', brain.isActive() ? 'Speaking' : 'Listening'); return; }
    if (!brain.isActive()) ui.status('thinking', 'Understanding');
    let text = '';
    try { text = await voice.transcribe(wav); }
    catch (e) { brain.unduck(); ui.status(brain.isActive() ? 'speaking' : 'listening', brain.isActive() ? 'Speaking' : 'Listening'); ui.toast('Could not hear that clearly'); return; }
    if (!text || (barge && !ptt && isEcho(text, brain.recentSaid()))) { // nothing, or just her own voice from the speakers
      if (text) console.info('[voice] ignored echo:', text);
      brain.unduck(); ui.status(brain.isActive() ? 'speaking' : 'listening', brain.isActive() ? 'Speaking' : 'Listening'); return;
    }
    if (barge && brain.interrupt('barge')) holo.head.setMood('neutral');
    ui.you(text); brain.say(text, 'user');
  };
  // microphone diagnostics: every 3 s, a short line in data/server.log
  setInterval(() => {
    if (!voice) return; const d = { on: voice.enabled, state: voice.state, frames: voice.frames || 0, peak: +(voice.peak || 0).toFixed(4), thr: +(voice.thr || 0).toFixed(4), noise: +voice.noise.toFixed(4), herVoice: brain.isSpeaking(), busy: brain.isActive(), pttOnly: voice.pttOnly, ctx: audioCtx.state, track: voice.stream?.getAudioTracks()[0]?.label || 'NO MIC', muted: voice.stream?.getAudioTracks()[0]?.muted };
    voice.peak = 0; voice.frames = 0;
    fetch('/api/diag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).catch(() => {});
  }, 3000);
  player.onStep = () => sfx.step(S.world === 'home' ? 'wood' : onPath() ? 'stone' : 'grass');
};
function onPath() { return Math.abs(player.pos.x) < 2 || Math.hypot(player.pos.x - PLATFORM.x, player.pos.z - PLATFORM.z) < 4.4; }

// ------------------------------------------------------------------ reunion (experience 1)
async function reunion() {
  S.mode = 'reunion';
  ui.hint(''); sfx.chime(); sfx.setAmbient(0); $('amb').value = 0; // silence the background once she is here, so only her voice and yours remain
  ui.toast(`MEMORIAL RECOGNIZED\n${persona.displayName} · ${persona.years}`, 4500);
  memorial.setPlatform(1);
  await sleep(1800);
  const yaw = Math.atan2(player.pos.x - PLATFORM.x, player.pos.z - PLATFORM.z);
  net?.send({ t: 'reunion', yaw });
  holo.placeAt(PLATFORM.clone().setY(0.48), yaw);
  holo.head.setMood('neutral'); holo.head.lookAhead?.(3000);
  await holo.materialize(8000, sfx);
  memorial.setPlatform(0.38);
  holo.head.setMood('happy'); holo.head.lookAtCamera(4000);
  await sleep(700);
  S.mode = 'together'; S.reunited = true; voice.enabled = true;
  ui.status('listening', 'Listening');
  ui.hint('Speak naturally — Iness hears you.<br>Enter to type · Esc for menu');
  brain.say(`The visitor just walked up to your memorial and you have just materialized in front of them. Greet them warmly with a few words, as yourself. ${persona.visits > 1 ? 'They have visited before.' : 'This may be their first visit.'}`, 'event');
}

// ------------------------------------------------------------------ travel (experience 2)
async function travel(dest) {
  if (S.travelling || S.world === dest) return;
  S.travelling = true; S.mode = 'travel'; if (voice) voice.allowBarge = false;
  if (HOST) { net?.send({ t: 'travel', dest }); for (const k of Object.keys(kitchen.holders || {})) kitchen.release(k); }
  holo.stopWalking(); holo.standUp(); kitchen.held && kitchen.place(kitchen.held, camera.localToWorld(new THREE.Vector3(0, -0.5, -0.6)));
  ui.hint(''); ui.toast(dest === 'home' ? 'OPENING PASSAGE\nHOME' : 'OPENING PASSAGE\nSANCTUARY', 4000);
  sfx.teleport(10);
  const t0 = performance.now(); const el = () => (performance.now() - t0) / 1000;
  // portal ahead of the visitor
  const fwd = player.forward(); const pPos = player.pos.clone().addScaledVector(fwd, 5); pPos.y = S.world === 'memorial' ? 0 : 0;
  portal.group.position.copy(pPos); portal.group.lookAt(player.pos.x, 0, player.pos.z); portal.group.visible = true;
  // she comes to the visitor's side
  const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const herStart = holo.root.position.clone(), herEnd = player.pos.clone().addScaledVector(side, 1.0).addScaledVector(fwd, 0.6); herEnd.y = 0;
  player.cinematic = true;
  const startYaw = player.yaw, startPitch = player.pitch, targetYaw = Math.atan2(-fwd.x, -fwd.z);
  await animate(3.2, k => {
    swirl.set(Math.min(1, k * 1.5), el(), player.pos, holo.root.position);
    const e = ease(Math.min(1, k * 1.3)); holo.root.position.lerpVectors(herStart, herEnd, e); holo.u.uBaseY.value = holo.root.position.y;
    holo.turnTo(Math.atan2(fwd.x, fwd.z), 1 / 60, 3);
    portal.set(ease(Math.max(0, (k - 0.25) / 0.75)), el());
    player.yaw = lerpAng(startYaw, targetYaw, e); player.pitch = startPitch * (1 - e);
    if (S.world === 'memorial') memorial.setPlatform(1);
  });
  holo.head.lookAtCamera(3000);
  // the world dissolves into light as we step into the portal
  const camStart = player.pos.clone();
  await animate(2.4, k => {
    fx.uniforms.uDissolve.value = Math.max(0, (k - 0.15) / 0.85);
    fx.uniforms.uAberr.value = 0.00015 + k * 0.006; camera.fov = 72 + k * 22; camera.updateProjectionMatrix();
    player.pos.lerpVectors(camStart, pPos, ease(k) * 0.9);
    holo.root.position.copy(player.pos).addScaledVector(side, 1.0).setY(0);
    swirl.set(1, el(), player.pos, holo.root.position); portal.set(1, el());
  });
  ui.flash(true, 250); await sleep(260);
  // tunnel
  portal.group.visible = false; fx.uniforms.uDissolve.value = 0; setWorld('tunnel');
  const tStart = TUNNEL_ORIGIN.clone().setY(0); player.teleport(tStart, 0); camera.fov = 92; camera.updateProjectionMatrix();
  holo.placeAt(tStart.clone().add(new THREE.Vector3(1.1, 0.15, -1.2)), Math.PI);
  swirl.set(0, el(), player.pos, holo.root.position);
  ui.flash(false, 500);
  fx.uniforms.uWarp.value = 0.35; const bloomWas = bloom.strength; bloom.strength = 0.35;
  await animate(4.2, k => {
    const z = -Math.pow(k, 1.6) * (TUNNEL_LEN - 25);
    player.pos.set(TUNNEL_ORIGIN.x + Math.sin(k * 6) * 0.3, Math.sin(k * 9) * 0.15, z);
    player.yaw = Math.sin(k * 3) * 0.08; player.pitch = Math.sin(k * 4) * 0.04;
    holo.root.position.set(player.pos.x + 1.1, 0.15 + Math.sin(k * 7) * 0.05, z - 1.2); holo.u.uBaseY.value = holo.root.position.y;
    holo.root.rotation.y = Math.PI + 0.5; tunnel.mat.uniforms.uSpeed.value = 1 + k * 3;
    fx.uniforms.uWarp.value = 0.35 + k * 0.6; fx.uniforms.uAberr.value = 0.002 + k * 0.003;
    if (k > 0.85) ui.flash(true, 450);
  });
  await sleep(350);
  // arrival
  bloom.strength = bloomWas; fx.uniforms.uWarp.value = 0; fx.uniforms.uAberr.value = 0.00015; camera.fov = 72; camera.updateProjectionMatrix();
  setWorld(dest);
  if (dest === 'home') {
    player.teleport(arrivalSpot('home'), home.spawnYaw); // looking into the room, toward the windows and the kitchen
    holo.floorY = 0; holo.placeAt(home.holoSpawn, 0);
  } else {
    player.teleport(arrivalSpot('memorial'), 0);
    holo.floorY = 0.48; holo.placeAt(PLATFORM.clone().setY(0.48), 0); memorial.setPlatform(0.38);
  }
  holo.pulse(); swirl.set(1, el(), player.pos, holo.root.position);
  ui.flash(false, 1400);
  await animate(2.0, k => swirl.set(1 - k, el(), player.pos, holo.root.position));
  swirl.set(0, 0, player.pos, holo.root.position);
  player.cinematic = false; S.travelling = false; S.mode = 'together'; if (voice) voice.allowBarge = $('bargeOn').checked;
  if (!HOST) { ui.hint(visitorHint()); return; }
  if (dest === 'home') {
    ui.hint('Walk, talk, cook together.<br><b>E</b> interact · <b>Click</b> cut / stir · <b>Esc</b> menu');
    brain.say('You have just arrived together in your home after travelling through the light passage. Say something natural about being home together.', 'event');
  } else {
    ui.hint('Speak naturally — Iness hears you.');
    brain.say('You have both just returned to the memorial sanctuary. Say something short and natural.', 'event');
  }
}
function animate(sec, fn) { return new Promise(res => { const t0 = performance.now(); const f = () => { const k = Math.min(1, (performance.now() - t0) / (sec * 1000)); fn(k); if (k < 1) requestAnimationFrame(f); else res(); }; f(); }); }
const ease = k => k * k * (3 - 2 * k);
function lerpAng(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }

// ------------------------------------------------------------------ AI actions
function namedObject(name = '') {
  const n = name.toLowerCase(); const K = home?.kitchen;
  if (S.world !== 'home') return n.includes('stone') || n.includes('memorial') ? memorial.mainStone : null;
  if (/fridge|refrigerator/.test(n)) return K.fridge.door;
  if (/stove|cook|burner|hob/.test(n)) return K.knobs[0];
  if (/cupboard|cabinet|pantry/.test(n)) return K.upper[2].door;
  if (/sink|water/.test(n)) return K.sink;
  const it = kitchen.items.find(i => n.includes(i.id.replace(/\d/, '')) || n.includes(i.label.toLowerCase()) || (i.ingredient && n.includes(i.ingredient)));
  if (it) return it.mesh;
  if (/window|city|view/.test(n)) return home.group.children.find(c => c.isMesh && c.material === undefined) || null;
  return null;
}
function doAction({ name, arg }) {
  switch (name) {
    case 'home': if (S.world !== 'home') travel('home'); break;
    case 'memorial': if (S.world !== 'memorial') travel('memorial'); break;
    case 'cook': if (S.world === 'home') { S.activity = 'cooking tomato pasta together'; kitchen.panel.visible = true; goSpot('kitchen'); } break;
    case 'follow': S.follow = true; break;
    case 'stay': S.follow = false; holo.stopWalking(); break;
    case 'goto': if (S.world === 'home') goSpot(arg); break;
    case 'sit': if (S.world === 'home') sitDown(arg); break;
    case 'stand': holo.standUp(); break;
    case 'look': { const o = namedObject(arg); if (o) { holo.lookAtObject(o, 3000); const p = new THREE.Vector3(); o.getWorldPosition(p); net?.send({ t: 'fx', kind: 'look', p: p.toArray(), ms: 3000 }); } break; }
    case 'gesture': if (['handup', 'index', 'ok', 'thumbup', 'shrug', 'side', 'thumbdown'].includes(arg)) { const mirror = Math.random() < 0.5; holo.head.playGesture(arg, 2.5, mirror); net?.send({ t: 'fx', kind: 'gesture', arg, mirror }); } break;
    case 'mood': if (['happy', 'sad', 'love', 'neutral', 'fear', 'angry'].includes(arg)) { holo.head.setMood(arg); net?.send({ t: 'fx', kind: 'mood', arg }); } break;
  }
}
function goSpot(name = '') {
  const n = name.toLowerCase(); let key = Object.keys(home.spots).find(k => n.includes(k)) || (/cook|stove|island/.test(n) ? 'kitchen' : null);
  if (!key) return; if (key === 'kitchen' || key === 'stove') S.follow = false;
  const target = home.spots[key];
  holo.walkPath(home.navPath(holo.root.position, target), () => { holo.head.lookAtCamera(2000); });
}
function sitDown(where = '') {
  const seat = /table|dining|chair/.test(where) ? home.seats.table : home.seats.sofa; S.follow = false;
  holo.walkPath(home.navPath(holo.root.position, seat.approach), () => holo.sit(seat.pos, seat.yaw));
}

function worldContext() {
  const c = { scene: S.world === 'home' ? 'home' : 'memorial', activity: S.activity };
  const her = holo.root.position, d = Math.hypot(player.pos.x - her.x, player.pos.z - her.z);
  let obs = `the visitor is ${d < 2 ? 'right next to you' : d < 5 ? 'a few steps away' : 'across the room'}`;
  if (holo.sitting) obs += '; you are sitting';
  if (S.world === 'home') {
    const lx = player.pos.x - home.origin.x; obs += `; the visitor is in the ${lx < -3.5 ? 'kitchen' : lx < 3 ? 'dining area' : 'living room'}`;
    if (kitchen.started || /cook/.test(S.activity)) c.cooking = kitchen.status();
    const t = kitchen.pick(camera); if (t?.item) obs += `; they are looking at the ${t.item.label.toLowerCase()}`;
  }
  c.observation = obs;
  return c;
}

// kitchen events -> Iness notices
let pendingEvent = null;
function setupKitchenEvents() {
  kitchen.onEvent = (text, minor, important) => {
    if (!S.reunited || S.world !== 'home') return;
    if (!/cook/.test(S.activity)) { S.activity = 'cooking tomato pasta together'; if (!holo.walking && Math.hypot(holo.root.position.x - home.spots.kitchen.x, holo.root.position.z - home.spots.kitchen.z) > 1.5) goSpot('kitchen'); }
    if (minor && Math.random() < 0.55) return;
    const who = kitchen.actor ? `${kitchen.actor} (a classmate)` : 'The visitor';
    const msg = /^the /i.test(text) ? `(In the kitchen) ${text}` : `${who} ${text}.`;
    if (brain.isActive() || voice.state === 'speech') { if (important) pendingEvent = msg; return; }
    brain.say(msg, 'event');
  };
  kitchen.onFocus = (it) => holo.lookAtObject(it.mesh, 1800);
}

// ------------------------------------------------------------------ input
addEventListener('keydown', e => {
  if (S.mode === 'intro') return;
  if (S.typing) { if (e.code === 'Escape') closeType(); return; }
  if (e.code === 'Enter' && (S.reunited || !HOST)) { openType(); e.preventDefault(); return; }
  if (e.code === 'KeyG' && net) { net.send({ t: 'act', kind: 'wave' }); ui.toast('You waved', 1200); }
  if (!HOST) { if (e.code === 'KeyE' && S.world === 'home' && !S.travelling) kitchenOp('interact'); return; }
  if (e.code === 'KeyE' && !S.travelling) {
    if (S.world === 'home') kitchen.interact(camera);
    else if (S.mode === 'memorial' && nearPlatform(7)) reunion();
  }
  if (e.code === 'KeyV' && voice) voice.pushToTalk = true;
  if (e.code === 'KeyH' && S.reunited && !S.travelling) travel(S.world === 'home' ? 'memorial' : 'home'); // manual fallback
  if (e.code === 'KeyF' && S.reunited && S.world === 'home') { S.follow = !S.follow; if (!S.follow) holo.stopWalking(); else holo.standUp(); ui.toast(S.follow ? 'Iness will walk with you' : 'Iness will stay here', 1800); }
  if (e.code === 'F2') $('perf')?.classList.toggle('hidden');
  if (e.code === 'KeyJ') guests.togglePanel();
  if (e.code === 'KeyO') guests.togglePoll();
  if (/^Digit[1-4]$/.test(e.code)) guests.hand(+e.code.slice(5) - 1, e.shiftKey ? -1 : 1);
});
addEventListener('keyup', e => { if (e.code === 'KeyV' && voice) voice.pushToTalk = false; });
canvas.addEventListener('mousedown', e => {
  if (S.mode === 'intro' || S.paused) return;
  if (!player.locked) { player.lock(); return; }
  if (e.button === 0 && S.world === 'home') { if (HOST) kitchen.use(camera); else kitchenOp('use'); }
});
function openType() { S.typing = true; const tb = $('typebox'); tb.classList.remove('hidden'); tb.value = ''; document.exitPointerLock(); setTimeout(() => tb.focus(), 30); }
function closeType() { S.typing = false; $('typebox').classList.add('hidden'); player.lock(); }
$('typebox').addEventListener('keydown', e => { if (e.code === 'Enter') { const v = e.target.value.trim(); closeType(); if (v) { ui.you(v); if (HOST) brain.say(v, 'user'); else net?.send({ t: 'say', text: v }); } e.preventDefault(); } e.stopPropagation(); });

player.onLockChange = locked => {
  if (S.mode === 'intro') return;
  if (!locked && !S.typing) { S.paused = true; $('pause').classList.remove('hidden'); $('about').classList.add('hidden'); player.enabled = false; }
  if (locked) { S.paused = false; $('pause').classList.add('hidden'); player.enabled = true; }
};
$('pause').addEventListener('click', e => {
  const a = e.target.dataset?.act; if (!a) return;
  if (a === 'resume') player.lock();
  if (a === 'interrupt') brain.interrupt('menu');
  if (a === 'memorial') { player.lock(); if (S.reunited) travel('memorial'); }
  if (a === 'home') { player.lock(); if (S.reunited) travel('home'); else ui.toast('Meet Iness at her memorial first'); }
  if (a === 'about') showAbout();
  if (a === 'forget') { if (confirm('End the conversation and erase what Iness remembers about you?')) { brain.interrupt('menu'); fetch('/api/memory/reset', { method: 'POST' }).then(() => location.reload()); } }
});
$('vol').oninput = e => { brain.volume = +e.target.value; if (!brain.ducked) holo.head?.setMixerGain(brain.gain()); };
$('amb').oninput = e => sfx.setAmbient(+e.target.value);
$('sens').oninput = e => { if (voice) voice.sens = +e.target.value; };
$('msens').oninput = e => player.sens = +e.target.value;
$('subsOn').onchange = e => { ui.subsOn = e.target.checked; };
$('bargeOn').onchange = e => { if (voice) voice.allowBarge = e.target.checked; };
async function fillMics() {
  const sel = $('micSel'); const mics = await Voice.listMics();
  sel.innerHTML = mics.map(m => `<option value="${m.id}" ${m.label === voice.label ? 'selected' : ''}>${m.label.replace(/</g, '')}${m.loopback ? ' (records the speakers, not you)' : ''}</option>`).join('');
}
$('micSel').onchange = async e => { try { const l = await voice.switchTo(e.target.value); ui.toast('Microphone: ' + l, 2500); } catch (err) { ui.toast('Could not open that microphone'); } };
$('pttOnly').onchange = e => { if (voice) voice.pttOnly = e.target.checked; localStorage.e2050ptt = e.target.checked ? '1' : ''; ui.toast(e.target.checked ? 'Hold V while you speak' : 'Just speak naturally', 1800); };
if (localStorage.e2050ptt) $('pttOnly').checked = true;
async function showAbout() {
  const p = await (await fetch('/api/persona')).json(); const a = $('about');
  a.innerHTML = `<h3>ABOUT THIS RECONSTRUCTION</h3><p>${p.notice}</p><h3>PRESERVED MEMORIES</h3>` +
    p.memories.map(m => `<p><span class="src">${m.source.toUpperCase()}</span>${m.text}</p>`).join('') +
    `<h3>LEARNED ABOUT YOU</h3>` + (p.factsKnown.length ? p.factsKnown.map(f => `<p><span class="src">CONVERSATION</span>${f}</p>`).join('') : '<p>Nothing yet.</p>') +
    `<h3>HOW SHE WORKS</h3><p>Speech recognition: Whisper (Groq) · Mind: open-weight LLM (Groq) · Voice: neural TTS with word timing · Body: rigged 3D human with real-time lip-sync, rendered as a hologram. She never invents shared memories; she asks you instead.</p><button onclick="this.parentElement.classList.add('hidden')">Close</button>`;
  a.classList.remove('hidden');
}

// ------------------------------------------------------------------ shared world (multiplayer)
async function startNet() {
  net = new Net();
  const phoneHere = id => HOST && String(id || '').startsWith('g_'); // the presenter already draws phone visitors itself
  net.on('join', m => {
    if (phoneHere(m.player?.id)) return;
    players.add(m.player); ui.toast(`${m.player.name} entered the world`, 2500); guests?.count();
    if (HOST && !m.player.host) worldJoined.push(m.player.name);
  })
    .on('leave', m => { players.remove(m.id); guests?.count(); if (HOST) { kitchen.release(m.id); proxies.delete(m.id); } })
    .on('pose', m => { players.pose(m.id, m); if (HOST) updateProxy(m.id, m); })
    .on('say', m => {
      if (phoneHere(m.id)) return;
      players.say(m.id, m.text); if (m.id === net.id) return;
      if (HOST) guests.queue.push({ id: m.id, name: m.name, text: m.text, world: true }); else ui.you(`${m.name}: ${m.text}`);
    })
    .on('act', m => { if (!phoneHere(m.id)) players.act(m.id, m.kind); })
    .on('toast', m => ui.toast(m.text, 2500))
    .on('disconnect', () => { if (!HOST && S.mode !== 'intro') ui.status('', 'Reconnecting…'); })
    .on('reconnect', m => { if (!m) return; kitchen.myKey = m.id; for (const id of [...players.map.keys()]) players.remove(id); m.players.forEach(p => players.add(p)); if (!HOST) ui.status('', 'Visitor'); });
  if (HOST) net.on('kop', m => { // a visitor uses the kitchen: run it here with their camera and their hands
    if (S.world !== 'home' || S.travelling) return;
    const cam = proxyFor(m.id); cam.position.fromArray(m.cam, 0); cam.quaternion.fromArray(m.cam, 3); cam.updateMatrixWorld(true);
    kitchen.actAs(m.id, cam, m.name, m.op);
  });
  if (!HOST) {
    net.on('iness', m => { inessSync = m; })
      .on('speak', m => remoteSpeak(m))
      .on('stop', () => { try { holo.head.stopSpeaking(); } catch {} ui.her(''); })
      .on('fx', m => remoteFx(m))
      .on('travel', m => { if (S.mode !== 'intro' && !S.travelling) travel(m.dest); })
      .on('reunion', m => { if (S.mode !== 'intro') visitorReunion(m.yaw); })
      .on('world', m => { if (S.mode !== 'intro' && !S.travelling && m.w !== 'tunnel' && m.w !== S.world) { setWorld(m.w); player.teleport(arrivalSpot(m.w), m.w === 'home' ? home.spawnYaw : 0); } })
      .on('kitchen', m => kitchen.applySnapshot?.(m));
  }
  const w = await net.connect({ role: HOST ? 'host' : 'player', name: ME.name, avatar: ME.avatar });
  if (w) kitchen.myKey = w.id;
  if (w) { w.players.forEach(p => players.add(p)); guests?.count(); }
  return w;
}
// the presenter's PC keeps an invisible camera for each visitor: it carries what they hold and aims their kitchen actions
const proxies = new Map();
function proxyFor(id) {
  let c = proxies.get(id); if (!c) { c = new THREE.PerspectiveCamera(72, 16 / 9, 0.05, 10); scene.add(c); proxies.set(id, c); } return c;
}
function updateProxy(id, pose) {
  const c = proxies.get(id); if (!c) return; const [x, y, z, yaw, pitch] = pose.p;
  c.position.set(x, y + 1.66, z); c.rotation.set(pitch || 0, yaw, 0, 'YXZ'); c.updateMatrixWorld(true);
}
function kitchenOp(op) {
  camera.updateMatrixWorld(true);
  net?.send({ t: 'kop', op, cam: [...camera.position.toArray(), ...camera.quaternion.toArray()].map(n => +n.toFixed(4)) });
}
// where I appear after a trip: the presenter at the usual spot, visitors spread out beside them
function arrivalSpot(w) {
  let k = 0; if (!HOST && net?.id) for (const c of net.id) k = (k * 31 + c.charCodeAt(0)) >>> 0;
  const side = HOST ? 0 : ((k % 2) ? 1 : -1) * (1.1 + (k % 5) * 0.35), back = HOST ? 0 : 0.6 + (k % 3) * 0.5;
  if (w === 'home') {
    const yaw = home.spawnYaw, f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), r = new THREE.Vector3(-f.z, 0, f.x);
    const p = home.spawn.clone().addScaledVector(r, side).addScaledVector(f, -back); return home.blocked(p.x, p.z) ? home.spawn.clone() : p;
  }
  return new THREE.Vector3(side, 0, 4.2 + back);
}
const visitorHint = () => `You are <b>${ME.name}</b> · ${CHARACTERS[ME.avatar].title}<br><b>Enter</b> talk to Iness · <b>G</b> wave · <b>Esc</b> menu`;
async function enterAsVisitor() {
  await audioCtx.resume();
  $('enter').disabled = true; $('loadtext').textContent = 'Connecting to the exhibition…';
  const w = await startNet();
  if (!w) { $('loadtext').textContent = "Could not reach the presenter's computer. Check the Wi-Fi, then reload."; $('enter').disabled = false; return; }
  $('intro').classList.add('fade'); setTimeout(() => $('intro').classList.add('hidden'), 1700);
  $('hud').classList.remove('hidden');
  const st = w.state, world = st.world === 'tunnel' || !st.world ? 'memorial' : st.world;
  setWorld(world); player.teleport(arrivalSpot(world), world === 'home' ? home.spawnYaw : 0);
  if (st.reunited) { holo.presentNow(); S.reunited = true; inessSync = st.iness; memorial.setPlatform(0.38); }
  if (world === 'home') holo.floorY = 0;
  if (st.kitchen) kitchen.applySnapshot?.(st.kitchen);
  S.mode = st.reunited ? 'together' : 'visitor'; player.enabled = true; player.lock();
  sfx.setAmbient(st.reunited ? 0.05 : 0.25); $('amb').value = st.reunited ? 0.05 : 0.25;
  ui.status('', 'Visitor'); ui.hint(visitorHint());
  setTimeout(() => ui.toast(`WELCOME ${ME.name.toUpperCase()}\n${st.reunited ? 'Iness is here' : 'Walk to the memorial with the presenter'}`, 3500), 1200);
  player.onStep = () => sfx.step(S.world === 'home' ? 'wood' : onPath() ? 'stone' : 'grass');
}
async function visitorReunion(yaw) {
  S.mode = 'reunion'; sfx.chime(); sfx.setAmbient(0.05); memorial.setPlatform(1);
  holo.placeAt(PLATFORM.clone().setY(0.48), yaw); holo.head.setMood('neutral');
  await holo.materialize(8000, sfx);
  memorial.setPlatform(0.38); holo.head.setMood('happy'); holo.head.lookAtCamera(3000);
  S.mode = 'together'; S.reunited = true;
}
// keep Iness on this screen where she is on the presenter's screen
const _iv = new THREE.Vector3();
function syncIness(dt) {
  const m = inessSync; if (!m || S.travelling || holo.state !== 'present' || m.w !== S.world) return;
  const r = holo.root; _iv.set(m.x, m.y, m.z);
  if (r.position.distanceTo(_iv) > 3) r.position.copy(_iv); else r.position.lerp(_iv, Math.min(1, dt * 8));
  let d = m.ry - r.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; r.rotation.y += d * Math.min(1, dt * 8);
  holo.u.uBaseY.value = m.b;
  if (m.wk && !holo.walking) { holo.walking = true; holo.head.playAnimation('/assets/walking.fbx', null, 600); }
  else if (!m.wk && holo.walking) { holo.walking = false; holo.head.stopAnimation(); }
  if (m.st && !holo.sitting) { holo.sitting = true; holo.head.setPoseFromTemplate(holo.head.poseTemplates['sitting']); holo.head.poseName = 'sitting'; }
  else if (!m.st && holo.sitting) holo.standUp();
}
// her words arrive from the presenter's PC: same lip-sync here, sound muted (the room hears the presenter's speakers)
async function remoteSpeak(m) {
  if (S.mode === 'intro' || !holo.head || holo.state === 'hidden') return;
  const h = holo.head; h.setMixerGain(brain.gain());
  let buffer = null, words = m.words || [];
  if (m.audio) { try { const bytes = Uint8Array.from(atob(m.audio), c => c.charCodeAt(0)); buffer = await audioCtx.decodeAudioData(bytes.buffer); } catch {} }
  if (!buffer) { const dur = Math.max(0.6, m.text.length * 0.065); buffer = audioCtx.createBuffer(1, Math.ceil(dur * audioCtx.sampleRate), audioCtx.sampleRate); words = []; }
  if (!words.length) { const ws = m.text.split(/\s+/), d = buffer.duration * 1000 / ws.length; words = ws.map((w, i) => ({ w, t: i * d, d: d * 0.9 })); }
  let shown = '';
  h.speakAudio({ audio: buffer, words: words.map(w => w.w), wtimes: words.map(w => w.t), wdurations: words.map(w => w.d) }, { lipsyncLang: 'en' }, sub => { shown += sub; ui.her(ui.herPrefix(shown)); });
  setTimeout(() => { if (!shown) ui.her(m.text); }, 400);
  clearTimeout(remoteSpeak._t); remoteSpeak._t = setTimeout(() => { if (!(h.isSpeaking || h.audioPlaylist?.length)) ui.her(''); }, buffer.duration * 1000 + 4000);
}
const _lookObj = new THREE.Object3D();
function remoteFx(m) {
  if (!holo.head || holo.state === 'hidden') return;
  if (m.kind === 'gesture') holo.head.playGesture(m.arg, 2.5, !!m.mirror);
  if (m.kind === 'mood') holo.head.setMood(m.arg);
  if (m.kind === 'look' && m.p) { _lookObj.position.fromArray(m.p); _lookObj.updateMatrixWorld(); holo.lookAtObject(_lookObj, m.ms || 3000); }
}

function nearPlatform(r) { return Math.hypot(player.pos.x - PLATFORM.x, player.pos.z - PLATFORM.z) < r; }

// ------------------------------------------------------------------ loop
const perf = document.createElement('div'); perf.id = 'perf'; perf.className = 'hidden';
perf.style.cssText = 'position:fixed;right:10px;bottom:10px;font:12px monospace;color:#8ff;z-index:30;background:rgba(0,0,0,.5);padding:4px 8px'; document.body.appendChild(perf);
let frames = 0, fpsT = 0; window.__fps = 0;
const clock = new THREE.Clock(); let lastFollow = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  player.update(dt);
  if (memorial.group.visible) memorial.update(dt, t);
  if (home.group.visible) { home.update(dt, t); kitchen.update(dt, t); }
  if (tunnel.group.visible) tunnel.update(dt, t);
  holo.update(dt, t, S.travelling || !HOST ? null : player.pos);
  if (!HOST) syncIness(dt);
  players.update(dt, t, S.travelling ? 'none' : S.world);
  if (net && S.mode !== 'intro' && t - lastPose > 0.1) { // my position, 10 times a second
    lastPose = t; const p = player.pos;
    net.send({ t: 'pose', p: [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3), +player.yaw.toFixed(3), +player.pitch.toFixed(3)], mv: Math.hypot(player.vel.x, player.vel.z) > 0.4, w: S.travelling ? 'none' : S.world });
  }
  if (HOST && net && t - lastIness > 0.1) { // Iness's body, for the visitors' screens
    lastIness = t; const r = holo.root.position;
    net.send({ t: 'iness', w: S.world, x: +r.x.toFixed(3), y: +r.y.toFixed(3), z: +r.z.toFixed(3), ry: +holo.root.rotation.y.toFixed(3), b: +holo.u.uBaseY.value.toFixed(3), wk: holo.walking, st: holo.sitting, s: holo.state });
  }
  if (HOST && net && S.world === 'home' && t - lastKitchen > 0.2) { lastKitchen = t; net.send({ t: 'kitchen', ...kitchen.snapshot() }); }
  fx.uniforms.uTime.value = t;
  // approach the memorial
  if (HOST && S.mode === 'memorial' && nearPlatform(6.5)) reunion();
  if (HOST && S.mode === 'memorial') ui.prompt(nearPlatform(9) ? '<kbd>E</kbd>Approach the memorial' : '');
  // home behaviour: prompts + she walks with you
  if (!HOST) ui.prompt(S.world === 'home' && !S.travelling && !S.paused ? kitchen.describe(kitchen.pick(camera)) : '');
  else if (S.world === 'home' && !S.travelling && !S.paused) {
    ui.prompt(kitchen.describe(kitchen.pick(camera)));
    if (S.follow && !holo.sitting && t - lastFollow > 0.7) {
      lastFollow = t; const d = Math.hypot(player.pos.x - holo.root.position.x, player.pos.z - holo.root.position.z);
      if (d > 3.2 && !holo.walking) { const dir = new THREE.Vector3().subVectors(holo.root.position, player.pos).setY(0).normalize(); const goal = player.pos.clone().addScaledVector(dir, 1.6); if (!home.blocked(goal.x, goal.z)) holo.walkPath(home.navPath(holo.root.position, goal)); }
    }
  } else if (S.world !== 'home' && S.mode !== 'memorial') ui.prompt('');
  if (pendingEvent && !brain.isActive() && voice?.state !== 'speech') { const m = pendingEvent; pendingEvent = null; brain.lastEventAt = 0; brain.say(m, 'event'); }
  // classmates on their phones: greet newcomers, then answer their questions one by one
  if (HOST) guests.update(dt, t, player.pos, holo.root.position, S.mode !== 'intro' && !S.travelling, S.world === 'home' ? (x, z) => home.blocked(x, z) : null, S.world);
  if (HOST && net && t - (guests.lastPose || 0) > 0.15) { guests.lastPose = t; for (const g of guests.poses()) net.send({ t: 'gpose', ...g }); }
  if (HOST && S.reunited && !S.travelling && !brain.isActive() && voice?.state !== 'speech') {
    const j = guests.takeJoined();
    if (worldJoined.length) { const n = worldJoined; worldJoined = []; brain.lastEventAt = 0; brain.say(`${n.join(' and ')} just stepped into the world as ${n.length > 1 ? 'holographic characters' : 'a holographic character'}, standing near the visitor. They can walk around and type to you. Greet ${n.length > 1 ? 'them' : 'them'} warmly and briefly by name.`, 'event'); guests.joined.push(...j); }
    else if (j.length) { brain.lastEventAt = 0; brain.say(`${j.join(' and ')} ${j.length > 1 ? 'are classmates who' : 'is a classmate who'} just joined from their phone and now appear${j.length > 1 ? '' : 's'} as a holographic character standing near the visitor. Greet ${j.length > 1 ? 'them' : 'them'} briefly by name.`, 'event'); }
    else { const m = guests.next(); if (m) { ui.you(`${m.name}: ${m.text}`); if (m.world) { const a = players.anchor(m.id); if (a) holo.lookAtObject(a, 6000); } brain.say(`[${m.name}, a classmate]: ${m.text}`, 'user'); } }
  }
  if (window.__direct) renderer.render(scene, camera); else composer.render(dt);
  frames++; fpsT += dt; if (fpsT > 0.5) { window.__fps = Math.round(frames / fpsT); perf.textContent = `${window.__fps} fps · ${renderer.info.render.calls} draws · ${QUALITY}`; frames = 0; fpsT = 0; }
  requestAnimationFrame(loop);
}

load().then(() => { if (HOST) setupKitchenEvents(); loop(); }).catch(e => { console.error(e); ui.loading(1, 'Error: ' + e.message); });
window.__e2050 = { get players() { return players; }, get net() { return net; }, HOST, ME, get scene() { return scene; }, composer, fx, bloom, S, player, get holo() { return holo; }, get brain() { return brain; }, get kitchen() { return kitchen; }, travel, reunion, get home() { return home; }, get memorial() { return memorial; }, camera, renderer, get voice() { return voice; }, doAction, setWorld };
