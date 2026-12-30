const version = __HOOKLINE_VERSION__;
let sent = 0;

function report(error) {
  if (++sent > 10) return;
  const message = String(error?.message || error || 'Error').slice(0, 1000);
  const stack = String(error?.stack || '').slice(0, 2800);
  try {
    void fetch('/api/client-error', {
      method: 'POST', credentials: 'omit', headers: {'content-type': 'application/json'},
      body: JSON.stringify({message, stack, version}), keepalive: true
    }).catch(() => {});
  } catch {}
}

window.addEventListener('error', event => report(event.error || event.message));
window.addEventListener('unhandledrejection', event => report(event.reason));
