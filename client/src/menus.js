import {designParts} from '../../docs/plan/design/parts.js';
import {PEOPLE, BALLS} from '../../shared/data.js';
import * as Sound from './audio.js';
import {withPhoto, ballMaker} from './ball-icon.js';
import {redButton as paintRedButton} from './red-button.js';

function place(parent, tag, x, y, width, height) {
  const item = document.createElement(tag);
  Object.assign(item.style, {position: 'absolute', left: x + 'px', top: y + 'px',
    width: width == null ? '' : width + 'px', height: height == null ? '' : height + 'px'});
  parent.append(item);
  return item;
}

export const K = {
  g(parent, name, x, y, width, height) {
    const group = place(parent, 'div', x, y, width, height);
    group.dataset.part = name;
    return group;
  },
  svg(parent, markup, x, y, name) {
    const item = place(parent, 'span', x, y, 0, 0);
    if (name) item.dataset.part = name;
    item.setAttribute('aria-hidden', 'true');
    item.style.pointerEvents = 'none';
    item.innerHTML = markup;
    item.firstChild.style.display = 'block';
    item.firstChild.style.overflow = 'visible';
    return item;
  },
  t(parent, text, x, y, size, weight, color, align = 0, opacity = 1) {
    const item = place(parent, 'span', x, y);
    item.textContent = text;
    Object.assign(item.style, {
      whiteSpace: 'pre',
      font: `${[500, 700, 900, 900][weight]} ${size}px/1.25 "${weight === 3 ? 'Black Han Sans' : 'Gothic A1'}"`,
      color: '#' + color,
      opacity,
      transform: `translate(${[0, -50, -100][align]}%, -50%)`,
      pointerEvents: 'none'
    });
  },
  photo(parent, x, y, width, height, slant, id, color, opacity) {
    const item = place(parent, 'span', x, y, width, height);
    item.setAttribute('aria-hidden', 'true');
    Object.assign(item.style, {background: `#${color} url("/char/${id}_p.jpg") 50% ${height > 200 ? 50 : 20}% / cover`,
      opacity, clipPath: `polygon(${slant}px 0, 100% 0, ${width - slant}px 100%, 0 100%)`,
      pointerEvents: 'none'});
  }
};
const {NV, BLU, RED, YEL, WH, GR, S, para, pin, burst, LOGO, ic, ball: drawnBall, PP, photo, btn, head, art, stripes, rect, fade, slash} = designParts(K);
const ball = withPhoto(drawnBall);

