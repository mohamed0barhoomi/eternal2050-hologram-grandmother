// Procedural sound design (no audio files): wind, water, pad, footsteps, materialization, teleport, kitchen.
export class Sfx {
  constructor(ctx) {
    this.ctx = ctx; this.master = ctx.createGain(); this.master.gain.value = 0.6; this.master.connect(ctx.destination);
    this.amb = ctx.createGain(); this.amb.gain.value = 0; this.amb.connect(this.master);
    this.noiseBuf = this.makeNoise(4);
    this.loops = {};
  }
  makeNoise(sec, brown = false) {
    const b = this.ctx.createBuffer(1, this.ctx.sampleRate * sec, this.ctx.sampleRate), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  noiseSrc(loop = true) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = loop; return s; }
  setVolume(v) { this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2); }

  // --- ambience beds
  startAmbience(kind) {
    this.stopAmbience();
    const c = this.ctx, out = c.createGain(); out.gain.value = 0; out.connect(this.amb); const nodes = [out];
    if (kind === 'memorial') {
      const wind = this.noiseSrc(), wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 400; const wg = c.createGain(); wg.gain.value = 0.18;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 250; lfo.connect(lg); lg.connect(wf.frequency);
      wind.connect(wf); wf.connect(wg); wg.connect(out); wind.start(); lfo.start(); nodes.push(wind, lfo);
      const water = this.noiseSrc(), hf = c.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 2200; hf.Q.value = 0.7; const hg = c.createGain(); hg.gain.value = 0.035;
      water.connect(hf); hf.connect(hg); hg.connect(out); water.start(); nodes.push(water);
      // crickets
      this._cr = setInterval(() => { if (Math.random() < 0.5) this.chirp(out); }, 900);
    } else if (kind === 'home') {
      const room = this.noiseSrc(), rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 180; const rg = c.createGain(); rg.gain.value = 0.06;
      room.connect(rf); rf.connect(rg); rg.connect(out); room.start(); nodes.push(room);
    }
    out.gain.setTargetAtTime(1, c.currentTime, 1.5);
    this.ambNodes = nodes;
  }
  stopAmbience() {
    clearInterval(this._cr);
    if (!this.ambNodes) return; const [out, ...src] = this.ambNodes; out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.6);
    setTimeout(() => src.forEach(n => { try { n.stop(); } catch {} }), 2500); this.ambNodes = null;
  }
  setAmbient(v) { this.amb.gain.setTargetAtTime(v, this.ctx.currentTime, 0.3); }
  pad(freqs, out, vol, nodes) {
    const c = this.ctx, g = c.createGain(); g.gain.value = vol; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(g); g.connect(out);
    freqs.forEach((fr, i) => { for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr / 2; o.detune.value = det + i; o.connect(f); o.start(); nodes.push(o); } });
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.05; lg.gain.value = 400; lfo.connect(lg); lg.connect(f.frequency); lfo.start(); nodes.push(lfo);
  }
  chirp(out) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 4200 + Math.random() * 600;
    g.gain.value = 0; o.connect(g); g.connect(out);
    for (let i = 0; i < 3; i++) { g.gain.setValueAtTime(0.012, t + i * 0.07); g.gain.setValueAtTime(0, t + i * 0.07 + 0.035); }
    o.start(t); o.stop(t + 0.3);
  }
  // --- one-shots
  step(surface = 'stone') {
    const c = this.ctx, t = c.currentTime, s = this.noiseSrc(false), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = surface === 'wood' ? 700 : surface === 'grass' ? 1800 : 1100; f.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(surface === 'grass' ? 0.05 : 0.09, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 3); s.stop(t + 0.15);
  }
  tone(freq, dur, vol = 0.05, type = 'sine', when = 0, out = this.master) {
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05); return o;
  }
  chime() { [880, 1318.5, 1760].forEach((f, i) => this.tone(f, 1.6, 0.04, 'sine', i * 0.12)); }
  materialize() {
    const c = this.ctx, t = c.currentTime;
    const s = this.noiseSrc(false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = 4;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + 6.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 2); g.gain.exponentialRampToValueAtTime(0.0001, t + 7.5);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 8);
    const notes = [440, 554.4, 659.3, 880, 1108.7, 1318.5, 1760];
    for (let i = 0; i < 28; i++) this.tone(notes[i % notes.length] * (i > 14 ? 2 : 1), 0.9, 0.018, 'sine', i * 0.24);
    const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(110, t + 7);
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.18, t + 3); og.gain.exponentialRampToValueAtTime(0.0001, t + 8); o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 8.2);
    setTimeout(() => this.chime(), 6800);
  }
  teleport(dur = 9) {
    const c = this.ctx, t = c.currentTime;
    const s = this.noiseSrc(false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(1500, t + 3); f.frequency.exponentialRampToValueAtTime(5000, t + dur - 1.5); f.frequency.exponentialRampToValueAtTime(300, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 2.5); g.gain.setValueAtTime(0.25, t + dur - 1.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 1);
    const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(40, t); o.frequency.exponentialRampToValueAtTime(160, t + dur - 1);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.12, t + 3); og.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    o.connect(lp); lp.connect(og); og.connect(this.master); o.start(t); o.stop(t + dur + 0.5);
    setTimeout(() => this.chime(), (dur - 0.6) * 1000);
  }
  click() { this.tone(1800, 0.06, 0.03, 'square'); }
  pickup() { this.tone(660, 0.12, 0.04, 'triangle'); this.tone(990, 0.12, 0.03, 'triangle', 0.05); }
  place() { const c = this.ctx, t = c.currentTime, s = this.noiseSrc(false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 0.15); }
  chop() { const c = this.ctx, t = c.currentTime, s = this.noiseSrc(false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'highpass'; f.frequency.value = 1500; g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 0.1); this.tone(180, 0.08, 0.08, 'sine'); }
  door() { this.tone(140, 0.25, 0.05, 'sine'); const c = this.ctx, t = c.currentTime, s = this.noiseSrc(false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 400; g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 0.35); }
  pour() { const c = this.ctx, t = c.currentTime, s = this.noiseSrc(false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 1; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 1.7); }
  // continuous loops (boil / sizzle) with a level 0..1
  loop(name, level) {
    let L = this.loops[name];
    if (!L && level <= 0) return;
    if (!L) {
      const c = this.ctx, s = this.noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); g.gain.value = 0;
      if (name === 'sizzle') { f.type = 'highpass'; f.frequency.value = 3000; } else { f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.8; }
      s.connect(f); f.connect(g); g.connect(this.master); s.start(); L = this.loops[name] = { s, g };
      if (name === 'boil') { L.iv = setInterval(() => { if (L.level > 0.3) for (let i = 0; i < 3; i++) this.tone(200 + Math.random() * 500, 0.05, 0.02 * L.level, 'sine', Math.random() * 0.3); }, 300); }
    }
    L.level = level; L.g.gain.setTargetAtTime(level * (name === 'sizzle' ? 0.06 : 0.08), this.ctx.currentTime, 0.4);
  }
}
