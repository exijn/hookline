// Shared UI building blocks for the approved design (docs/plan/design/design.js is the exact source
// of truth for coordinates, colours and text at a 1440x810 reference canvas - see docs/plan/UI.md#hud).
// Paths, palettes and numbers are reused from design.js; the DOM here is real HTML (buttons, inputs),
// not the mock-up's absolutely-positioned divs.
export const NV = '#0b1440', BLU = '#1d46d8', RED = '#e8352b', YEL = '#ffc629', WH = '#ffffff', GR = '#aeb9e6';

// -- stage: the whole interface is authored at 1440x810 and uniformly scaled to fit the viewport
// (docs/plan/UI.md#hud: "Scale the whole interface from 1440 x 810"). Pointer events scale correctly
// with a CSS transform, so mouse control costs nothing extra.
export function mountStage(outer, w = 1440, h = 810) {
  outer.style.cssText = 'position:fixed;inset:0;overflow:hidden';
  const stage = document.createElement('div');
  stage.className = 'stage'; stage.style.cssText = `width:${w}px;height:${h}px`;
  outer.appendChild(stage);
  const fit = () => { const k = Math.min(innerWidth / w, innerHeight / h); stage.style.transform = `translate(-50%,-50%) scale(${k})`; };
  fit(); addEventListener('resize', fit);
  return stage;
}

