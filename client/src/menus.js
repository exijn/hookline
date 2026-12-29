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
const {NV, BLU, RED, YEL, WH, GR, S, para, cut, pin, burst, LOGO, ic, GC, ball, photo, btn, head, segs, art} = designParts(K);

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
export function header(stage, title, step, back) {
  head(stage, title, step);
  action(stage.querySelector('[data-part="뒤로"]'), '뒤로', back, {id: 'hdrBack'});
}
function next(stage, advance, disabled) {
  action(btn(stage, 1222, 700, 186, 62, '다음', RED, 25, WH, 1), '다음', advance, {id: 's2next', disabled});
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

function strip(stage) {
  K.svg(stage, S(1440, 170, `<path d="M-1104 34H200L224 10H1216L1240 34H2544V170H-1104Z" fill="#${NV}" fill-opacity=".95"/><path d="M-1104 34H200L224 10H1216L1240 34H2544" stroke="#${RED}" stroke-width="4"/>`), 0, 640, '아래 판');
}
function tag(panel, label, x, width, fill, ink = WH) {
  para(panel, x, 26, width, 32, 10, fill);
  K.t(panel, label, x + width / 2, 42, 14, 1, ink, 1);
}
const meter = score => Math.min(10, Math.max(1, Math.round(score * 10)));

export function renderPlayer(stage, {current, quote, select, back, advance}) {
  const player = PEOPLE[current];
  header(stage, '선수 선택', 0, back);
  const panel = K.g(stage, '선수 정보', 48, 150, 400, 400);
  cut(panel, 0, 0, 400, 400);
  tag(panel, player.st, 20, 138, RED);
  tag(panel, player.hand > 0 ? '오른손' : '왼손', 152, 84, BLU);
  K.t(panel, player.n, 24, 108, 68, 3, WH);
  K.t(panel, quote, 26, 178, 16, 0, 'dbe2ff');
  const stats = [['speed', '속도', `${player.v} km/h`, (player.v - 22) / 9],
    ['spin', '회전', `${player.rpm} rpm`, player.rpm / 560]];
  stats.forEach(([key, label, value, ratio], index) => {
    const y = 242 + index * 70;
    ic(panel, key, 26, y - 10, 20, YEL, 2.6);
    K.t(panel, label, 54, y, 16, 1, WH);
    K.t(panel, value, 372, y, 20, 3, YEL, 2);
    segs(panel, 26, y + 18, meter(ratio));
  });
  strip(stage);
  const roster = K.g(stage, '선수 목록', 0, 0, 1440, 810);
  roster.style.pointerEvents = 'none';
  let selected;
  PEOPLE.forEach(({n}, index) => {
    const active = index === current;
    const x = 250 + index * 88;
    const tile = K.g(roster, n, active ? x - 20 : x, active ? 656 : 682, active ? 138 : 98, active ? 138 : 100);
    photo(tile, index, 0, 0, active ? 138 : 98, active ? 138 : 100, active ? 26 : 18, active ? 1 : .9);
    if (active) {
      K.svg(tile, S(142, 142, `<path d="M28 3H139L114 139H3Z" stroke="#${YEL}" stroke-width="6" stroke-linejoin="round"/>`), -2, -2, '고른 표시');
      para(tile, 14, 106, 104, 28, 8, YEL);
      K.t(tile, n, 66, 120, 16, 3, NV, 1);
    }
    const button = action(tile, n, () => select(index), {index, pressed: active});
    if (active) selected = button;
  });
  // Paint the selected portrait above its neighbours, keeping roster order for Tab.
  selected.style.zIndex = '1';
  next(stage, advance);
}

const tier = b => GC[b.g.split(' ')[0]];
export function renderBag(stage, {current, chosen, slots, valid, select, back, advance}) {
  const item = BALLS[current];
  header(stage, '공 선택', 1, back);
  const panel = K.g(stage, '공 정보', 48, 170, 380, 360);
  cut(panel, 0, 0, 380, 360);
  tag(panel, item.g, 20, 128, tier(item), NV);
  K.t(panel, item.n, 24, 106, 64, 3, WH);
  const description = item.n === '캔디팝' ? '곧게 가다가 핀 앞에서\n산뜻하게 꺾입니다.' : item.d.replace(/^(.{18,23}) (.+)$/u, '$1\n$2');
  K.t(panel, description, 26, 172, 16, 0, 'dbe2ff');
  const forces = [['오일에서 잡는 힘', (item.muO - .02) / .032, '35c9f5'],
    ['핀 앞에서 꺾이는 힘', item.muD * item.lat / .31, YEL]];
  forces.forEach(([label, ratio, color], index) => {
    const y = 232 + index * 58;
    K.t(panel, label, 26, y, 15, 1, WH);
    segs(panel, 26, y + 16, meter(ratio), color);
  });
  const height = 88 + slots * 106;
  const bag = K.g(stage, '내 가방', 1130, 170, 262, height);
  cut(bag, 0, 0, 262, height);
  K.t(bag, '내 가방', 24, 38, 24, 3, WH);
  K.t(bag, `${chosen.length} / ${slots}`, 236, 38, 18, 3, YEL, 2);
  const ordered = [...chosen.filter(index => !BALLS[index].hard), ...chosen.filter(index => BALLS[index].hard)];
  ordered.forEach((index, row) => {
    const y = 70 + row * 106;
    para(bag, 16, y, 230, 92, 16, BLU, .55, '3f63e0', 2);
    ball(bag, index, 34, y + 14, 64);
    K.t(bag, BALLS[index].n, 112, y + 36, 21, 3, WH);
    K.t(bag, BALLS[index].hard ? '스페어 처리용' : ['첫 번째 공', '두 번째 공'][row], 110, y + 62, 14, 1, GR);
  });
  strip(stage);
  BALLS.forEach((entry, index) => {
    const on = index === current, picked = chosen.includes(index);
    const tile = K.g(stage, entry.n, 282 + index * 88, 662, 88, 112);
    ball(tile, index, on ? 0 : 10, on ? 4 : 14, on ? 84 : 64, on);
    para(tile, 14, on ? 100 : 90, 56, 8, 4, tier(entry));
    if (picked) {
      K.svg(tile, S(28, 28, `<circle cx="14" cy="14" r="13" fill="#${YEL}" stroke="#${NV}" stroke-width="2"/><path d="M8 14.5L12.5 19L20 10" stroke="#${NV}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`),
        on ? 62 : 54, on ? 0 : 6, '담음');
    }
    action(tile, entry.n, () => select(index), {index, pressed: picked});
  });
  next(stage, advance, !valid);
}

function versus(stage, player, opponent, kind) {
  const sides = kind === 'solo' ? [[player, 495, RED, '나']] :
    [[player, 180, RED, '나'], [opponent, 810, BLU, kind === 'cpu' ? 'CPU' : '상대']];
  sides.forEach(([index, x, color, mark], side) => {
    const name = index == null ? '랜덤 상대' : PEOPLE[index].n;
    const card = K.g(stage, '대진 ' + name, x, 124, 450, 320);
    para(card, 8, 10, 450, 320, 56, '050a26', .7);
    para(card, 0, 0, 450, 320, 56, color, 1, WH, 5);
    if (index == null) {
      para(card, 3, 3, 444, 314, 55, '10298c');
      K.t(card, '?', 225, 140, 190, 3, YEL, 1);
    } else photo(card, index, 3, 3, 444, 314, 55);
    const px = side ? -24 : 170;
    para(card, px, 226, 290, 76, 18, NV);
    para(card, px, 226, 72, 76, 18, color);
    K.t(card, mark, px + 36, 264, 17, 3, WH, 1);
    K.t(card, name, px + 88, 264, index == null ? 32 : 38, 3, WH);
  });
  if (sides.length === 2) {
    K.svg(stage, S(220, 200, burst(110, 100, 108, 96, 14, .72, NV) + burst(110, 100, 94, 82, 14, .72, YEL)), 610, 186, '폭죽');
    K.t(stage, 'VS', 720, 286, 58, 3, NV, 1);
  }
}

function settingPanel(stage, x, y, width, height) {
  const panel = K.g(stage, '설정 판', x, y, width, height);
  K.svg(panel, S(width, height, `<path d="M30 0H${width}L${width - 30} ${height}H0Z" fill="#${NV}" fill-opacity=".96"/><path d="M30 2H${width}" stroke="#${RED}" stroke-width="5"/>`), 0, 0, '판');
  return panel;
}
function choices(panel, x, width, title, labels, selected, currentRow, change) {
  const row = K.g(panel, title, x, 40, width, 88);
  K.t(row, title, 14, 12, 17, 3, YEL);
  const size = (width + 14 * (labels.length - 1)) / labels.length;
  labels.forEach((label, index) => {
    const on = index === selected;
    const option = K.g(row, label, index * (size - 14), 32, size, 54);
    para(option, 0, 0, size, 54, 14, on ? WH : BLU, on ? 1 : .5, on ? YEL : '3f63e0', on ? 4 : 2);
    K.t(option, label, size / 2, 27, 19, 3, on ? NV : WH, 1);
    const button = action(option, label, () => change(index), {pressed: on});
    // Match the slanted shared edge so adjacent controls have distinct targets.
    button.style.clipPath = `polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)`;
    if (currentRow && on) button.dataset.keyboardCurrent = '';
  });
}

export function renderSetup(stage, {kind, player, opponent, level, frames, current, busy, back, start, change}) {
  art(stage, 480);
  header(stage, '경기 설정', 2, back);
  versus(stage, player, kind === 'cpu' ? null : opponent, kind);
  const panel = settingPanel(stage, 220, 488, 1000, 172);
  if (kind === 'cpu') choices(panel, 70, 460, 'CPU 실력', ['쉬움', '보통', '어려움'], level, current === 0, index => change('lv', index));
  choices(panel, kind === 'cpu' ? 570 : 320, 360, '프레임 수', ['5프레임', '10프레임'], frames === 10 ? 1 : 0,
    current === (kind === 'cpu' ? 1 : 0), index => change('N', index));
  const label = busy ? '불러오는 중' : '경기 시작';
  action(btn(stage, 570, 692, 300, 78, label, RED, 32, WH, 1), label, start, {id: 's2start', disabled: busy});
}

// UI.5 owns the draw. Pass its chosen opponent here to paint screen 18.
export function renderOpponentDraw(stage, {player, opponent, back}) {
  stage.replaceChildren();
  art(stage, 480);
  header(stage, '상대 뽑기', 2, back);
  versus(stage, player, opponent, 'cpu');
  const panel = settingPanel(stage, 180, 500, 1080, 226);
  K.t(panel, `오늘의 상대는 ${PEOPLE[opponent].n}!`, 540, 44, 30, 3, YEL, 1);
  PEOPLE.forEach((entry, index) => {
    if (index === player) return;
    const on = index === opponent;
    const x = 92 + (index > player ? index - 1 : index) * 98;
    photo(panel, index, x, on ? 80 : 94, on ? 118 : 104, on ? 122 : 104, 18, on ? 1 : .45);
    if (on) K.svg(panel, S(122, 126, `<path d="M20 3H119L102 123H3Z" stroke="#${YEL}" stroke-width="6" stroke-linejoin="round"/>`), x - 2, 78, '고른 표시');
  });
}