export function action(group, label, invoke, {id, index, pressed, disabled} = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'menu-action' + (group.classList.contains('red-button-shape') ? ' red-button-shape' : '');
  if (group.dataset.redButton) { button.dataset.redButton = group.dataset.redButton; button.dataset.size = group.dataset.size; button.dataset.secondary = group.dataset.secondary; }
  button.style.cssText = group.style.cssText;
  button.dataset.part = group.dataset.part;
  button.setAttribute('aria-label', label);
  if (id) button.id = id;
  if (index != null) button.dataset.i = index;
  if (pressed != null) button.setAttribute('aria-pressed', pressed);
  button.disabled = !!disabled;
  button.onclick = invoke;
  button.append(...group.childNodes);
  group.replaceWith(button);
  return button;
}
// hookline-screens-10 job 2 group 1 (UI.19): top1() replaces the old full-width head() banner on
// the restyled screens - just the back arrow, and a title only where the picture shows one.
function top1(stage, back, title) {
  const b = K.g(stage, '뒤로', 24, 18, 56, 46);
  para(b, 0, 0, 56, 46, 12, BLU);
  ic(b, 'back', 16, 12, 22, WH, 3);
  if (title) K.t(stage, title, 104, 41, 30, 3, WH);
  return action(b, '뒤로', back, {id: 'hdrBack'});
}
export function header(stage, title, step, back) {
  head(stage, title, step);
  action(stage.querySelector('[data-part="뒤로"]'), '뒤로', back, {id: 'hdrBack'});
}
// A dark navy wash with the same diagonal stripes as the title screen's own background - these
// restyled screens don't show the live lane (the vs() bands or the bottom panel cover it).
// Shades behind text on the live hall. Near-black, short and only where words stand: navy laid over
// warm wood turned the whole picture grey. They reach the window edges at any shape.
const DARK = '04060f';
export const shadeUp = (stage, y, from, to, c = DARK) => {
  fade(stage, -1440, y, 4320, 810 - y, c, from, to, 'u');
  rect(stage, -1440, 810, 4320, 810, c, from);
};
export const shadeLeft = (stage, w, from) => {
  rect(stage, -1440, -810, 1440, 2430, DARK, from);
  fade(stage, 0, -810, w, 2430, DARK, from, 0);
};
export const calm = (stage, o = .3) => {
  K.svg(stage, S(4320, 2430, stripes(4320, 2430, .5)), -1440, -810, '줄무늬');
  rect(stage, -1440, -810, 4320, 2430, NV, o, 0, '가라앉힘');
  shadeUp(stage, 480, .7, 0, NV);
};
const bars = (stage, x, y, v, n = 9, w = 34) => {
  for (let i = 0; i < n; i++) para(stage, x + i * (w + 2), y, w, 14, 5, i < v ? YEL : WH, i < v ? 1 : .18, 0, 0, 1, '눈금');
};
const meter = score => Math.min(9, Math.max(1, Math.round(score * 9)));
// The two-colour VS band (setup and opponent-draw screens): a == me, b == opponent or null for "?".
// UI.28: hideName keeps the opponent's name off during the draw's spin, revealed once it lands.
function vs(stage, a, b, hideName) {
  calm(stage, .35);
  const y = 150, h = 330;
  K.svg(stage, S(1440, h, `<path d="M-1440 0H767L688 ${h}H-1440Z" fill="#${RED}"/><path d="M767 0H2880V${h}H688Z" fill="#${BLU}"/>`), 0, y, '두 색');
  photo(stage, a, 300, y, 300, h, 79);
  if (b != null) photo(stage, b, 840, y, 300, h, 79); else { K.t(stage, '?', 990, y + h / 2 - 16, 150, 3, WH, 1); K.t(stage, '랜덤 상대', 990, y + h / 2 + 92, 22, 3, WH, 1, .8); }
  K.svg(stage, S(120, h, `<path d="M99 0L20 ${h}" stroke="#${YEL}" stroke-width="6"/>`), 668, y, '가운데 선');
  K.t(stage, 'VS', 727, y + h / 2, 72, 3, YEL, 1);
  K.t(stage, PP[a][1], 72, y + h / 2, 48, 3, WH);
  if (b != null && !hideName) K.t(stage, PP[b][1], 1368, y + h / 2, 48, 3, WH, 2);
}
// motion/index.html#pick: next-bowler nav - 46px slide + fade (180ms) on the name, 14px rise
// (180ms) on the newly-current thumbnail; plain reduced-motion fallback via slideIn/riseIn below.
const motionOk = !matchMedia('(prefers-reduced-motion: reduce)').matches;
function slideIn(el, dx) {
  if (!motionOk || !el) return;
  const base = el.style.transform;
  el.animate([{transform: `${base} translateX(${dx}px)`, opacity: 0}, {transform: base, opacity: 1}], {duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)'});
}
function riseIn(el) {
  if (!motionOk || !el) return;
  const base = el.style.transform;
  el.animate([{transform: `${base} translateY(14px)`}, {transform: base}], {duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)'});
}
// motion/index.html#pick nx(): the 다음 button wipes to the next screen with a thin red/yellow
// diagonal line (380ms, whoosh) instead of the old screen just vanishing. The new screen paints
// immediately underneath (advance() runs at once); the wipe only peels the snapshot of the old one
// away, left to right, so input on the new screen is never delayed by the animation.
function nextButton(stage, x, y, w, h, label, advance, {paint, ...extraProps} = {}) {
  const run = () => {
    if (!motionOk) { advance(); return; }
    const old = stage.cloneNode(true);
    old.style.pointerEvents = 'none'; // keep the clone's own width/height/transform (same .stage class) - just disable it
    old.querySelectorAll('.menu-action').forEach(button => {
      const decoration = document.createElement('div');
      decoration.style.cssText = button.style.cssText;
      decoration.style.pointerEvents = 'none';
      decoration.append(...button.childNodes);
      button.replaceWith(decoration);
    });
    old.removeAttribute('id'); old.querySelectorAll('[id]').forEach(el => el.removeAttribute('id')); // a decoration only - no duplicate ids while the new screen is live underneath
    const edge = document.createElement('div');
    edge.style.cssText = 'position:absolute;top:-10%;bottom:-10%;width:18px;transform:skewX(-12deg);background:linear-gradient(90deg,#e8352b,#ffc629)';
    old.appendChild(edge);
    stage.parentElement.appendChild(old);
    Sound.uiWhoosh();
    advance();
    const t0 = performance.now(), dur = 380;
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur), e = 1 - (1 - k) ** 2, pct = e * 100;
      old.style.clipPath = `inset(0 0 0 ${pct}%)`;
      edge.style.left = `calc(${pct}% - 9px)`;
      if (k < 1) requestAnimationFrame(step); else old.remove();
    })(t0);
  };
  if (paint) { const b = K.g(stage, '버튼 ' + label, x, y, w, h); paint(b); const el = action(b, label, run, extraProps); el.style.opacity = 1; return el; }
  return action(btn(stage, x, y, w, h, label, RED, 28, WH, 1), label, run, extraProps);
}
// The roster filmstrip (player select and opponent draw): cur is enlarged to `big` px, the rest
// share the remaining width evenly. select is omitted for the passive opponent-draw reveal.
function pstrip(stage, cur, y, h, W, big, dim, select, left = 0) {
  const n = (W - big) / (PEOPLE.length - 1);
  let x = left, currentTile;
  PEOPLE.forEach((player, i) => {
    const c = i === cur, w = (c ? big : n) + h * .12 - 4, H = c ? h * 1.22 : h;
    const g = K.g(stage, player.n, x, y + h - H, w, H);
    para(g, 0, 0, w, H, H * .12, NV, 1, 0, 0, 1, '바탕');
    photo(g, i, 0, 0, w, H, H * .12, c ? 1 : dim);
    if (!c && PEOPLE.length > 10) {
      const portrait = g.lastElementChild;
      portrait.style.backgroundSize = 'auto 128%';
      portrait.style.backgroundPosition = '50% 15%';
    }
    const tile = select ? action(g, player.n, () => select(i), {index: i, pressed: c}) : g;
    if (c) currentTile = tile;
    x += c ? big : n;
  });
  riseIn(currentTile);
}
// The plain-text option row (match setup): bold+underlined when selected, dim otherwise.
function pickRow(stage, x, y, labels, selected, onChange, fs = 26, gap = 34) {
  labels.forEach((label, i) => {
    const w = Math.ceil(label.length * fs * .9), on = i === selected;
    const item = K.g(stage, label, x, y - fs * .5, w, fs * 1.15);
    K.t(item, label, w / 2, fs * .42, fs, 3, WH, 1, on ? 1 : .38);
    if (on) rect(item, 0, fs * .82, w, 5, YEL);
    action(item, label, () => onChange(i), {pressed: on});
    x += w + gap;
  });
}
export function renderTitle(stage, current, select, settings, more, highlight) {
  art(stage, 520);
  K.svg(stage, S(1440, 810,
    burst(720, 255, 620 * .94, 290 * .94, 22, .76, NV) + burst(720, 245, 590 * .94, 268 * .94, 22, .76, YEL) +
    burst(720, 245, 520, 226, 22, .8, 'ff9d1c') + pin(196, 330, .36, -38) +
    pin(1246, 322, .36, 36) + pin(120, 130, .24, 24) +
    pin(330, 120, .2, -70)), 0, 0, '핀과 폭죽');
  K.svg(stage, LOGO, 370, 104, '훅라인 로고');
  const modes = [['cpu', 'CPU와 대결', '실력을 골라 한 판'], ['duo', '둘이서 대결', '한 컴퓨터에서 번갈아'],
    ['solo', '혼자 연습', '편하게 몸풀기'], ['net', '온라인 대결', '링크로 친구 초대']];
  modes.forEach(([key, title, detail], index) => {
    const on = index === current;
    const card = K.g(stage, title, 196 + index * 262, on ? 564 : 580, 262, 164);
    para(card, 6, 8, 262, 164, 30, '050a26', .75);
    para(card, 0, 0, 262, 164, 30, on ? RED : NV, 1, on ? YEL : '3f63e0', on ? 5 : 3);
    para(card, 150, 3, 100, 158, 30, WH, .07);
    ic(card, key, 46, 22, 54, on ? WH : YEL, 1.9);
    K.t(card, title, 40, 104, 25, 3, WH);
    K.t(card, detail, 34, 134, 14, 1, WH, 0, .8);
    const button = action(card, title, () => select(index), {index});
    button.onpointerenter = () => highlight?.(index);
    button.onfocus = () => highlight?.(index);
  });
  const gear = K.g(stage, '설정', 1348, 24, 62, 48);
  para(gear, 0, 0, 62, 48, 12, NV, 1, WH, 2);
  ic(gear, 'set', 19, 12, 24, WH, 2.6);
  action(gear, '설정', settings, {id: 's2set'});
  // S5.3/S5.4/S5.5: one small entry below 설정 for the three non-match screens (MODES.md#challenge,
  // #spares, #records) - no change to the four approved mode cards above.
  const hub = K.g(stage, '도전과 기록', 1172, 24, 164, 48);
  para(hub, 0, 0, 164, 48, 12, NV, 1, WH, 2);
  K.t(hub, '도전과 기록', 82, 24, 19, 3, WH, 1);
  action(hub, '도전과 기록', more, {id: 's2hub'});
}

