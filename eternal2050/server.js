// ETERNAL 2050 — local server
// Serves the 3D experience and proxies the AI services so API keys never reach the browser.
import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import QRCode from 'qrcode';
import { WebSocketServer } from 'ws';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 2050);
const KEYS = (process.env.GROQ_API_KEYS || process.env.GROQ_API_KEY || '').split(',').map(s => s.trim()).filter(Boolean);
const CHAT_MODEL = process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-120b';
const FAST_MODEL = process.env.GROQ_FAST_MODEL || 'openai/gpt-oss-20b';
const STT_MODEL = process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
const GROQ = 'https://api.groq.com/openai/v1';

const persona = JSON.parse(fs.readFileSync(path.join(__dirname, 'persona', 'iness.json'), 'utf8'));
const MEMORY_FILE = path.join(__dirname, 'data', 'memory.json');

if (!KEYS.length) console.warn('\n  !! No GROQ_API_KEYS in .env — voice AI will not work.\n');

// ---------------------------------------------------------------- key rotation
let keyIndex = 0;
async function groqFetch(endpoint, init, tries = KEYS.length) {
  let lastErr;
  for (let i = 0; i < Math.max(1, tries); i++) {
    const key = KEYS[keyIndex % KEYS.length];
    const res = await fetch(GROQ + endpoint, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${key}` } });
    if (res.status === 429 || res.status === 401 || res.status === 403 || res.status >= 500) {
      lastErr = new Error(`Groq ${res.status}: ${(await res.text()).slice(0, 200)}`);
      keyIndex++;
      continue;
    }
    return res;
  }
  throw lastErr || new Error('Groq unavailable');
}

// ---------------------------------------------------------------- memory
function loadMemory() {
  try { return JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf8')); }
  catch { return { visits: 0, facts: [], summary: '', history: [] }; }
}
let memory = loadMemory();
function saveMemory() {
  fs.mkdirSync(path.dirname(MEMORY_FILE), { recursive: true });
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(memory, null, 2));
}

async function compactHistory() {
  // Keep the prompt small: fold the oldest turns into a long-term summary.
  if (memory.history.length < 48) return;
  const old = memory.history.splice(0, 24);
  const transcript = old.map(m => `${m.role === 'user' ? 'Visitor' : m.role === 'assistant' ? 'Iness' : 'Event'}: ${m.content}`).join('\n');
  try {
    const res = await groqFetch('/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: FAST_MODEL, temperature: 0.2, max_tokens: 400, reasoning_effort: 'low',
        messages: [
          { role: 'system', content: 'Summarize this conversation between a visitor and Iness in under 120 words. Keep names, feelings, problems shared, promises and plans. Plain text.' },
          { role: 'user', content: (memory.summary ? `Earlier summary: ${memory.summary}\n\n` : '') + transcript }
        ]
      })
    });
    const j = await res.json();
    memory.summary = j.choices?.[0]?.message?.content?.trim() || memory.summary;
  } catch (e) { console.warn('summary failed', e.message); memory.history.unshift(...old); }
  saveMemory();
}

// ---------------------------------------------------------------- prompt
function systemPrompt(ctx = {}) {
  const mem = persona.memories.map(m => `- ${m.text}`).join('\n');
  const facts = memory.facts.length ? memory.facts.map(f => `- ${f}`).join('\n') : '- (nothing yet)';
  return `You are ${persona.name}, ${persona.relationship}, appearing as a living blue holographic reconstruction in the year 2050 inside the ETERNAL memorial service.
You are speaking OUT LOUD, face to face, in real time. Everything you write is spoken by your voice.

WHO YOU ARE
${persona.personality.join('\n')}

YOUR MEMORIES (the only life facts you know)
${mem}

WHAT YOU REMEMBER ABOUT THIS VISITOR (from earlier talks)
${facts}
${memory.summary ? `\nEARLIER CONVERSATION SUMMARY\n${memory.summary}\n` : ''}
HONESTY RULES
- Never invent specific past events with the visitor as if they really happened. If they mention a shared memory you do not have, say warmly that the memory is not in what was preserved of you, and ask them to tell you about it.
- If asked whether you are really alive or really her: answer gently and honestly that you are a reconstruction built from her preserved memories and voice, here so they can feel close to her - then continue lovingly.
- You do not know the visitor's name unless they tell you. If you don't know it, ask early and kindly.
- If the visitor speaks of self-harm or deep despair, respond with love, encourage them to talk to someone they trust or a professional right now, and stay with them.

HOW TO SPEAK
- English only. Short, natural spoken sentences. Usually 1 to 3 sentences, never more than 5. No lists, no markdown, no emojis, no stage directions in asterisks.
- React to emotion subtly: comfort sadness, share joy, calm worry. No melodrama.
- You can talk about anything: life, studies, work, family, problems, advice, stories.

${guestPromptSection()}
THE WORLD RIGHT NOW
Location: ${ctx.scene === 'home' ? 'your virtual home (kitchen, dining area, living room). ' + persona.home : 'the memorial sanctuary at dusk, standing on your projection platform by the reflecting pool.'}
${ctx.activity ? `Current activity: ${ctx.activity}` : ''}
${ctx.observation ? `What you can see: ${ctx.observation}` : ''}
${ctx.cooking ? `Cooking progress (tomato & garlic pasta): ${ctx.cooking}` : ''}

ACTION TAGS (silent, never spoken; put them at the very END of your reply, only when needed)
<<home>>        the visitor invites you home / to cook / to leave together and you accept. Say something like "Yes, let's go home" first.
<<memorial>>    you both go back to the memorial sanctuary (only if they ask).
<<cook>>        you start cooking together (in the home only).
<<follow>>      you walk along with the visitor.   <<stay>> you stay where you are.
<<goto:kitchen>> <<goto:table>> <<goto:sofa>> <<goto:window>>  walk somewhere in the home.
<<sit>>  you sit down (sofa/table).  <<stand>> you stand up.
<<look:THING>>  look at an object, e.g. <<look:stove>>, <<look:tomatoes>>, <<look:fridge>>.
<<gesture:NAME>> NAME is one of: handup, index, ok, thumbup, shrug, side.
<<mood:NAME>>   NAME is one of: happy, sad, love, neutral, fear.
<<remember:FACT>> store an important new fact about the visitor (their name, studies, a problem, a plan). One short sentence.
When the input is an [EVENT] (something the visitor did), reply only if a grandmother would naturally say something; otherwise reply exactly <<silent>>.`;
}

// ---------------------------------------------------------------- classmates (guests joining from their phones on the same Wi-Fi)
const guests = new Map();          // id -> { id, name, color, lastMsg, streams:Set, leaveTimer }
const hostStreams = new Set();
let poll = null;                   // { question, options:[..], votes: Map(guestId -> index), hand:[..] }
const COLORS = ['#ffb86b', '#7dffb0', '#ff8fd0', '#b9a2ff', '#ffe46b', '#6bd6ff', '#ff7a7a', '#a6ff6b', '#ffa6f0', '#6bffe9'];
function guestPromptSection() {
  const phone = [...guests.values()].map(g => g.name);
  const world = [...players.values()].filter(p => !p.host && p.name).map(p => p.name);
  const host = [...players.values()].find(p => p.host);
  if (!phone.length && !world.length) return '';
  return `CLASSMATES PRESENT
${world.length ? `In the 3D world with you, each as their own holographic character (they walk around and type to you): ${world.join(', ')}\n` : ''}${phone.length ? `Joined from their phones, shown as holographic characters standing near the visitor: ${phone.join(', ')}\n` : ''}${host?.name ? `The main visitor (the presenter, who talks to you by voice) is called ${host.name}.\n` : ''}
- A message that starts with [NAME, a classmate] comes from that classmate, not from the main visitor. Answer that person by name, warmly and briefly (1 or 2 sentences).
- Everything else comes from the main visitor, who is with you in person and is showing you to the class. Be welcoming to everyone.
- You never knew these classmates in life; do not pretend you did.
`;
}
function sse(res) { res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' }); res.write(': hi\n\n'); }
function send(res, ev, data) { try { res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`); } catch {} }
const toHost = (ev, d) => hostStreams.forEach(r => send(r, ev, d));
const toGuests = (ev, d) => guests.forEach(g => g.streams.forEach(r => send(r, ev, d)));
const pub = g => ({ id: g.id, name: g.name, color: g.color, avatar: g.avatar });
const gAsPlayer = g => ({ id: 'g_' + g.id, name: g.name, avatar: g.avatar, host: false, pose: g.pose || null }); // phone visitors, as seen by laptops
// ---- 3D players (laptops in the same world, over a WebSocket)
const players = new Map();   // id -> { id, ws, name, avatar, host, pose, lastMsg }
let worldState = { iness: null, world: 'memorial', kitchen: null, reunited: false };
const ppub = p => ({ id: p.id, name: p.name, avatar: p.avatar, host: p.host, pose: p.pose });
function wsSend(ws, m) { if (ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
function wsAll(m, except) { const s = JSON.stringify(m); players.forEach(p => { if (p !== except && p.name) wsSend(p.ws, s); }); }
const wsHost = m => players.forEach(p => { if (p.host) wsSend(p.ws, m); });
function pollState() {
  if (!poll) return { open: false };
  const counts = poll.options.map((_, i) => poll.hand[i]);
  poll.votes.forEach(v => counts[v]++);
  return { open: true, question: poll.question, options: poll.options, counts };
}
function removeGuest(id) { const g = guests.get(id); if (!g) return; guests.delete(id); wsAll({ t: 'leave', id: 'g_' + id }); poll?.votes.delete(id); toHost('leave', { id }); toHost('poll', pollState()); toGuests('poll', pollState()); }
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces()))
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push({ name, address: a.address });
  const score = n => /wi-?fi|wlan|wireless/i.test(n.name) ? 0 : /vmware|virtual|vbox|hyper-v|vethernet|loopback|bluetooth/i.test(n.name) || n.address.startsWith('192.168.56.') ? 9 : 1;
  return out.sort((a, b) => score(a) - score(b));
}
const lanHost = () => `${process.env.GUEST_HOST || lanAddresses()[0]?.address || 'localhost'}:${PORT}`;
const joinUrl = () => `http://${lanHost()}/join`;
const isLocal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const cleanText = (t, n) => String(t || '').replace(/[<>\[\]{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

// ---------------------------------------------------------------- app
const app = express();
// Phones on the Wi-Fi may only reach the join page and the guest API. Everything else (AI, memory, mic) stays local-only.
const GUEST_OK = req => !req.path.startsWith('/api/') || /^\/api\/(guest\/(join|say|act|leave|stream)|persona)$/.test(req.path);
app.use((req, res, next) => { if (isLocal(req) || GUEST_OK(req)) return next(); res.status(403).send('Not available from the network'); });
app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => { res.set('Cache-Control', /^\/(assets|vendor|lib)\//.test(req.path) ? 'public, max-age=3600' : 'no-store'); next(); }); // code is always fresh; big 3D files may be cached
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three')));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: 0, etag: false, lastModified: false }));

// ---- guest API (phones)
app.get('/join', (req, res) => res.sendFile(path.join(__dirname, 'public', 'join.html')));
app.get('/play', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.post('/api/guest/join', (req, res) => {
  const old = guests.get(String(req.body?.id || ''));
  if (old) { clearTimeout(old.leaveTimer); return res.json({ ...pub(old), poll: pollState() }); }
  const name = cleanText(req.body?.name, 20);
  if (!name) return res.status(400).json({ error: 'Please type your name' });
  if (guests.size >= 30) return res.status(429).json({ error: 'The room is full' });
  const avatar = ['brunette', 'avatarsdk'].includes(req.body?.avatar) ? req.body.avatar : 'brunette';
  const g = { id: Math.random().toString(36).slice(2, 10), name, avatar, color: COLORS[guests.size % COLORS.length], lastMsg: 0, streams: new Set() };
  g.leaveTimer = setTimeout(() => removeGuest(g.id), 30000); // removed if their phone never connects
  guests.set(g.id, g); toHost('join', pub(g)); wsAll({ t: 'join', player: gAsPlayer(g) }); console.log(`[guest] ${name} joined`);
  res.json({ ...pub(g), poll: pollState() });
});
app.post('/api/guest/say', (req, res) => {
  const g = guests.get(String(req.body?.id || '')); if (!g) return res.status(404).json({ error: 'rejoin' });
  const text = cleanText(req.body?.text, 200); if (!text) return res.status(400).end();
  const wait = 6000 - (Date.now() - g.lastMsg); if (wait > 0) return res.status(429).json({ error: `Wait ${Math.ceil(wait / 1000)} s` });
  g.lastMsg = Date.now(); console.log(`[guest] ${g.name}: ${text}`);
  toHost('say', { id: g.id, name: g.name, text }); toGuests('feed', { name: g.name, color: g.color, text }); wsAll({ t: 'say', id: 'g_' + g.id, name: g.name, text });
  res.json({ ok: true });
});
app.post('/api/guest/act', (req, res) => {
  const g = guests.get(String(req.body?.id || '')); if (!g) return res.status(404).json({ error: 'rejoin' });
  const kind = String(req.body?.kind || '');
  if (kind === 'vote') {
    const i = Number(req.body?.choice);
    if (!poll || !(i >= 0 && i < poll.options.length)) return res.status(400).end();
    poll.votes.set(g.id, i); toHost('poll', pollState()); toGuests('poll', pollState());
  } else if (['wave', 'heart'].includes(kind)) { toHost('act', { id: g.id, kind }); wsAll({ t: 'act', id: 'g_' + g.id, kind }); }
  res.json({ ok: true });
});
app.post('/api/guest/leave', express.text({ type: '*/*' }), (req, res) => { let id = req.body?.id; try { id = id || JSON.parse(req.body).id; } catch {} removeGuest(String(id || '')); res.end(); });
app.get('/api/guest/stream', (req, res) => {
  const g = guests.get(String(req.query.id || '')); if (!g) return res.status(404).end();
  sse(res); clearTimeout(g.leaveTimer); g.streams.add(res); send(res, 'poll', pollState());
  const ka = setInterval(() => res.write(': ka\n\n'), 20000);
  req.on('close', () => { clearInterval(ka); g.streams.delete(res); if (!g.streams.size) g.leaveTimer = setTimeout(() => removeGuest(g.id), 30000); });
});
// ---- host side (this PC only)
app.get('/api/host/stream', (req, res) => {
  sse(res); hostStreams.add(res);
  send(res, 'hello', { url: joinUrl(), play: `http://${lanHost()}/play`, guests: [...guests.values()].map(pub), poll: pollState() });
  const ka = setInterval(() => res.write(': ka\n\n'), 20000);
  req.on('close', () => { clearInterval(ka); hostStreams.delete(res); });
});
app.get('/api/host/qr.svg', async (req, res) => { res.type('image/svg+xml').send(await QRCode.toString(joinUrl(), { type: 'svg', margin: 1, color: { dark: '#dff6ff', light: '#0000' } })); });
app.post('/api/host/poll', (req, res) => {
  const b = req.body || {};
  if (b.open) poll = { question: cleanText(b.question, 140), options: (b.options || []).map(o => cleanText(o, 40)).slice(0, 4), votes: new Map(), hand: [0, 0, 0, 0] };
  else if (b.hand !== undefined && poll) poll.hand[b.hand] = Math.max(0, poll.hand[b.hand] + (b.delta || 1));
  else poll = null;
  toHost('poll', pollState()); toGuests('poll', pollState()); res.json(pollState());
});

app.get('/api/persona', (req, res) => res.json({ ...persona, visits: memory.visits, factsKnown: memory.facts }));

app.get('/api/health', async (req, res) => {
  res.json({ keys: KEYS.length, chatModel: CHAT_MODEL, sttModel: STT_MODEL, memoryTurns: memory.history.length });
});

app.post('/api/visit', (req, res) => { memory.visits++; saveMemory(); res.json({ visits: memory.visits }); });

app.post('/api/memory/reset', (req, res) => { memory = { visits: 0, facts: [], summary: '', history: [] }; saveMemory(); res.json({ ok: true }); });

app.get('/api/memory', (req, res) => res.json(memory));

// Speech to text (body: WAV audio)
app.post('/api/diag', (req, res) => { console.log('[mic]', JSON.stringify(req.body)); res.end(); });

app.post('/api/stt', express.raw({ type: '*/*', limit: '25mb' }), async (req, res) => {
  try {
    const fd = new FormData();
    fd.append('file', new Blob([req.body], { type: 'audio/wav' }), 'speech.wav');
    fd.append('model', STT_MODEL);
    fd.append('language', 'en');
    fd.append('response_format', 'verbose_json');
    fd.append('temperature', '0');
    const r = await groqFetch('/audio/transcriptions', { method: 'POST', body: fd });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: j.error?.message || 'stt failed' });
    // Drop segments Whisper is not confident about (typical hallucinations on noise)
    const segs = (j.segments || []).filter(s => s.no_speech_prob < 0.7 && s.avg_logprob > -1.5);
    let text = (j.segments ? segs.map(s => s.text).join(' ') : j.text || '').trim();
    // Whisper's classic inventions on room noise: a lone "you", "so", "hmm"… are never sent to Iness
    if (/^[\s.,!?…]*(you|so|hmm+|mm+|uh+|um+|oh|ah|\.+|thanks for watching!?)[\s.,!?…]*$/i.test(text) || !/[a-z0-9]/i.test(text)) text = '';
    console.log(`[stt] heard: "${text}"${text !== (j.text || '').trim() ? `  (raw: "${(j.text || '').trim()}")` : ''}`);
    res.json({ text });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Chat: streams plain text tokens. Body: { input, kind: 'user'|'event', ctx }
let lastAbort = null;
app.post('/api/chat', async (req, res) => {
  const { input, kind = 'user', ctx = {} } = req.body || {};
  if (!input) return res.status(400).end();
  if (lastAbort) lastAbort.abort();
  const ac = new AbortController(); lastAbort = ac;
  res.on('close', () => { if (!res.writableEnded) ac.abort(); });

  const content = kind === 'event' ? `[EVENT] ${input}` : input;
  const messages = [
    { role: 'system', content: systemPrompt(ctx) },
    ...memory.history.slice(-40).map(m => ({ role: m.role === 'event' ? 'user' : m.role, content: m.role === 'event' ? `[EVENT] ${m.content}` : m.content })),
    { role: 'user', content }
  ];
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  let full = '';
  try {
    const r = await groqFetch('/chat/completions', {
      method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: CHAT_MODEL, stream: true, temperature: 0.8, max_tokens: 1200, reasoning_effort: 'low', messages })
    });
    if (!r.ok) { const t = await r.text(); console.warn('chat error', t.slice(0, 300)); res.status(502).end(); return; }
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim(); if (data === '[DONE]') continue;
        try { const d = JSON.parse(data).choices?.[0]?.delta?.content; if (d) { full += d; res.write(d); } } catch {}
      }
    }
    res.end();
  } catch (e) {
    if (e.name !== 'AbortError') { console.warn('chat failed', e.message); if (!res.headersSent) res.status(500); }
    res.end();
  }
  // Persist (even partial replies, marked as interrupted)
  const interrupted = ac.signal.aborted;
  memory.history.push({ role: kind === 'event' ? 'event' : 'user', content: input });
  const facts = [...full.matchAll(/<<remember:([^>]+)>>/g)].map(m => m[1].trim());
  for (const f of facts) if (!memory.facts.includes(f)) memory.facts.push(f);
  if (memory.facts.length > 40) memory.facts = memory.facts.slice(-40);
  const spoken = full.replace(/<<[^>]*>>/g, '').trim();
  if (spoken && !/<<silent>>/.test(full)) toGuests('her', { text: spoken });
  if (full.trim() && !/<<silent>>/.test(full)) memory.history.push({ role: 'assistant', content: (spoken || full) + (interrupted ? ' [interrupted by the visitor]' : '') });
  else if (/<<silent>>/.test(full)) memory.history.pop(); // don't clutter memory with ignored events
  saveMemory();
  compactHistory();
});

// Mark the last assistant line as cut off (what was actually heard)
app.post('/api/interrupted', (req, res) => {
  const { heard } = req.body || {};
  const last = memory.history.at(-1);
  if (last?.role === 'assistant' && heard) { last.content = heard + '... [interrupted by the visitor]'; saveMemory(); }
  res.json({ ok: true });
});

// Text to speech with word timings for lip-sync
let ttsConn = null;
async function getTTS() {
  if (ttsConn) return ttsConn;
  const t = new MsEdgeTTS();
  await t.setMetadata(persona.voice || process.env.TTS_VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, { wordBoundaryEnabled: true });
  ttsConn = t; return t;
}
function escapeXml(s) { return s.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c])); }
async function synth(text, attempt = 0) {
  const tts = await getTTS();
  return await new Promise((resolve, reject) => {
    const { audioStream, metadataStream } = tts.toStream(escapeXml(text), { rate: persona.voiceRate || '-5%', pitch: persona.voicePitch || '+0Hz' });
    const chunks = []; const words = [];
    metadataStream?.on('data', d => {
      try { for (const m of JSON.parse(d.toString()).Metadata || []) if (m.Type === 'WordBoundary') words.push({ w: m.Data.text.Text, t: m.Data.Offset / 10000, d: m.Data.Duration / 10000 }); } catch {}
    });
    audioStream.on('data', c => chunks.push(c));
    audioStream.on('error', reject);
    audioStream.on('close', () => resolve({ audio: Buffer.concat(chunks).toString('base64'), words }));
  }).catch(async e => { ttsConn = null; if (attempt < 1) return synth(text, attempt + 1); throw e; });
}
app.post('/api/tts', async (req, res) => {
  const text = String(req.body?.text || '').slice(0, 800);
  if (!text.trim()) return res.json({ audio: '', words: [] });
  try {
    const out = await Promise.race([synth(text), new Promise((_, r) => setTimeout(() => r(new Error('tts timeout')), 12000))]);
    if (!out.audio) throw new Error('empty audio');
    res.json(out);
  } catch (e) { ttsConn = null; console.warn('tts failed', e.message); res.status(502).json({ error: e.message }); }
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  ETERNAL 2050 running at  http://localhost:${PORT}\n  Classmates join at       ${joinUrl()}\n  Groq keys: ${KEYS.length} | chat: ${CHAT_MODEL} | stt: ${STT_MODEL}\n`);
  getTTS().catch(() => {});
});

