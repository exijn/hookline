// Same-URL browser history for menu steps. Entries are added only in a real input handler.
const KEY = 'hooklineNav';
let hooks, gesture = false, restoring = false, bounce = false, rootPending = null;
const entry = () => history.state?.[KEY];
const state = value => ({...history.state, [KEY]: value});
const mark = () => { gesture = true; setTimeout(() => { gesture = false; }, 0); };
for (const name of ['click', 'pointerup', 'keydown']) addEventListener(name, mark, true);
// Handle Alt+Left before the game's arrow-key handler consumes it.
addEventListener('keydown', event => {
  if (!event.altKey || event.code !== 'ArrowLeft' || event.repeat) return;
  event.preventDefault(); event.stopImmediatePropagation(); back();
}, true);

export function init(callbacks) {
  hooks = callbacks;
  if (!entry()) history.replaceState(state({index: 0, screen: location.pathname.startsWith('/r/') ? 'online' : 'title', data: hooks.snapshot()}), '', location.href);
  addEventListener('popstate', event => {
    if (bounce) { bounce = false; return; }
    const destination = event.state?.[KEY];
    if (rootPending) {
      const data = rootPending; rootPending = null;
      restoring = true; hooks.restore({screen: 'title', data}); restoring = false;
      history.replaceState(state({index: 0, screen: 'title', data}), '', '/' + location.search + location.hash);
      return;
    }
    if (hooks.matchContext() && destination?.screen !== 'match') {
      bounce = true; history.forward(); hooks.matchBack();
      return;
    }
    if (!destination) return;
    restoring = true; hooks.restore(destination); restoring = false;
  });
}

export function save() {
  const old = entry();
  if (!hooks || restoring || !old || old.screen !== hooks.currentScreen()) return;
  history.replaceState(state({...old, data: hooks.snapshot()}), '', location.href);
}
export function record(screen) {
  if (!hooks || restoring || !gesture || screen === 'pause' || screen === 'end') return;
  const data = hooks.snapshot();
  if (screen === 'settings' && data.k === 1) return;
  const old = entry();
  if (old?.screen === screen && old.data?.k === data.k) return;
  history.pushState(state({index: (old?.index ?? 0) + 1, screen, data}), '', location.href);
}
export function back() {
  const old = entry();
  if (hooks?.matchContext() && !old?.index) { hooks.matchBack(); return true; }
  if (old?.index || hooks?.currentScreen() === 'title') { save(); history.back(); return true; }
  return false;
}
export function toTitle(showTitle) {
  if (restoring) { showTitle(); return; }
  const depth = entry()?.index ?? 0;
  restoring = true; showTitle(); restoring = false;
  const data = hooks.snapshot();
  if (depth) { rootPending = data; history.go(-depth); }
  else history.replaceState(state({index: 0, screen: 'title', data}), '', '/' + location.search + location.hash);
}
export function silent(action) { const was = restoring; restoring = true; try { return action(); } finally { restoring = was; } }
export function restoreOnLoad() {
  const old = entry();
  if (!old || old.screen === 'title') return false;
  restoring = true; hooks.restore(old); restoring = false;
  return true;
}
