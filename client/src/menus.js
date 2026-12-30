import {designParts} from '../../docs/plan/design/parts.js';
import {PEOPLE, BALLS} from '../../shared/data.js';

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
const {NV, BLU, RED, YEL, WH, GR, S, para, pin, burst, LOGO, ic, ball, PP, photo, btn, head, art, stripes, rect, fade, slash} = designParts(K);

export function action(group, label, invoke, {id, index, pressed, disabled} = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'menu-action';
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
// Shades that reach the window edges when it is wider or taller than 16:9.
const shadeUp = (stage, y, from, to) => {
  fade(stage, -1440, y, 4320, 810 - y, NV, from, to, 'u');
  rect(stage, -1440, 810, 4320, 810, NV, from);
};
const shadeLeft = (stage, w, from) => {
  rect(stage, -1440, -810, 1440, 2430, NV, from);
  fade(stage, 0, -810, w, 2430, NV, from, 0);
};
const shadeRight = (stage, x, from, to) => {
  fade(stage, x, -810, 1440 - x, 2430, NV, from, to);
  rect(stage, 1440, -810, 1440, 2430, NV, to);
};
const calm = (stage, o = .5) => {
  K.svg(stage, S(4320, 2430, stripes(4320, 2430, .5)), -1440, -810, '줄무늬');
  rect(stage, -1440, -810, 4320, 2430, NV, o, 0, '가라앉힘');
  shadeUp(stage, 300, 1, .1);
};
const bars = (stage, x, y, v, n = 9, w = 34) => {
  for (let i = 0; i < n; i++) para(stage, x + i * (w + 2), y, w, 14, 5, i < v ? YEL : WH, i < v ? 1 : .18, 0, 0, 1, '눈금');
};
const meter = score => Math.min(9, Math.max(1, Math.round(score * 9)));
// The two-colour VS band (setup and opponent-draw screens): a == me, b == opponent or null for "?".
function vs(stage, a, b) {
  calm(stage, .62);
  const y = 150, h = 330;
  K.svg(stage, S(1440, h, `<path d="M-1440 0H767L688 ${h}H-1440Z" fill="#${RED}"/><path d="M767 0H2880V${h}H688Z" fill="#${BLU}"/>`), 0, y, '두 색');
  photo(stage, a, 300, y, 300, h, 79);
  if (b != null) photo(stage, b, 840, y, 300, h, 79); else K.t(stage, '?', 990, y + h / 2, 150, 3, WH, 1);
  K.svg(stage, S(120, h, `<path d="M99 0L20 ${h}" stroke="#${YEL}" stroke-width="6"/>`), 668, y, '가운데 선');
  K.t(stage, 'VS', 727, y + h / 2, 72, 3, YEL, 1);
  K.t(stage, PP[a][1], 72, y + h / 2, 48, 3, WH);
  if (b != null) K.t(stage, PP[b][1], 1368, y + h / 2, 48, 3, WH, 2);
}
// The roster filmstrip (player select and opponent draw): cur is enlarged to `big` px, the rest
// share the remaining width evenly. select is omitted for the passive opponent-draw reveal.
function pstrip(stage, cur, y, h, W, big, dim, select) {
  const n = (W - big) / (PEOPLE.length - 1);
  let x = -14;
  PEOPLE.forEach((player, i) => {
    const c = i === cur, w = (c ? big : n) + h * .12 - 4, H = c ? h * 1.22 : h;
    const g = K.g(stage, player.n, x, y + h - H, w, H);
    para(g, 0, 0, w, H, H * .12, NV, 1, 0, 0, 1, '바탕');
    photo(g, i, 0, 0, w, H, H * .12, c ? 1 : dim);
    if (select) action(g, player.n, () => select(i), {index: i, pressed: c});
    x += c ? big : n;
  });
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
export function renderTitle(stage, current, select, settings) {
  art(stage, 520);
  K.svg(stage, S(1440, 810,
    burst(720, 255, 620, 290, 22, .76, NV) + burst(720, 245, 590, 268, 22, .76, YEL) +
    burst(720, 245, 520, 226, 22, .8, 'ff9d1c') + pin(196, 330, .36, -38) +
    pin(1246, 322, .36, 36) + pin(120, 130, .24, 24) + pin(1330, 126, .24, -28) +
    pin(330, 120, .2, -70) + pin(1118, 96, .2, 64)), 0, 0, '핀과 폭죽');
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
    action(card, title, () => select(index), {index});
  });
  const gear = K.g(stage, '설정', 1348, 24, 62, 48);
  para(gear, 0, 0, 62, 48, 12, NV, 1, WH, 2);
  ic(gear, 'set', 19, 12, 24, WH, 2.6);
  action(gear, '설정', settings, {id: 's2set'});
}