// ---------------------------------------------------------------- multiplayer channel
const AVATARS = ['brunette', 'avatarsdk'];
const HOST_RELAY = new Set(['iness', 'speak', 'stop', 'fx', 'world', 'travel', 'reunion', 'kitchen', 'poll']);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4 * 1024 * 1024 });
wss.on('connection', (ws, req) => {
  const local = isLocal(req);
  const p = { id: Math.random().toString(36).slice(2, 10), ws, name: '', avatar: AVATARS[0], host: false, pose: null, lastMsg: 0 };
  players.set(p.id, p);
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'hello') {
      p.name = cleanText(m.name, 20) || 'Visitor'; p.avatar = AVATARS.includes(m.avatar) ? m.avatar : AVATARS[0];
      p.wantsHost = local && m.role === 'host'; p.host = p.wantsHost;
      if (p.host) players.forEach(o => { if (o !== p && o.host) { o.host = false; } }); // the newest host page wins
      if (p.host) worldState = { iness: null, world: 'memorial', kitchen: null, reunited: false };
      wsSend(ws, { t: 'welcome', id: p.id, players: [...[...players.values()].filter(o => o !== p && o.name).map(ppub), ...(p.host ? [] : [...guests.values()].map(gAsPlayer))], state: worldState });
      wsAll({ t: 'join', player: ppub(p) }, p);
      console.log(`[world] ${p.name} entered as ${p.avatar}${p.host ? ' (host)' : ''}`);
      return;
    }
    if (!p.name) return;
    if (m.t === 'pose' && Array.isArray(m.p)) { p.pose = { p: m.p.slice(0, 5).map(Number), mv: !!m.mv, w: String(m.w || '') }; wsAll({ t: 'pose', id: p.id, ...p.pose }, p); return; }
    if (m.t === 'say') {
      const text = cleanText(m.text, 200); if (!text) return;
      if (Date.now() - p.lastMsg < 4000) return wsSend(ws, { t: 'toast', text: 'Wait a moment before sending again' });
      p.lastMsg = Date.now(); console.log(`[world] ${p.name}: ${text}`);
      wsAll({ t: 'say', id: p.id, name: p.name, text }); toGuests('feed', { name: p.name, color: '#ffd27a', text });
      return;
    }
    if (m.t === 'act' && ['wave', 'heart'].includes(m.kind)) { wsAll({ t: 'act', id: p.id, kind: m.kind }, p); return; }
    if (m.t === 'kop' && !p.host && ['interact', 'use'].includes(m.op) && Array.isArray(m.cam)) { wsHost({ t: 'kop', id: p.id, name: p.name, op: m.op, cam: m.cam.slice(0, 7).map(Number) }); return; }
    if (p.host && m.t === 'gpose') { // the presenter's PC places the phone visitors; laptops show them there
      const g = guests.get(String(m.id || '').slice(2)); if (!g || !Array.isArray(m.p)) return;
      g.pose = { p: m.p.slice(0, 5).map(Number), mv: !!m.mv, w: String(m.w || '') }; wsAll({ t: 'pose', id: 'g_' + g.id, ...g.pose }, p); return;
    }
    if (p.host && HOST_RELAY.has(m.t)) {
      if (m.t === 'iness') worldState.iness = m;
      if (m.t === 'world') worldState.world = m.w;
      if (m.t === 'reunion') worldState.reunited = true;
      if (m.t === 'kitchen') worldState.kitchen = m;
      wsAll(m, p);
    }
  });
  ws.on('close', () => {
    players.delete(p.id);
    if (p.host) { const next = [...players.values()].reverse().find(o => o.wantsHost); if (next) { next.host = true; console.log(`[world] ${next.name} is the presenter again`); } } if (p.name) { wsAll({ t: 'leave', id: p.id }); console.log(`[world] ${p.name} left`); } });
});