// S5.3 (screen 38): a small Korean-only hub for the three night-run additions - no approved design
// of its own, kept deliberately plain (one back arrow, three plain rows) per AGENTS.md's "little
// text" instruction.
export function renderHub(stage, {current = 0, back, go, highlight}) {
  shadeLeft(stage, 860, .75);
  top1(stage, back, '도전과 기록');
  // Plain words on the stripes, no boxes - UI.38: the current row (mouse, Up/Down, or just-opened)
  // gets yellow text, the usual slanted bar to its left and an Enter key name, same as everywhere
  // else a list is driven from ui.i.
  [[`${PEOPLE.length}명 도전`, 'challenge', '상대를 차례로 이기기'], ['스페어 연습', 'spare', '남은 핀 처리하기'], ['내 기록', 'records', '최고 점수와 평균']].forEach(([label, key, detail], i) => {
    const on = i === current;
    const row = K.g(stage, label, 150, 190 + i * 170, 620, 130);
    if (on) K.svg(row, S(28, 130, `<path d="M16 0H4L16 130H28Z" fill="#${YEL}"/>`), -28, 0, '선택 표시');
    K.t(row, label, 0, 44, 68, 3, on ? YEL : WH);
    K.t(row, detail, 3, 102, 22, 1, WH, 0, .8);
    if (on) keyName(row, 560, 44, 'Enter');
    if (i < 2) rect(row, 0, 146, 620, 2, WH, .18);
    const button = action(row, label, () => go(key), {index: i, pressed: on});
    button.onpointerenter = () => highlight?.(i);
    button.onfocus = () => highlight?.(i);
  });
}

