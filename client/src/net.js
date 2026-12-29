// Thin WebSocket client for online 1:1. The server is authoritative; this module only
// connects, sends, and dispatches incoming messages to listeners.
let ws = null;
const handlers = {};

export function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws`;
}

export function connect(url = wsUrl()) {
  return new Promise((resolve, reject) => {
    ws = new WebSocket(url);
    ws.onopen = () => resolve(ws);
    ws.onerror = e => reject(e);
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (!m || typeof m.t !== 'string') return;
      (handlers[m.t] || []).forEach(f => f(m));
    };
    ws.onclose = ev => (handlers['_close'] || []).forEach(f => f(ev));
  });
}
export function on(type, fn) { (handlers[type] ??= []).push(fn); }
export function send(msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
export function isOpen() { return !!ws && ws.readyState === 1; }
export function close(code, reason) { ws?.close(code, reason); }

// room code <-> token are kept in sessionStorage so a page refresh can resume the same match.
const KEY = 'hookline-room';
export function saveSession(code, token, id) { try { sessionStorage.setItem(KEY, JSON.stringify({code, token, id})); } catch {} }
export function loadSession() { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; } }
export function clearSession() { try { sessionStorage.removeItem(KEY); } catch {} }

export function roomCodeFromPath() {
  const m = location.pathname.match(/\/r\/([A-Za-z0-9]{4})/);
  return m ? m[1].toUpperCase() : null;
}
