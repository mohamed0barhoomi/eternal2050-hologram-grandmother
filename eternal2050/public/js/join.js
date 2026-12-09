// ETERNAL 2050 — phone page for classmates
const $ = id => document.getElementById(id);
let me = null, es = null, myVote = -1, avatar = localStorage.e2050avatar || 'brunette';
function pick(a) { avatar = a; document.querySelectorAll('.char').forEach(b => b.classList.toggle('on', b.dataset.avatar === a)); }
document.querySelectorAll('.char').forEach(b => b.onclick = () => pick(b.dataset.avatar)); pick(avatar);
const api = (path, body) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function add(name, text, cls = '', color) {
  const d = document.createElement('div'); d.className = 'm ' + cls;
  const b = document.createElement('b'); b.textContent = name + ': '; if (color) b.style.color = color;
  d.append(b, document.createTextNode(text)); $('feed').append(d); $('feed').scrollTop = 1e9;
}
async function join(name, id) {
  const r = await api('/api/guest/join', { name, id, avatar }); localStorage.e2050avatar = avatar;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (id) { localStorage.removeItem('e2050guest'); return false; } $('err').textContent = j.error || 'Could not join'; return false; }
  me = j; localStorage.setItem('e2050guest', JSON.stringify({ id: j.id, name: j.name, avatar: j.avatar }));
  $('login').classList.add('hidden'); $('room').classList.remove('hidden');
  $('myname').textContent = j.name; $('mychar').textContent = j.avatar === 'avatarsdk' ? 'Atlas' : 'Aurora';
  $('myimg').src = `/assets/char-${j.avatar === 'avatarsdk' ? 'avatarsdk' : 'brunette'}.png`;
  showPoll(j.poll); connect(); return true;
}
function connect() {
  es?.close(); es = new EventSource('/api/guest/stream?id=' + me.id);
  es.addEventListener('her', e => add('Iness', JSON.parse(e.data).text, 'her'));
  es.addEventListener('feed', e => { const d = JSON.parse(e.data); add(d.name, d.text, '', d.color); });
  es.addEventListener('poll', e => showPoll(JSON.parse(e.data)));
  es.onerror = async () => { es.close(); setTimeout(async () => { if (!(await join(me.name, me.id))) await join(me.name); }, 3000); };
}
function showPoll(p) {
  $('poll').classList.toggle('hidden', !p?.open); if (!p?.open) { myVote = -1; return; }
  $('pq').textContent = p.question; const po = $('po'); po.innerHTML = '';
  p.options.forEach((o, i) => { const b = document.createElement('button'); b.textContent = `${o}  (${p.counts[i]})`; b.className = i === myVote ? 'on' : ''; b.onclick = () => { myVote = i; api('/api/guest/act', { id: me.id, kind: 'vote', choice: i }); }; po.append(b); });
}
$('go').onclick = () => { const n = $('name').value.trim(); if (n) join(n); else $('err').textContent = 'Please type your first name'; };
$('name').onkeydown = e => { if (e.key === 'Enter') $('go').click(); };
$('f').onsubmit = async e => {
  e.preventDefault(); const t = $('msg').value.trim(); if (!t) return;
  const r = await api('/api/guest/say', { id: me.id, text: t });
  if (r.ok) { $('msg').value = ''; $('note').textContent = 'Iness will answer you on the big screen'; setTimeout(() => $('note').textContent = '', 4000); }
  else $('note').textContent = (await r.json().catch(() => ({}))).error || 'Not sent';
};
document.querySelectorAll('.acts button').forEach(b => b.onclick = () => { api('/api/guest/act', { id: me.id, kind: b.dataset.k }); b.disabled = true; setTimeout(() => b.disabled = false, 2500); });
// change character: leave, then choose again
$('change').onclick = () => {
  if (me) api('/api/guest/leave', { id: me.id }); es?.close(); me = null; localStorage.removeItem('e2050guest');
  $('room').classList.add('hidden'); $('login').classList.remove('hidden');
};
// coming back to the page: same person, same character (only if a character was already chosen)
const saved = JSON.parse(localStorage.getItem('e2050guest') || 'null');
if (saved?.name) $('name').value = saved.name;
if (saved?.avatar) { pick(saved.avatar); join(saved.name, saved.id).then(ok => { if (!ok) join(saved.name); }); }