// S5.3 (screen 38): ten opponents, each with his own pattern (MODES.md#challenge) - the roster
// strip from renderOpponentDraw, the current (next unbeaten) one named below, one red start button.
export function renderChallenge(stage, {current, back, start, busy}) {
  calm(stage, .4);
  top1(stage, back, `${PEOPLE.length}명 도전`);
  const left = 190, wide = 1060, big = 226, n = (wide - big) / (PEOPLE.length - 1);
  pstrip(stage, current, 250, 244, wide, big, .3, undefined, left);
  K.t(stage, PEOPLE[current].n, left + current * n + big / 2 + 10, 556, 72, 3, WH, 1);
  const label = busy ? '불러오는 중' : '도전하기';
  redAction(stage, 595, 660, 250, 62, label, start, {id: 's2challengeStart', disabled: busy});
}

// S5.5 (screen 40): best score, average, strike/spare/pocket rate, wins/losses, challenge stamps.
export function renderRecords(stage, {back, records, challenge}) {
  const r = records, games = r.games;
  const average = games ? Math.round(r.totalScore / games) : 0;
  const pct = (n, d) => d ? Math.round(n / d * 100) : 0;
  shadeLeft(stage, 900, .9);
  top1(stage, back, '내 기록');
  K.t(stage, '최고 점수', 72, 213, 24, 3, YEL);
  K.t(stage, String(r.bestScore), 68, 340, 143, 3, YEL);
  K.t(stage, `${r.wins}승 ${r.losses}패`, 74, 466, 28, 3, WH);
  K.t(stage, `평균 ${average}`, 296, 466, 28, 3, WH);
  K.t(stage, `스트라이크 ${pct(r.strikes, r.strikeOpp)}%`, 520, 466, 28, 3, WH);
  if (!games) K.t(stage, '첫 경기를 하면 여기에 쌓여요', 74, 640, 22, 1, WH, 0, .85);
  K.t(stage, `스페어 ${pct(r.spares, r.spareOpp)}%`, 74, 520, 24, 1, WH, 0, .85);
  K.t(stage, `포켓 ${pct(r.pocketHits, r.pocketOpp)}%`, 296, 520, 24, 1, WH, 0, .85);
  K.t(stage, `도전 스탬프 ${challenge.beaten.filter(Boolean).length}/${PEOPLE.length}`, 72, 580, 22, 1, WH, 0, .85);
  const names = Object.keys(r.vsName);
  if (names.length) {
    K.t(stage, '상대별 전적', 72, 630, 20, 1, GR);
    names.slice(0, 4).forEach((name, i) => K.t(stage, `${name} ${r.vsName[name].wins}승 ${r.vsName[name].losses}패`, 72, 660 + i * 28, 18, 1, WH, 0, .85));
  }
}

