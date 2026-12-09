// ETERNAL 2050 — live connection to the shared world (positions, messages, Iness's state)
export class Net {
  constructor() { this.ws = null; this.handlers = {}; this.hello = null; this.id = null; this.open = false; this.retry = 0; }
  on(type, fn) { this.handlers[type] = fn; return this; }
  connect(hello) {
    this.hello = hello;
    return new Promise(resolve => {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); this.ws = ws;
      ws.onopen = () => { this.open = true; this.retry = 0; ws.send(JSON.stringify({ t: 'hello', ...hello })); };
      ws.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === 'welcome') { this.id = m.id; resolve(m); }
        this.handlers[m.t]?.(m);
      };
      ws.onclose = () => {
        this.open = false; this.handlers.disconnect?.();
        // reconnect quietly (Wi-Fi hiccups happen during demos)
        setTimeout(() => this.connect(this.hello).then(m => this.handlers.reconnect?.(m)), Math.min(5000, 800 * ++this.retry));
        resolve(null);
      };
    });
  }
  send(m) { if (this.open && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
}
