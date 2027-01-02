// Ball pictures in the menus and on the match plate: the real design photo (private, client/public/balls)
// wrapped on a small sphere, so the list shows the same ball that rolls. Without the file the drawn icon stays.
export const ballFiles = ['tzone', 'ice', 'black-pearl', 'purple-pearl', 'tropical-surge', 'rhino', 'arctic-vibe', 'hammerhead', 'bionic', 'phaze-ii', 'ion-max-pearl', 'black-widow-toxin-hybrid-v2', null, 'black-widow-pink', 'danger-zone-purple-ice', null, 'equinox'];
// Makers as plain words, no logos (sources: BALL-CREDITS.md).
const [B, H, S] = ['브런스윅', '해머', '스톰'];
export const ballMaker = [B, S, H, H, S, B, H, H, S, S, S, H, S, H, B, S, S];
const N = 176, made = {};
const HOLES = [[.13, .955, .27, .105], [-.13, .955, .27, .105], [0, .93, -.36, .13]].map(([x, y, z, r]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, r]; });
function paint(img) {
  const s = document.createElement('canvas'); s.width = img.naturalWidth; s.height = img.naturalHeight;
  const sc = s.getContext('2d', {willReadFrequently: true}); sc.drawImage(img, 0, 0);
  const src = sc.getImageData(0, 0, s.width, s.height), c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d'), out = ctx.createImageData(N, N), tilt = .72, ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / N * 2 - 1, v = 1 - (j + .5) / N * 2, rr = x * x + v * v; if (rr > 1) continue;
    const w = Math.sqrt(1 - rr), y = v * ct + w * st, z = w * ct - v * st;
    const a = (Math.atan2(z, -x) + Math.PI * 2) % (Math.PI * 2), b = Math.acos(Math.max(-1, Math.min(1, y)));
    const k = (Math.min(s.height - 1, b / Math.PI * s.height | 0) * s.width + Math.min(s.width - 1, a / Math.PI / 2 * s.width | 0)) * 4, o = (j * N + i) * 4;
    let sh = .5 + .62 * Math.max(0, x * -.35 + v * .5 + w * .79);
    for (const [hx, hy, hz, hr] of HOLES) if (Math.acos(Math.min(1, x * hx + y * hy + z * hz)) < hr) sh = .06;
    const hl = Math.max(0, 1 - Math.hypot(x + .36, v - .5) / .2) ** 2 * 170;
    for (let n = 0; n < 3; n++) out.data[o + n] = src.data[k + n] * sh + hl;
    out.data[o + 3] = Math.min(255, (1 - Math.sqrt(rr)) * N * 128);
  }
  ctx.putImageData(out, 0, 0); return c.toDataURL();
}
const load = i => made[i] ??= ballFiles[i] ? new Promise(done => { const img = new Image(); img.onload = () => done(paint(img)); img.onerror = () => done(null); img.src = `/balls/${ballFiles[i]}.webp`; }) : Promise.resolve(null);
export const preloadBallPhoto = i => load(i);
let preloadAll;
export const preloadBallPhotos = () => preloadAll ??= (async () => {
  for (let i = 0; i < ballFiles.length; i++) {
    await new Promise(resolve => (window.requestIdleCallback || (cb => setTimeout(cb, 30)))(resolve));
    await load(i);
  }
})();
// Wraps designParts' ball(): same arguments, the photo is laid over the drawn icon once it is there.
export const withPhoto = draw => (parent, i, x, y, size, on) => {
  draw(parent, i, x, y, size, on);
  const el = document.createElement('span'); el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, {position: 'absolute', left: x + size * .065 + 'px', top: y + size * .065 + 'px', width: size * .87 + 'px', height: size * .87 + 'px', borderRadius: '50%', backgroundSize: 'cover', pointerEvents: 'none'});
  parent.append(el); load(i).then(url => { if (url) el.style.backgroundImage = `url(${url})`; });
};