let lastPlayerIndex = null;
// Throwing style: a small lane with the way this bowler's ball really bends (boards at the pins from a
// straight aim, averaged over the balls), then the name of the style and the hand.
const HOOK = {tom: 1.5, james: 19.9, victor: -16.3, emma: -22, grace: -17.1, otto: 5.2, ryan: 23.4, chloe: -22.5, max: 23.1, tyler: 25.3};
function styleCard(stage, player) {
  // The original ten keep their approved previews; new bowlers get an estimated bend from
  // their release instead of producing NaN points until a measured preview is available.
  const bend = HOOK[player.id] ?? Math.sign(player.rot * player.hand) * Math.min(25.3, Math.abs(player.rot) * player.rpm / 700);
  const hook = 1.55 * Math.abs(bend) / 25.3, side = Math.sign(bend), pts = [];
  for (let i = 0; i <= 40; i++) {
    const q = i / 40, back = q > .5 ? ((q - .5) / .5) ** 2 : 0, x = side * (.06 + hook * (1 - back) - hook * .8 * (1 - q));
    pts.push(`${(20 + x * 17 * (1 - .35 * q)).toFixed(1)},${(72 - q * 64).toFixed(1)}`);
  }
  K.svg(stage, S(40, 72, `<path d="M0 72L7 0H33L40 72Z" fill="#${NV}" fill-opacity=".82" stroke="#${WH}" stroke-opacity=".5"/><polyline points="${pts.join(' ')}" fill="none" stroke="#${YEL}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="5" r="2.4" fill="#${WH}"/>`), 72, 426, '구질');
  K.t(stage, player.st, 126, 450, 22, 3, YEL);
  K.t(stage, player.hand > 0 ? '오른손' : '왼손', 126, 479, 16, 1, WH, 0, .8);
}

export function renderPlayer(stage, {current, hero = current, select, back, advance}) {
  const player = hero == null ? null : PEOPLE[hero];
  shadeLeft(stage, 560, .72);
  shadeUp(stage, 600, .85, 0);
  top1(stage, back);
  if (player) {
    const dir = lastPlayerIndex == null ? 0 : Math.sign(hero - lastPlayerIndex) || 1;
    lastPlayerIndex = hero;
    K.t(stage, player.n, 68, 212, 124, 3, WH);
    if (dir) slideIn(stage.lastElementChild, dir * 46);
    [['속도', (player.v - 22) / 9], ['회전', player.rpm / 560]].forEach(([label, ratio], i) => {
      K.t(stage, label, 72, 328 + i * 52, 20, 1, GR);
      bars(stage, 132, 322 + i * 52, meter(ratio));
    });
    styleCard(stage, player);
  }
  pstrip(stage, current, 650, 160, 1080, 220, .55, select);
  nextButton(stage, 1206, 674, 172, 84, '다음', advance, {id: 's2next', paint: b => redButton(b, 172, '다음', true)});
}