// -- pin and burst shapes (verbatim path/algorithm from design.js, no DOM dependency there)
const PIN_PATH = 'M0 0C-34 0 -52 -8 -56 -28C-62 -70 -100 -130 -100 -215C-100 -330 -46 -372 -44 -450C-43 -490 -62 -505 -62 -548C-62 -592 -36 -622 0 -622C36 -622 62 -592 62 -548C62 -505 43 -490 44 -450C46 -372 100 -330 100 -215C100 -130 62 -70 56 -28C52 -8 34 0 0 0Z';
export function pinArtwork(x, y, scale, rotation, outline = 30) {
  return `<g transform="translate(${x} ${y}) rotate(${rotation}) scale(${scale}) translate(0 311)"><path d="${PIN_PATH}" fill="#ffffff" stroke="${NV}" stroke-width="${outline}"/><path d="M40 -20C75 -80 88 -140 84 -215C80 -310 36 -360 32 -440C60 -370 100 -330 100 -215C100 -130 62 -70 56 -28C54 -20 50 -14 40 -20Z" fill="#b9c4ea"/><path d="M-45 -470H45L47 -438H-47Z" fill="${RED}"/><path d="M-53 -410H53L62 -378H-62Z" fill="${RED}"/></g>`;
}
export function pinSvg(size = 40, rot = 0) {
  return `<svg width="${size}" height="${size}" viewBox="-110 -650 220 680" style="transform:rotate(${rot}deg)">${pinArtwork(0, 0, 1, 0)}</svg>`;
}
export function burstPath(cx, cy, rx, ry, n, k, color) {
  let d = ''; for (let i = 0; i < n * 2; i++) { const a = Math.PI * i / n - .1, r = i % 2 ? k : 1 - (i % 4 ? .12 : 0); d += (i ? 'L' : 'M') + (cx + rx * r * Math.cos(a)).toFixed(0) + ' ' + (cy + ry * r * Math.sin(a)).toFixed(0); }
  return `<path d="${d}Z" fill="${color}"/>`;
}
export function burstSvg(w, h, bursts) { return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0;pointer-events:none">${bursts.map(([cx, cy, rx, ry, n, k, c]) => burstPath(cx, cy, rx, ry, n, k, c)).join('')}</svg>`; }

// -- icons (subset of design.js's IC paths actually used by real screens)
const IC = {
  back: 'M15 5L8 12L15 19', next: 'M9 5L16 12L9 19', menu: 'M4 7H20M4 12H20M4 17H20', x: 'M6 6L18 18M18 6L6 18',
  lane: 'M9 4L5 20M15 4L19 20M12 5V8M12 12V15', ok: 'M5 12.5L10 17.5L19 7.5', help: 'M9 9C9 5 15 5 15 9C15 11.5 12 11.5 12 14.5M12 18.5V18.6',
  speed: 'M4 17A8.5 8.5 0 1 1 20 17M12 16L16 10', spin: 'M19 8A8 8 0 1 0 20 13M20 4V8.5H15.5',
  cpu: 'M6 8H18V18H6ZM12 8V4M9.5 12.5V13.5M14.5 12.5V13.5M3 12V15M21 12V15',
  duo: 'M8 11A3 3 0 1 0 8 5A3 3 0 0 0 8 11M2.5 19C2.5 12.5 13.5 12.5 13.5 19M16 11A3 3 0 0 0 16 5M17 14C20 14.5 21.5 16.5 21.5 19',
  solo: 'M12 20A8 8 0 1 0 12 4A8 8 0 0 0 12 20M10 8V8.1M13.5 7.5V7.6M12.5 11V11.1',
  net: 'M12 20A8 8 0 1 0 12 4A8 8 0 0 0 12 20M4 12H20M12 4C8 8 8 16 12 20M12 4C16 8 16 16 12 20',
  set: 'M4 7H13M19 7H20M4 17H5M11 17H20M16 4.5V9.5M8 14.5V19.5'
};
export function icon(key, size = 20, color = WH, w = 2.3) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><path d="${IC[key]}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

// -- logo (verbatim geometry from design.js#LOGO)
const HUK = 'M760 750V638H80V750H316V790H524V750ZM593 613Q664 613 707 577Q750 541 750 483Q750 425 707 389Q664 353 593 353H247Q176 353 133 389Q90 425 90 483Q90 541 133 577Q176 613 247 613ZM563 468Q571 468 576.5 472Q582 476 582 483Q582 490 576.5 494Q571 498 563 498H277Q269 498 263.5 494Q258 490 258 483Q258 476 263.5 472Q269 468 277 468ZM780 214H514V181H760V4H572V69H80V181H326V214H60V324H780Z';
const RA = 'M760 760H572V0H760V321H835V471H760ZM485 750H60V600H298V470H60V30H505V180H248V320H485Z';
const NI = 'M80 246V0H763V151H268V246Z';
const gl = e => `<path transform="scale(1,-1)" d="${HUK}" ${e}/><path transform="translate(850,0) scale(1,-1)" d="${RA}" ${e}/><path transform="translate(1690,0) scale(1,-1)" d="${NI}" ${e}/><circle cx="1974" cy="-518" r="226" ${e}/><path transform="translate(2360,-215)" d="${PIN_PATH}" ${e}/>`;
export function logoSvg(w = 700, h = 300) {
  return `<svg width="${w}" height="${h}" viewBox="-90 -950 2690 1153" fill="none"><g transform="translate(0 46)">${gl(`fill="${NV}" stroke="${NV}" stroke-width="130" stroke-linejoin="round"`)}</g>${gl(`fill="${NV}" stroke="${NV}" stroke-width="86" stroke-linejoin="round"`)}${gl('fill="#ffffff"')}<circle cx="1974" cy="-518" r="226" fill="${RED}"/><path d="M1800 -560C1820 -660 1890 -710 1970 -712" stroke="#ff9a8f" stroke-width="26" stroke-linecap="round"/><g fill="#6d0f0a"><circle cx="1945" cy="-590" r="33"/><circle cx="2045" cy="-602" r="33"/><circle cx="2010" cy="-505" r="38"/></g><g fill="${RED}"><path d="M2315 -685H2405L2407 -653H2313Z"/><path d="M2307 -625H2413L2422 -593H2298Z"/></g></svg>`;
}

// -- ball icon (colours from design.js#BL)
export const BALL_COLORS = ['23282f,59636d,8b959c', '4c8fb0,d8eef6,ffffff', '0b0b0e,26262c,4a4a52', '067a72,20c5b0,b8fff0', 'c2185f,ff7fb5,ffd3e4', '123c7a,3aa0e0,dff4ff', '5c1010,c03a20,f0a040', '0b1f7a,2f62e8,f0a43c', '2a0a4a,7a2fd0,e8ff4a', '08070a,22131b,a8121f'].map(s => s.split(',').map(c => '#' + c));
export function ballSvg(slot, size = 64, ring) {
  const [a, b, c] = BALL_COLORS[slot];
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="${a}" stroke="${ring || WH}" stroke-width="${ring ? 8 : 4}"/><path d="M12 62C28 40 44 74 62 54S88 40 91 52C90 76 72 91 50 91C31 91 16 80 12 62Z" fill="${b}"/><path d="M26 76C40 66 52 84 72 72C66 84 58 89 48 89C38 89 31 84 26 76Z" fill="${c}"/><path d="M17 38C22 24 32 15 46 13" stroke="#ffffffb3" stroke-width="6" stroke-linecap="round"/><g fill="#05070c"><circle cx="54" cy="27" r="5.5"/><circle cx="70" cy="30" r="5.5"/><circle cx="61" cy="43" r="6.5"/></g></svg>`;
}

// -- shared markup components (real elements; classes defined in ui.css)
export function plate({x, y, w, h, bg = NV, cls = '', s = 16}) {
  return `style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;--s:${s}px;background:${bg}" class="plate ${cls}"`;
}
export function btn({x, y, w, h, label, kind = 'red', fs = 20, arrow, id, disabled, extra = ''}) {
  return `<button ${id ? `id="${id}"` : ''} class="btn ${kind}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;font-size:${fs}px;${extra}" ${disabled ? 'disabled' : ''}>${label}${arrow ? icon('next', 20, WH, 3) : ''}</button>`;
}
export function headerHTML({title, step = -1, backId = 'hdrBack'}) {
  const steps = step >= 0 ? `<div class="hdr-steps">${['선수', '공', '경기'].map((n, i) => `<span class="${i === step ? 'on' : i < step ? 'done' : ''}">${n}</span>`).join('')}</div>` : '';
  return `<header class="hdr"><button id="${backId}" class="hdr-back" aria-label="뒤로">${icon('back', 22, WH, 3)}</button><h2>${title}</h2>${steps}</header>`;
}
export function segGauge(n, v, color = YEL) {
  let b = ''; for (let i = 0; i < n; i++) b += `<i style="background:${i < v ? color : '#ffffff26'}"></i>`;
  return `<div class="seg-gauge">${b}</div>`;
}
export function portraitFrame({x, y, w, h, id, s = 18, on, img}) {
  return `<div style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;--s:${s}px" class="portrait plate${on ? ' on' : ''}" ${id ? `data-id="${id}"` : ''}><img src="char/${img}_p.jpg" alt=""></div>`;
}
export function pinRackSvg(standing, size = 120) {
  const pos = [[60, 84], [45, 60], [75, 60], [30, 36], [60, 36], [90, 36], [15, 12], [45, 12], [75, 12], [105, 12]];
  let b = ''; pos.forEach(([a, c], i) => { const up = standing[i]; b += up ? `<circle cx="${a}" cy="${c}" r="9.5" fill="#fff"/><circle cx="${a}" cy="${c}" r="4" fill="${RED}"/>` : `<circle cx="${a}" cy="${c}" r="9.5" stroke="#ffffff59" stroke-width="2"/>`; });
  return `<svg width="${size}" height="${size * .8}" viewBox="0 0 120 96">${b}</svg>`;
}
export const laneMapBx = v => 18 + (v / 39) * 100; // board (1-39) -> x within the 118-wide lane-map viewBox
export const laneMapInv = x => (x - 18) / 100 * 39; // inverse, for pointer-drag input
export const LANEMAP_STANCE_Y = 216, LANEMAP_SPOT_Y = 110; // marker y positions within the 236-tall viewBox
// -- full striped + wood-floor background art (docs/plan/design/design.js#art/stripes/wood),
// used behind screens that have no particular 3D subject of their own (title, match setup).
function stripesSvg(w, h, k = .62) {
  let b = `<rect width="${w}" height="${h}" fill="#1537b4"/>`;
  const q = h * k;
  for (let x = -q, i = 0; x < w + q; x += 92, i++) b += `<path d="M${x + q} 0H${x + q + (i % 3 === 2 ? 14 : 46)}L${x + (i % 3 === 2 ? 14 : 46)} ${h}H${x}Z" fill="${i % 3 === 2 ? '#d8382b' : i % 3 ? '#10298c' : '#1b45d0'}"/>`;
  return b;
}
function woodSvg(y) {
  return `<path d="M0 ${y}H1440V810H0Z" fill="#0a1036"/><path d="M560 ${y}H880L1230 810H210Z" fill="#d99a4e"/><path d="M640 ${y}H672L466 810H338ZM768 ${y}H800L1102 810H974Z" fill="#c9873b"/><path d="M544 ${y}H560L210 810H150ZM880 ${y}H896L1290 810H1230Z" fill="#05081f"/>`;
}
export function artSvg(y = 470) {
  return `<svg width="1440" height="810" viewBox="0 0 1440 810" style="position:absolute;inset:0;display:block">${stripesSvg(1440, 810, .5)}${woodSvg(y)}<path d="M0 ${y}H1440" stroke="${NV}" stroke-width="14"/><path d="M0 ${y + 9}H1440" stroke="${RED}" stroke-width="5"/></svg>`;
}

export function laneMapSvg(stance, spot, w = 158, h = 316) {
  const bx = laneMapBx;
  const sy = LANEMAP_STANCE_Y, ey = 22; // stance at the near end, spot near the pins
  const hd = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-19 0L-30 -8V8ZM19 0L30 -8V8Z" fill="${YEL}"/></g>`;
  const PINS = [[59, 29], [53, 20], [65, 20], [47, 11], [59, 11], [71, 11]]; // design.js#레인지도 pin dots
  const ARROWS = [62, 52, 72, 42, 82, 30]; // boards the 7 lane arrows sit on, roughly
  let b = `<path d="M30 0H88V${h}H30Z" fill="#d99a4e"/><path d="M18 0H30V${h}H18ZM88 0H100V${h}H88Z" fill="#05081f"/>`;
  for (let board = 1; board <= 39; board++) b += `<path d="M${bx(board)} 0V${h}" stroke="#b9752c" stroke-opacity=".5" stroke-width="1"/>`;
  b += PINS.map(([x, y]) => `<circle cx="${x}" cy="${ey + y}" r="3" fill="#fff"/>`).join('');
  b += ARROWS.map(bd => `<path d="M${bx(bd)} ${ey + 116}L${bx(bd) - 3.4} ${ey + 108}L${bx(bd) + 3.4} ${ey + 108}Z" fill="${YEL}" fill-opacity=".8"/>`).join('');
  b += `<path d="M${bx(spot)} ${ey + 90}L${bx(stance)} ${sy - 8}" stroke="${YEL}" stroke-width="3" stroke-dasharray="6 4"/>`;
  b += `<circle cx="${bx(spot)}" cy="${ey + 88}" r="8" stroke="${YEL}" stroke-width="3.5"/><circle cx="${bx(stance)}" cy="${sy}" r="8" fill="${RED}" stroke="#fff" stroke-width="2.5"/>`;
  b += hd(bx(spot), ey + 88) + hd(bx(stance), sy);
  return `<svg width="${w}" height="${h}" viewBox="0 0 118 236">${b}</svg>`;
}
