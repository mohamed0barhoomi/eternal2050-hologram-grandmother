// Conversation engine: streaming LLM -> sentence pipeline -> neural TTS with word timings -> lip-sync.
// Handles interruptions and silent action tags (<<home>>, <<gesture:ok>>, ...).
export class Brain {
  constructor({ holo, ui, getCtx, onAction }) {
    this.holo = holo; this.ui = ui; this.getCtx = getCtx; this.onAction = onAction;
    this.gen = 0; this.abort = null; this.pendingTTS = 0; this.heard = ''; this.busy = false; this.volume = 1;
    this.afterSpeech = []; this.lastEventAt = 0; this.saidLog = []; this.ducked = false;
    this.onSpeak = null; this.onStop = null; // used to mirror her voice and lips on the other visitors' screens
  }
  // what she said in the last few seconds (used to recognise her own voice coming back through the mic)
  recentSaid(ms = 15000) { const now = performance.now(); this.saidLog = this.saidLog.filter(x => now - x.t < 30000); return this.saidLog.filter(x => now - x.t < ms).map(x => x.text).join(' '); }
  gain() { return this.volume * 1.6; }
  duck() { if (!this.isSpeaking() || this.ducked) return; this.ducked = true; try { this.head?.setMixerGain(this.gain() * 0.18, null, 0.08); } catch {} }
  unduck() { if (!this.ducked) return; this.ducked = false; try { this.head?.setMixerGain(this.gain(), null, 0.25); } catch {} }
  get head() { return this.holo.head; }
  isSpeaking() { const h = this.head; return !!(h && (h.isSpeaking || h.audioPlaylist?.length)) || this.pendingTTS > 0 || this._fallbackSpeaking; }
  isActive() { return this.busy || this.isSpeaking(); }