// UI.28: three material groups shown like hero roles in a hero shooter (리액티브/우레탄/하드볼),
// each a contiguous run so the row can carry a heading and a gap - BALLS' own index order never
// changes (saves, tests and golden data all reference it), only this display order does.
const materialOf = i => BALLS[i].hard ? '하드볼' : BALLS[i].g === '우레탄' ? '우레탄' : '리액티브';
const gradeOf = i => materialOf(i) === '리액티브' ? BALLS[i].g.replace(' 퍼포먼스', '') : null;
const GROUP_ORDER = ['리액티브', '우레탄', '하드볼'];
export const BALL_ORDER = BALLS.map((_, i) => i).sort((a, b) => GROUP_ORDER.indexOf(materialOf(a)) - GROUP_ORDER.indexOf(materialOf(b)));
export const ballOrderStep = (current, d) => { const pos = BALL_ORDER.indexOf(current); return BALL_ORDER[(pos + d + BALL_ORDER.length) % BALL_ORDER.length]; };
// A quiet nudge toward the grade/material that suits each bowler's style - matched by grade for
// reactive balls, by material for urethane; no favourite among the hard balls. Checked against
// shared/data.js LINES' own per-ball quality figure (S2.9b item 8): james, otto, emma, ryan, chloe
// and max were not in their own top two there and were moved to a label that is.
export const BALL_FIT = {tom: '엔트리', otto: '어퍼 미드', james: '엔트리', victor: '미드', emma: '하이', chloe: '우레탄', grace: '우레탄', tyler: '하이', max: '하이', ryan: '어퍼 미드', sofia: '미드', henry: '우레탄', maya: '어퍼 미드', leo: '어퍼 미드', lucy: '하이'};
const fits = (bowlerId, i) => BALL_FIT[bowlerId] != null && (gradeOf(i) ?? materialOf(i)) === BALL_FIT[bowlerId];
let measureCtx;
function textWidth(text, size, weight) {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  measureCtx.font = `${[500, 700, 900, 900][weight]} ${size}px "${weight === 3 ? 'Black Han Sans' : 'Gothic A1'}"`;
  return measureCtx.measureText(text).width;
}
// A key name on a button or beside a word: the same thin outline as Space on the throw button.
export function keyName(parent, x, y, text, opacity = 1) {
  const w = Math.ceil(18 + textWidth(text, 14, 1));
  K.svg(parent, S(w, 24, `<rect x=".6" y=".6" width="${w - 1.2}" height="22.8" rx="4" stroke="#ffffff" stroke-opacity="${.55 * opacity}" stroke-width="1.2"/>`), x, y - 12, text);
  K.t(parent, text, x + w / 2, y, 14, 1, WH, 1, .9 * opacity);
  return w;
}
// The throw button's twin: word on top, key below; navy and pale until it can be pressed.
function redButton(b, w, label, ready) { paintRedButton(b, w, label, ready, {enter: true}); }
export function redAction(stage, x, y, w, h, label, run, {secondary = false, enter = false, ...props} = {}) {
  const group = K.g(stage, '버튼 ' + label, x, y, w, h);
  paintRedButton(group, w, label, !props.disabled, {height: h, secondary, enter});
  return action(group, label, run, props);
}
// The bag is built like the throw gauge: two boxes that fill up, then the red button lights.
function bagBar(stage, x, y, chosen, valid, nudge, advance) {
  const g = K.g(stage, '가방', x, y, 348, 84);
  para(g, 0, 0, 194, 84, 20, NV, .95, valid ? YEL : '3f63e0', valid ? 3 : 2);
  for (let i = 0; i < 2; i++) {
    const slot = K.g(g, `${i + 1}번 칸`, 20 + i * 72, 12, 80, 60);
    para(slot, 0, 0, 80, 60, 14, WH, chosen[i] == null ? .1 : .16, '7f92d8', 1.5);
    if (chosen[i] != null) ball(slot, chosen[i], 15, 5, 50);
    if (nudge && motionOk) slot.animate([{transform: 'translateX(0)'}, {transform: 'translateX(-6px)'}, {transform: 'translateX(5px)'}, {transform: 'translateX(0)'}], {duration: 220, easing: 'ease-out'});
  }
  nextButton(stage, x + 178, y, 172, 84, '다음', advance, {id: 's2next', disabled: !valid, paint: b => redButton(b, 172, '다음', valid)});
}
// Owner's request (Figma "공 선택 다듬기"): the ball lies on a dark floor in one pool of light (game.js#stage),
// so nothing runs behind the words; one line at the bottom holds every ball, the bag and the way on.
export function renderBag(stage, {current, chosen, valid, select, nudge, bowlerId, back, advance}) {
  const item = BALLS[current], NAME_W = 560;
  top1(stage, back);
  K.t(stage, ballMaker[current], 74, 178, 20, 3, YEL);
  K.t(stage, item.n, 70, 0, 84, 3, WH);
  const name = stage.lastElementChild, wide = name.offsetWidth;
  const size = wide > NAME_W ? Math.floor(84 * NAME_W / wide) : 84;
  name.style.fontSize = size + 'px'; name.style.top = '236px';
  const grade = gradeOf(current), matLine = materialOf(current) + (grade ? '  ' + grade : '');
  K.t(stage, matLine, 74, 304, 20, 1, WH, 0, .92);
  if (fits(bowlerId, current)) {
    const hx = 74 + textWidth(matLine, 20, 1) + 20;
    rect(stage, hx, 300, 8, 8, YEL, 1, 4, '적합 점');
    K.t(stage, '잘 맞는 공', hx + 16, 304, 15, 1, YEL);
  }
  K.t(stage, item.d, 74, 336, 16, 0, WH, 0, .66);
  [['미끄러짐', (item.muO - .02) / .032], ['휘는 힘', item.muD * item.lat / .31]].forEach(([label, ratio], i) => {
    K.t(stage, label, 74, 394 + i * 36, 17, 1, WH, 0, .8);
    bars(stage, 160, 387 + i * 36, meter(ratio), 9, 26);
  });
  // The row: every ball keeps its own place, the current one only grows. A ball already in the bag is dimmed.
  const mid = 716, group0 = materialOf(current);
  const groupGaps = (GROUP_ORDER.length - 1) * 26;
  const step = Math.min(74, (880 - groupGaps) / Math.max(1, BALL_ORDER.length - 1));
  const dense = step < 74;
  let x = 112, prev = null;
  BALL_ORDER.forEach(index => {
    const entry = BALLS[index], group = materialOf(index), on = index === current, inBag = chosen.includes(index);
    if (group !== prev) {
      if (prev !== null) x += 26;
      K.t(stage, group, x - 38, 654, 15, 1, WH, 0, group === group0 ? 1 : .55);
      prev = group;
    }
    const s = dense ? (on ? 62 : 40) : (on ? 82 : 54);
    const tile = K.g(stage, entry.n, x - s / 2, mid - s / 2, s, s);
    ball(tile, index, 0, 0, s, on);
    if (inBag && !on) tile.style.opacity = .35;
    if (fits(bowlerId, index)) rect(tile, s - (on ? 13 : 10), on ? 5 : 2, 9, 9, YEL, 1, 5, '적합 점');
    action(tile, entry.n, () => select(index), {index, pressed: inBag});
    if (on && (inBag || !valid)) { // a full bag takes nothing more, so then only 빼기 is offered
      const word = inBag ? '빼기' : '담기', left = x - 43;
      const w = keyName(stage, left, 774, 'Space');
      K.t(stage, word, left + w + 8, 774, 14, 1, WH);
    }
    x += step;
  });
  bagBar(stage, 1028, 674, chosen, valid, nudge, advance);
}

