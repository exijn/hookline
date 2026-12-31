// Recorded effects and one-at-a-time music. Missing assets leave the game silent.
const BASE = '/audio/';
const files = {
  release: ['effects/slide-01.opus'],
  roll: ['effects/rolling-01.opus'],
  strong: ['effects/strike-close-01.opus', 'effects/strike-close-02.opus', 'effects/strike-short-01.opus', 'effects/strike-alt-01.opus'],
  several: ['effects/pins-several-01.opus', 'effects/pins-several-02.opus', 'effects/pins-several-03.opus', 'effects/pins-several-04.opus'],
  single: ['effects/pin-single-01.opus', 'effects/pin-single-02.opus', 'effects/pin-single-03.opus'],
  step: ['effects/step-01.opus', 'effects/step-02.opus', 'effects/step-03.opus', 'effects/step-04.opus', 'effects/step-05.opus'],
  applause: ['effects/applause-01.opus'], cheer: ['effects/cheer-01.opus', 'effects/cheer-02.opus'],
  machine: ['effects/pin-machine-01.opus', 'effects/pin-machine-02.opus'],
  uiClick: ['effects/ui-click-01.mp3'], uiWhoosh: ['effects/ui-whoosh-01.mp3'], uiHit: ['effects/ui-hit-01.mp3']
};
const tracks = {title: 'music/01-title.opus', matchA: 'music/02-match-a.opus', matchB: 'music/03-match-b.opus', final: 'music/04-final.opus', result: 'music/05-result.opus'};
const saved = (key, fallback) => { try { const raw = localStorage.getItem(key); if (raw === null) return fallback; const n = Number(raw); return Number.isInteger(n) && n >= 0 && n <= 10 ? n : fallback; } catch { return fallback; } };
let effectsLevel = saved('hookline-effects-volume', 8), musicLevel = saved('hookline-music-volume', 6);
let context, output, rolling, rollingGain, unlocked = false, alternate = false, ducked = false;
let song, track = null, desired = 'title', transition = 0, timer, lastPin = 0, pinCount = 0;
const buffers = new Map();
const songs = new Map();
function music(name) {
  if (!songs.has(name)) { const audio = new Audio(BASE + tracks[name]); audio.loop = true; audio.preload = 'auto'; songs.set(name, audio); }
  return songs.get(name);
}
const pick = list => list[Math.floor(Math.random() * list.length)];
const musicGain = () => musicLevel / 10 * (ducked ? .3 : 1) * (['matchA', 'matchB', 'final'].includes(track) ? .7 : 1);