  interrupt(reason = 'barge') {
    if (!this.isActive()) return false;
    this.gen++; this.abort?.abort(); this.abort = null; this.busy = false; this.pendingTTS = 0;
    try { this.head?.stopSpeaking(); } catch {}
    this.onStop?.();
    if (this.ducked) { this.ducked = false; try { this.head?.setMixerGain(this.gain()); } catch {} }
    speechSynthesis?.cancel(); this._fallbackSpeaking = false;
    this.afterSpeech = [];
    if (this.heard) fetch('/api/interrupted', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ heard: this.heard }) }).catch(() => {});
    this.ui.her('');
    this.ui.status('listening', 'Listening');
    return true;
  }

  // kind: 'user' (visitor speech/text) or 'event' (something happened in the world)
  async say(input, kind = 'user') {
    if (kind === 'event') {
      if (this.isActive()) return; // never talk over herself for an event
      if (performance.now() - this.lastEventAt < 9000) return; this.lastEventAt = performance.now();
    }
    this.interrupt('new');
    const gen = ++this.gen; this.busy = true; this.heard = '';
    const ac = new AbortController(); this.abort = ac;
    this.ui.status('thinking', 'Thinking');
    let res;
    try {
      res = await fetch('/api/chat', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ input, kind, ctx: this.getCtx() }) });
    } catch (e) { if (gen === this.gen) { this.busy = false; this.ui.status('listening', 'Listening'); } return; }
    if (!res.ok) { this.busy = false; this.ui.toast('Connection to the memorial AI was lost'); this.ui.status('listening', 'Listening'); return; }
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = '', all = '', ttsChain = Promise.resolve();
    const flush = (final) => {
      // take complete sentences out of the buffer
      while (true) {
        const tagOpen = buf.lastIndexOf('<<'); const tagClose = buf.lastIndexOf('>>');
        const m = buf.match(/^([\s\S]*?[.!?…]+["')\]]?)(\s+|$)/);
        let piece = null;
        if (m && (m[2] || final) && !(tagOpen > tagClose && tagOpen < m[1].length)) { piece = m[1]; buf = buf.slice(m[0].length); }
        else if (final && buf.trim()) { piece = buf; buf = ''; }
        else if (!final && buf.length > 220 && buf.indexOf(', ', 80) > 0) { const i = buf.indexOf(', ', 80); piece = buf.slice(0, i + 1); buf = buf.slice(i + 2); }
        if (piece === null) break;
        const { text, tags } = parseTags(piece);
        if (/<<silent>>/.test(piece) && !text.trim()) { continue; }
        for (const t of tags) this.handleTag(t, gen);
        if (text.trim()) { const p = this.tts(text.trim(), gen); ttsChain = ttsChain.then(() => p).then(item => item && this.speak(item, gen)); }
      }
    };
    try {
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        if (gen !== this.gen) return;
        const s = dec.decode(value, { stream: true }); buf += s; all += s; flush(false);
      }
      flush(true);
    } catch (e) { if (e.name !== 'AbortError') console.warn(e); }
    if (gen !== this.gen) return;
    if (/<<silent>>/.test(all) && !parseTags(all).text.trim()) { this.busy = false; this.ui.status('listening', 'Listening'); return; }
    await ttsChain;
    this.busy = false;
    // wait for the voice to finish, then run deferred actions (e.g. teleport)
    const waitEnd = () => new Promise(r => { const chk = () => (gen !== this.gen ? r(false) : this.isSpeaking() ? setTimeout(chk, 120) : r(true)); chk(); });
    const ok = await waitEnd();
    if (!ok) return;
    this.ui.status('listening', 'Listening');
    setTimeout(() => { if (!this.isSpeaking()) this.ui.her(''); }, 3500);
    const acts = this.afterSpeech; this.afterSpeech = [];
    for (const a of acts) this.onAction(a);
  }

  handleTag(tag, gen) {
    const [name, arg] = tag.split(':').map(s => s?.trim());
    if (name === 'remember' || name === 'silent') return;
    if (['home', 'memorial', 'cook', 'sit'].includes(name)) { this.afterSpeech.push({ name, arg }); return; }
    this.onAction({ name, arg });
  }

  async tts(text, gen) {
    this.pendingTTS++;
    try {
      const r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!r.ok) throw new Error('tts');
      const { audio, words } = await r.json();
      const bytes = Uint8Array.from(atob(audio), c => c.charCodeAt(0));
      const buffer = await this.head.audioCtx.decodeAudioData(bytes.buffer);
      return { text, buffer, words, b64: audio };
    } catch (e) {
      console.warn('TTS failed, using fallback voice', e);
      return { text, fallback: true };
    } finally { this.pendingTTS--; }
  }

  speak(item, gen) {
    if (gen !== this.gen) return;
    const h = this.head;
    this.ui.status('speaking', 'Speaking');
    if (item.fallback) return this.fallbackSpeak(item.text, gen);
    let words = item.words || [];
    if (!words.length) { const ws = item.text.split(/\s+/); const d = item.buffer.duration * 1000 / ws.length; words = ws.map((w, i) => ({ w, t: i * d, d: d * 0.9 })); }
    this.onSpeak?.({ text: item.text, audio: item.b64, words });
    let shown = '';
    this.saidLog.push({ t: performance.now() + item.buffer.duration * 1000, text: item.text });
    h.speakAudio({ audio: item.buffer, words: words.map(w => w.w), wtimes: words.map(w => w.t), wdurations: words.map(w => w.d) }, { lipsyncLang: 'en' }, (sub) => {
      if (gen !== this.gen) return; shown += sub; this.heard += sub; this.ui.her(shown.trim() ? (this.ui.herPrefix(shown)) : '');
    });
    // make sure the full sentence is shown even if subtitle callbacks are sparse
    setTimeout(() => { if (gen === this.gen && !shown) this.ui.her(item.text); }, 400);
  }

  fallbackSpeak(text, gen) {
    return new Promise(res => {
      const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.95; u.pitch = 1.0;
      const v = speechSynthesis.getVoices().find(v => /Ava|Aria|Jenny|Zira|female/i.test(v.name) && /en/i.test(v.lang)); if (v) u.voice = v;
      this._fallbackSpeaking = true; this.ui.her(text); this.onSpeak?.({ text, audio: '', words: [] }); this.saidLog.push({ t: performance.now() + text.length * 70, text }); this.heard += text + ' ';
      // silent buffer so the lips still move with estimated timings
      const ws = text.split(/\s+/), dur = Math.max(0.6, text.length * 0.065), ctx = this.head.audioCtx;
      const buf = ctx.createBuffer(1, Math.ceil(dur * ctx.sampleRate), ctx.sampleRate); const d = dur * 1000 / ws.length;
      this.head.speakAudio({ audio: buf, words: ws, wtimes: ws.map((_, i) => i * d), wdurations: ws.map(() => d * 0.85) }, { lipsyncLang: 'en' });
      u.onend = u.onerror = () => { this._fallbackSpeaking = false; res(); };
      speechSynthesis.speak(u);
    });
  }
}

export function parseTags(s) {
  const tags = []; const text = s.replace(/<<([^>]*)>>/g, (_, t) => { tags.push(t); return ''; }).replace(/<<[^>]*$/, '').replace(/\*[^*]+\*/g, '').replace(/\s+/g, ' ');
  return { text, tags };
}