export function renderPlayer(stage, {current, select, back, advance}) {
  const player = PEOPLE[current];
  shadeLeft(stage, 760, .96);
  shadeUp(stage, 430, 1, 0);
  top1(stage, back);
  K.t(stage, player.n, 68, 212, 124, 3, WH);
  [['속도', (player.v - 22) / 9], ['회전', player.rpm / 560]].forEach(([label, ratio], i) => {
    K.t(stage, label, 72, 328 + i * 52, 20, 1, GR);
    bars(stage, 132, 322 + i * 52, meter(ratio));
  });
  pstrip(stage, current, 650, 160, 1080, 220, .55, select);
  action(btn(stage, 1130, 700, 250, 72, '다음', RED, 28, WH, 1), '다음', advance, {id: 's2next'});
}

export function renderBag(stage, {current, chosen, valid, select, back, advance}) {
  const item = BALLS[current];
  shadeLeft(stage, 640, .96);
  shadeRight(stage, 1010, .05, .9);
  shadeUp(stage, 470, 1, 0);
  top1(stage, back);
  K.t(stage, item.n, 68, 212, 124, 3, WH);
  [['미끄러짐', (item.muO - .02) / .032], ['휘는 힘', item.muD * item.lat / .31]].forEach(([label, ratio], i) => {
    K.t(stage, label, 72, 328 + i * 52, 20, 1, GR);
    bars(stage, 162, 322 + i * 52, meter(ratio));
  });
  ball(stage, current, 1262, 150, 110, 1);
  chosen.filter(i => i !== current).forEach((i, k) => ball(stage, i, 1278, 284 + k * 92, 78));
  BALLS.forEach((entry, index) => {
    const on = index === current, x = 70 + index * 102 + (index > current ? 34 : 0), s = on ? 116 : 78;
    const tile = K.g(stage, entry.n, x, on ? 666 : 684, s, s);
    ball(tile, index, 0, 0, s, on);
    action(tile, entry.n, () => select(index), {index, pressed: chosen.includes(index)});
  });
  action(btn(stage, 1150, 700, 230, 72, '다음', RED, 28, WH, 1), '다음', advance, {id: 's2next', disabled: !valid});
}

function vsSolo(stage, player) {
  calm(stage, .62);
  const y = 150, h = 330;
  rect(stage, -1440, y, 4320, h, RED);
  photo(stage, player, 570, y, 300, h, 79);
  K.t(stage, PP[player][1], 72, y + h / 2, 48, 3, WH);
}

export function renderSetup(stage, {kind, player, opponent, level, frames, busy, back, start, change}) {
  if (kind === 'solo') vsSolo(stage, player); else vs(stage, player, kind === 'cpu' ? null : opponent);
  top1(stage, back);
  if (kind === 'cpu') pickRow(stage, 72, 620, ['쉬움', '보통', '어려움'], level, index => change('lv', index));
  slash(stage, 400, 596, 50, .35);
  pickRow(stage, 440, 620, ['5프레임', '10프레임'], frames === 10 ? 1 : 0, index => change('N', index));
  const label = busy ? '불러오는 중' : '경기 시작';
  action(btn(stage, 1130, 586, 250, 68, label, RED, 28, WH, 1), label, start, {id: 's2start', disabled: busy});
}

// UI.5 owns the draw. Pass its chosen opponent here to paint screen 18 - ~1.2s reveal, Space/click
// skip it (wired by the caller); no back button here, matching the picture (clicking anywhere already skips).
export function renderOpponentDraw(stage, {player, opponent}) {
  stage.replaceChildren();
  vs(stage, player, opponent);
  pstrip(stage, opponent, 590, 120, 1100, 150, .3);
}
