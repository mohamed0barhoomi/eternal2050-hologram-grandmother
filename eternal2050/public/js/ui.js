// Minimal, unobtrusive HUD
const $ = id => document.getElementById(id);
export const ui = {
  subsOn: true,
  status(cls, text) { const s = $('status'); s.className = cls; $('statustext').textContent = text; },
  her(text) { $('her').textContent = this.subsOn ? text : ''; },
  herPrefix(t) { const w = t.trim().split(/\s+/); return w.length > 34 ? '…' + w.slice(-34).join(' ') : t.trim(); },
  you(text) { const y = $('you'); y.textContent = this.subsOn && text ? '“' + text + '”' : ''; clearTimeout(this._yt); this._yt = setTimeout(() => y.textContent = '', 7000); },
  prompt(html) { $('prompt').innerHTML = html || ''; $('crosshair').classList.toggle('active', !!html); },
  toast(text, ms = 3500) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), ms); },
  location(text) { $('location').innerHTML = text; },
  hint(text) { $('hint').innerHTML = text || ''; },
  flash(on, ms = 600) { const f = $('flash'); f.style.transition = `opacity ${ms}ms`; f.style.opacity = on ? 1 : 0; },
  loading(p, text) { $('loadfill').style.width = Math.round(p * 100) + '%'; if (text) $('loadtext').textContent = text; },
};
