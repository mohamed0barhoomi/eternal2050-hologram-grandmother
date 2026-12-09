// Always-on microphone with voice-activity detection, pre-roll, barge-in, and Whisper STT.
export class Voice {
  constructor(audioCtx) {
    this.ctx = audioCtx; this.sens = 5; this.enabled = true; this.allowBarge = true;
    this.isSpeakingOut = () => false; // set by brain: is the hologram talking?
    this.outLevel = () => 0;           // set by main: current RMS of her voice before the speakers
    this.echo = 0.35;                  // learned ratio mic-level / her-voice-level (speaker -> mic leakage)
    this.lastOutAt = -1e9; this.bargeCandidate = false; this.level = 0;
    this.onSpeechStart = null; this.onSpeechEnd = null; this.onBargeIn = null; this.onLevel = null;
    this.noise = 0.004; this.state = 'idle';
    this.buf = []; this.pre = []; this.preMax = 0;
    this.loudMs = 0; this.quietMs = 0; this.speechMs = 0; this.pushToTalk = false; this.pttOnly = false;
  }
  // Real microphones only: "Stereo Mix"-type devices record the speakers, not the visitor.
  static isLoopback(label) { return /stereo mix|mixage st|what u hear|loopback|wave out|sortie|cable output|virtual/i.test(label || ''); }
  static async listMics() {
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId !== 'communications');
    return devs.map(d => ({ id: d.deviceId, label: d.label || 'Microphone', loopback: Voice.isLoopback(d.label) }));
  }
  async start(deviceId) {
    const base = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
    // first open the default device (this also unlocks device names), then switch away from loopback devices
    let stream = await navigator.mediaDevices.getUserMedia({ audio: deviceId ? { ...base, deviceId: { exact: deviceId } } : base });
    let label = stream.getAudioTracks()[0]?.label || '';
    if (!deviceId) {
      const mics = await Voice.listMics();
      const saved = localStorage.e2050mic && mics.find(m => m.id === localStorage.e2050mic && !m.loopback);
      const best = saved || mics.find(m => !m.loopback && /micro|mic|r[ée]seau|array|headset|casque/i.test(m.label) && !/ai noise|asus/i.test(m.label)) || mics.find(m => !m.loopback);
      if (best && (Voice.isLoopback(label) || saved) && best.label !== label) {
        stream.getTracks().forEach(t => t.stop());
        stream = await navigator.mediaDevices.getUserMedia({ audio: { ...base, deviceId: { exact: best.id } } });
        label = stream.getAudioTracks()[0]?.label || best.label;
      }
    }
    this.stream = stream; this.label = label;
    if (this.src) { try { this.src.disconnect(); } catch {} }
    const src = this.ctx.createMediaStreamSource(this.stream); this.src = src;
    if (!this.node) {
      const node = this.ctx.createScriptProcessor(2048, 1, 1);
      this.rate = this.ctx.sampleRate; this.preMax = Math.round(this.rate * 0.45 / 2048);
      node.onaudioprocess = e => this.process(e.inputBuffer.getChannelData(0));
      const mute = this.ctx.createGain(); mute.gain.value = 0;
      node.connect(mute); mute.connect(this.ctx.destination);
      this.node = node;
    }
    src.connect(this.node);
    return label;
  }
  async switchTo(deviceId) {
    this.stream?.getTracks().forEach(t => t.stop());
    localStorage.e2050mic = deviceId; this.noise = 0.004; this.reset();
    return this.start(deviceId);
  }
  process(data) {
    const chunk = new Float32Array(data);
    let s = 0; for (let i = 0; i < chunk.length; i++) s += chunk[i] * chunk[i];
    const rms = Math.sqrt(s / chunk.length); const ms = chunk.length / this.rate * 1000;
    this.level = rms; this.onLevel?.(rms);
    if (!this.enabled) { this.reset(); return; }
    const now = performance.now();
    const out = this.outLevel();
    const speaking = this.isSpeakingOut();
    if (speaking || out > 0.002) this.lastOutAt = now;
    const talkingOut = speaking || now - this.lastOutAt < 700; // include the room/speaker tail
    // learn how much of her voice leaks from the speakers into the mic (only while nobody else talks)
    if (out > 0.01 && this.state === 'idle') { const r = rms / out; if (r < this.echo * 2.5) this.echo = this.echo * 0.97 + r * 0.03; }
    // adapt the noise floor when nobody speaks
    if (this.state === 'idle' && !talkingOut && rms < this.noise * 2.5) this.noise = this.noise * 0.97 + rms * 0.03;
    const factor = 1 + (10 - this.sens) * 0.6;             // sens 10 -> very sensitive
    const thr = Math.max(this.noise * (2.2 + factor), 0.004 + (10 - this.sens) * 0.0012);
    const echoLvl = this.echo * Math.max(out, talkingOut ? this.lastOut || 0 : 0);
    if (out > 0) this.lastOut = this.lastOut ? Math.max(out, this.lastOut * 0.9) : out; else this.lastOut = (this.lastOut || 0) * 0.9;
    const bargeThr = Math.max(thr * 1.8, echoLvl * 2.6);
    this.thr = thr; this.peak = Math.max(this.peak || 0, rms); this.frames = (this.frames || 0) + 1;
    const loud = this.pushToTalk || rms > (talkingOut ? bargeThr : thr);
    if (this.state === 'idle') {
      this.pre.push(chunk); if (this.pre.length > this.preMax) this.pre.shift();
      if (this.pttOnly && !this.pushToTalk) { this.loudMs = 0; if (rms > thr * 2 && !talkingOut) this.onIgnoredSpeech?.(); return; }
      if (talkingOut && !this.allowBarge && !this.pushToTalk) { this.loudMs = 0; return; }
      this.loudMs = loud ? this.loudMs + ms : 0;
      if (this.loudMs >= (talkingOut ? 220 : 110)) {
        this.state = 'speech'; this.buf = [...this.pre]; this.pre = []; this.quietMs = 0; this.speechMs = this.loudMs;
        this.bargeCandidate = talkingOut; this.wasPTT = this.pushToTalk;
        if (talkingOut) this.onBargeIn?.(this.bargeCandidate);
        this.onSpeechStart?.();
      }
    } else {
      this.buf.push(chunk); this.speechMs += ms;
      const endThr = talkingOut ? Math.max(thr * 0.7, echoLvl * 1.6) : thr * 0.7;
      this.quietMs = (rms > endThr || this.pushToTalk) ? 0 : this.quietMs + ms;
      if (this.quietMs > 750 || this.speechMs > 30000) this.finish();
    }
  }
  reset() { this.state = 'idle'; this.buf = []; this.loudMs = 0; this.quietMs = 0; }
  finish() {
    const chunks = this.buf; this.reset();
    const total = chunks.reduce((a, c) => a + c.length, 0);
    const barge = this.bargeCandidate; this.bargeCandidate = false;
    if (total / this.rate < 0.45) { this.onSpeechEnd?.(null, barge, this.wasPTT); return; }
    this.onSpeechEnd?.(encodeWav(chunks, this.rate, 16000), barge, this.wasPTT);
  }
  async transcribe(wav) {
    const r = await fetch('/api/stt', { method: 'POST', body: wav, headers: { 'Content-Type': 'audio/wav' } });
    if (!r.ok) throw new Error('stt ' + r.status);
    const { text } = await r.json(); return clean(text);
  }
}
// true when a transcript is mostly words she said herself a moment ago (speaker echo)
export function isEcho(text, said) {
  const norm = t => (t || '').toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(w => w.length > 1);
  const a = norm(text), b = new Set(norm(said)); if (!a.length || !b.size) return false;
  const hit = a.filter(w => b.has(w)).length; return hit / a.length >= 0.6;
}
const JUNK = /^(thank you\.?|thanks for watching!?|you|bye\.?|\.|okay\.?|uh+|um+|hmm+|so|yeah)$/i;
function clean(t) { t = (t || '').replace(/\s+/g, ' ').trim(); if (!t || JUNK.test(t) || !/[a-z]/i.test(t)) return ''; return t; }

function encodeWav(chunks, inRate, outRate) {
  const total = chunks.reduce((a, c) => a + c.length, 0); const all = new Float32Array(total); let o = 0;
  for (const c of chunks) { all.set(c, o); o += c.length; }
  const ratio = inRate / outRate, n = Math.floor(total / ratio); const pcm = new Int16Array(n);
  for (let i = 0; i < n; i++) { const a = Math.floor(i * ratio), b = Math.min(total - 1, Math.floor((i + 1) * ratio)); let s = 0; for (let j = a; j <= b; j++) s += all[j]; s /= (b - a + 1); pcm[i] = Math.max(-1, Math.min(1, s)) * 32767; }
  const buf = new ArrayBuffer(44 + pcm.byteLength), v = new DataView(buf); const w = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.byteLength, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, outRate, true); v.setUint32(28, outRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.byteLength, true);
  new Int16Array(buf, 44).set(pcm); return new Blob([buf], { type: 'audio/wav' });
}