async function buffer(file) {
  if (!context) return null;
  if (!buffers.has(file)) buffers.set(file, fetch(BASE + file).then(r => r.ok ? r.arrayBuffer() : null).then(b => b ? context.decodeAudioData(b) : null).catch(() => null));
  return buffers.get(file);
}
function playBuffer(b, volume = 1, pan = 0, loop = false) {
  if (!b || !context || !effectsLevel) return null;
  const source = context.createBufferSource(), gain = context.createGain(), stereo = context.createStereoPanner();
  source.buffer = b; source.loop = loop; gain.gain.value = volume * effectsLevel / 10;
  stereo.pan.value = Math.max(-1, Math.min(1, pan));
  source.connect(gain).connect(stereo).connect(output); source.start();
  return {source, gain};
}
export function unlock() {
  if (!unlocked) {
    unlocked = true;
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
      output = context.createGain(); output.gain.value = .7;
      const limiter = context.createDynamicsCompressor(); output.connect(limiter).connect(context.destination);
      for (const list of Object.values(files)) for (const file of list) void buffer(file);
    } catch { context = null; }
  }
  context?.resume().catch(() => {});
  changeTrack();
}
export function effect(kind, volume = 1, pan = 0) {
  if (!unlocked || !effectsLevel || !files[kind]) return;
  void buffer(pick(files[kind])).then(b => playBuffer(b, volume, pan));
}
// UI.28: this slide clip used to play all the way out at .55 - now barely audible and cut with a
// quick fade instead of its own full (longer) length.
export function release() {
  pinCount = 0; duck(true);
  if (!unlocked || !effectsLevel || !files.release) return;
  void buffer(pick(files.release)).then(b => {
    const h = playBuffer(b, .1, 0); if (!h) return;
    const t = context.currentTime;
    h.gain.gain.setValueAtTime(h.gain.gain.value, t);
    h.gain.gain.linearRampToValueAtTime(0, t + .25);
    try { h.source.stop(t + .25); } catch {}
  });
}
export function hit(force, pan = 0, first = false, speed = 7) {
  if (!first && (performance.now() - lastPin < 55 || pinCount++ >= 12)) return;
  lastPin = performance.now();
  const kind = first ? (force > 5 && speed > 6 ? 'strong' : 'several') : force > 4 ? 'several' : 'single';
  effect(kind, (first ? 1.5 : 1) * Math.max(.25, Math.min(1, force / 8)), pan * 1.4);
}
export async function roll(speed = 0, gutter = false, pan = 0) {
  if (!unlocked || !context || !effectsLevel) return;
  if (speed <= 0) { if (rolling) { try { rolling.source.stop(); } catch {} rolling = null; } return; }
  if (!rolling) { const b = await buffer(files.roll[0]); if (!b || rolling) return; rolling = playBuffer(b, 0, pan, true); if (!rolling) return; }
  rolling.gain.gain.setTargetAtTime(Math.min(1.7, (.7 + speed * .12) * (gutter ? .7 : 1)) * effectsLevel / 10, context.currentTime, .08);
}
export function duck(value) { ducked = value; if (song && !timer) song.volume = musicGain(); }
export function settled(gutter = false) { void roll(0); if (gutter) effect('single', .18); effect('machine', .5); duck(false); }
export function celebrate(strike) { effect(strike ? 'cheer' : 'applause', strike ? .7 : .5); }
// UI.24 (motion): next-bowler/다음 clicks and wipes, floor-word reveals, scoreboard changes.
export function uiClick() { effect('uiClick', .4); }
export function uiWhoosh() { effect('uiWhoosh', .45); }
export function uiHit() { effect('uiHit', .28); }
export function match() { alternate = !alternate; desired = alternate ? 'matchA' : 'matchB'; changeTrack(); }
export function finalFrame() { desired = 'final'; changeTrack(); }
export function screen(name) {
  if (name === 'pause' || name === 'settings' && track !== 'title') { ++transition; clearInterval(timer); timer = null; song?.pause(); return; }
  if (name === 'end') desired = 'result';
  else if (name === 'title') desired = 'title';
  if (name !== 'pause') changeTrack();
}
export function resumeMusic() { changeTrack(); }
function changeTrack() {
  if (!unlocked || !musicLevel || document.hidden) return;
  const next = desired, serial = ++transition;
  clearInterval(timer); timer = null;
  if (track === next && song) { song.volume = musicGain(); void song.play().catch(() => {}); return; }
  const previous = song;
  const begin = () => {
    if (serial !== transition || !musicLevel || document.hidden) return;
    previous?.pause();
    song = music(next); song.volume = 0; track = next;
    const current = song;
    current.onerror = () => { if (song === current && current.error) { current.pause(); song = null; track = null; songs.delete(next); } };
    void current.play().then(() => { if (serial === transition) fade(current, 0, musicGain(), 400, serial); else current.pause(); }).catch(() => {});
  };
  if (previous && !previous.paused) fade(previous, previous.volume, 0, 400, serial, begin); else begin();
}
function fade(audio, from, to, duration, serial, done) {
  const start = performance.now();
  timer = setInterval(() => {
    if (serial !== transition) { clearInterval(timer); timer = null; return; }
    const t = Math.min(1, (performance.now() - start) / duration);
    audio.volume = Math.max(0, Math.min(1, from + (to - from) * t));
    if (t === 1) { clearInterval(timer); timer = null; done?.(); }
  }, 25);
}
export function getVolumes() { return {effects: effectsLevel, music: musicLevel}; }
export function status() { return {track, desired, unlocked, playing: !!song && !song.paused, rolling: !!rolling}; }
export function setVolume(kind, value) {
  const n = Math.max(0, Math.min(10, Number(value) || 0));
  try { localStorage.setItem(`hookline-${kind}-volume`, String(n)); } catch {}
  if (kind === 'effects') { effectsLevel = n; if (!n) void roll(0); }
  if (kind === 'music') {
    musicLevel = n;
    if (!n) { ++transition; clearInterval(timer); timer = null; song?.pause(); song = null; track = null; }
    else changeTrack();
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { song?.pause(); context?.suspend().catch(() => {}); } else if (unlocked) { context?.resume().catch(() => {}); changeTrack(); } });
// Browsers refuse sound before the first click or key, unless the player visits often or allowed it.
// So: try at once, and if refused start on the very first input. Esc does not count as an input for
// browsers, so keep listening until something is really playing.
const gestures = ['pointerdown', 'pointerup', 'keydown'];
const kick = () => {
  unlock();
  setTimeout(() => { if (context?.state === 'running' && (!musicLevel || song && !song.paused)) for (const g of gestures) removeEventListener(g, kick, true); }, 600);
};
for (const g of gestures) addEventListener(g, kick, true);
export async function autoplay() {
  if (unlocked || !musicLevel) return;
  const first = music('title'); first.volume = musicGain();
  try { await first.play(); } catch { return; }
  if (unlocked) { first.pause(); return; }
  song = first; track = 'title'; unlock();
}