function vsSolo(stage, player) {
  calm(stage, .35);
  const y = 150, h = 330;
  rect(stage, -1440, y, 4320, h, RED);
  photo(stage, player, 860, y, 300, h, 79);
  K.t(stage, PP[player][1], 72, y + h / 2, 96, 3, WH);
}

export function renderSetup(stage, {kind, player, opponent, level, frames, busy, back, start, change}) {
  if (kind === 'solo') vsSolo(stage, player); else vs(stage, player, kind === 'cpu' ? null : opponent);
  top1(stage, back);
  if (kind === 'cpu') pickRow(stage, 72, 620, ['쉬움', '보통', '어려움'], level, index => change('lv', index));
  if (kind === 'cpu') slash(stage, 400, 596, 50, .35);
  pickRow(stage, kind === 'cpu' ? 440 : 72, 620, ['5프레임', '10프레임'], frames === 10 ? 1 : 0, index => change('N', index));
  const label = busy ? '불러오는 중' : '경기 시작';
  const go = K.g(stage, '버튼 ' + label, 1150, 578, 230, 84);
  redButton(go, 230, label, !busy);
  action(go, label, start, {id: 's2start', disabled: busy});
}

// UI.5 owns the draw. Pass its chosen opponent here to paint screen 18 - ~1.2s reveal, Space/click
// skip it (wired by the caller); no back button here, matching the picture (clicking anywhere already skips).
export function renderOpponentDraw(stage, {player, opponent, spinning}) {
  stage.replaceChildren();
  vs(stage, player, opponent, spinning);
  pstrip(stage, opponent, 590, 120, 1100, 150, .3, null, 170);
}
