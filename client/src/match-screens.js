// UI.4: result band, strike/spare celebration, key list, pause, end (screens 10, 12, 13, 14, 15).
// Same approach as client/src/menus.js (owner's standard, feature/menus): real DOM painted from
// docs/plan/design/parts.js's exact coordinates/colours, never hand-rolled CSS shapes.
import {designParts} from '../../docs/plan/design/parts.js';
import {calm} from './menus.js';

function place(parent, tag, x, y, width, height) {
  const item = document.createElement(tag);
  Object.assign(item.style, {position: 'absolute', left: x + 'px', top: y + 'px',
    width: width == null ? '' : width + 'px', height: height == null ? '' : height + 'px'});
  parent.append(item);
  return item;
}
const K = {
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
      whiteSpace: 'pre', font: `${[500, 700, 900, 900][weight]} ${size}px/1.25 "${weight === 3 ? 'Black Han Sans' : 'Gothic A1'}"`,
      color: '#' + color, opacity, transform: `translate(${[0, -50, -100][align]}%, -50%)`, pointerEvents: 'none'
    });
  },
  photo(parent, x, y, width, height, slant, id, color, opacity) {
    const item = place(parent, 'span', x, y, width, height);
    item.setAttribute('aria-hidden', 'true');
    Object.assign(item.style, {background: `#${color} url("/char/${id}_p.jpg") 50% ${height > 200 ? 50 : 20}% / cover`,
      opacity, clipPath: `polygon(${slant}px 0, 100% 0, ${width - slant}px 100%, 0 100%)`, pointerEvents: 'none'});
  }
};
const {NV, BLU, RED, YEL, WH, GR, S, para, cut, pin, burst, stripes, ic, ball, PP, photo, btn, segs, rack, rect} = designParts(K);
// The stage is 16:9; the dark cover must also fill the sides (wide window) or top and bottom (tall).
const cover = (stage, a) => rect(stage, -1440, -810, 4320, 2430, '000', a);

function action(group, label, invoke, {id, index, pressed, disabled} = {}) {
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

// -- 10: result band (design.js#10) - pins down, how many/which are left, a spare hint, the rack.
// Reused for every plain two-line announcement (ties, solo tutorial, network status) that has no
// approved mockup of its own - those just omit the rack and spare hint design.js never drew for them.
// 21 gutter (design2.js#21): same band, grey (color='5b6796') and a second explanatory line
// (label2) instead of the spare hint - an all-hangul main word also needs a smaller font to fit.
// 47: practice start - a low, wide band in the top row, clear of the lane and the throw bar.
export function renderPracticeBand(stage) {
  const g = K.g(stage, '연습 모드 띠', 400, 24, 470, 46);
  g.style.pointerEvents = 'none';
  K.svg(g, S(470, 46, `<path d="M12 0H470L458 46H0Z" fill="#${NV}" fill-opacity=".92"/><path d="M12 0H132L120 46H0Z" fill="#${RED}"/><path d="M132 0H138L126 46H120Z" fill="#${YEL}"/>`), 0, 0, '바탕');
  K.t(g, '연습 모드', 66, 23, 20, 3, WH, 1);
  K.t(g, '화살표로 조준하고 Space로 던지세요', 295, 23, 15, 1, WH, 1);
}

export function renderResultBand(stage, {main, label = '', label2, spareHint, standing, color = RED}) {
  const group = K.g(stage, '결과 띠', 400, 604, 640, 132);
  group.style.pointerEvents = 'none';
  para(group, 8, 10, 640, 132, 36, '050a26', .7);
  para(group, 0, 0, 640, 132, 36, NV);
  para(group, 0, 0, 300, 132, 36, color);
  para(group, 268, 0, 56, 132, 36, YEL);
  K.t(group, main, 142, 68, /\d/.test(main) ? 78 : 56, 3, WH, 1);
  // A long pin list gets smaller letters, so it never runs into the rack picture.
  K.t(group, label, 348, 46, Math.max(13, Math.min(27, Math.floor(226 / Math.max(1, label.length)))), 3, WH);
  if (label2) K.t(group, label2, 340, 86, 14, 1, GR);
  else if (spareHint) K.t(group, '스페어에 도전하세요', 340, 86, 14, 1, GR);
  if (standing) rack(group, 492, 26, standing);
}

// -- 12: strike (design.js#12), red. 20: spare (design2.js#20), blue with the ball.
export function renderCelebration(stage, {spare, ballIndex = 4}) {
  if (spare) {
    cover(stage, .45);
    K.svg(stage, S(1440, 810,
      `<path d="M-720 370L2160 210V460L-720 620Z" fill="#${NV}"/><path d="M-720 386L2160 226V444L-720 604Z" fill="#${BLU}"/>` +
      `<path d="M-720 386L2160 226V240L-720 400ZM-720 590L2160 430V444L-720 604Z" fill="#${YEL}"/>` +
      burst(720, 415, 380, 215, 20, .74, NV) + burst(720, 415, 350, 192, 20, .74, YEL) +
      pin(1120, 350, .36, 40) + pin(1290, 430, .24, -24) + pin(330, 350, .24, -50)
    ), 0, 0, '스페어 그림');
    ball(stage, ballIndex, 130, 370, 150);
    K.t(stage, '스페어!', 724, 424, 112, 3, NV, 1, 1);
    K.t(stage, '스페어!', 720, 414, 112, 3, BLU, 1, 1);
    return;
  }
  const text = '스트라이크!';
  cover(stage, .45);
  K.svg(stage, S(1440, 810,
    `<path d="M-720 370L2160 210V460L-720 620Z" fill="#${NV}"/><path d="M-720 386L2160 226V444L-720 604Z" fill="#${RED}"/>` +
    `<path d="M-720 386L2160 226V240L-720 400ZM-720 590L2160 430V444L-720 604Z" fill="#${YEL}"/>` +
    burst(720, 415, 420, 235, 20, .74, NV) + burst(720, 415, 390, 212, 20, .74, YEL) +
    pin(250, 360, .36, -50) + pin(1200, 330, .36, 48) + pin(390, 560, .24, 70) +
    pin(1080, 560, .24, -65) + pin(130, 480, .22, 20) + pin(1330, 450, .22, -20)
  ), 0, 0, '스트라이크 그림');
  K.t(stage, text, 724, 424, 116, 3, NV, 1, 1);
  K.t(stage, text, 720, 414, 116, 3, RED, 1, 1);
}

// -- 13: key list (design.js#13) - over the paused scene, dimmed like screens 12/14.
const KEY_ROWS = [
  ['stand', '서는 위치', '레인에서 끌기', ['←', '→']],
  ['aim', '에임 스팟', '레인에서 끌기', ['Shift', '←', '→']],
  ['speed', '던지기', '버튼을 누르다가 떼기', ['Space']],
  ['back', '던지기 취소', '버튼 밖에서 떼기', ['Esc']],
  ['solo', '공 바꾸기', '오른쪽 위 공', ['Q']],
  ['lane', '레인 상태', '왼쪽 위 버튼', ['Tab']],
  ['menu', '잠시 멈춤', '왼쪽 위 버튼', ['Esc']]
];
export function renderKeyList(stage, {close, online}) {
  calm(stage, .55);
  const panel = K.g(stage, '조작법', 370, 130, 700, 536);
  cut(panel, 0, 0, 700, 536, NV, .98, 34);
  K.svg(panel, S(300, 58, `<path d="M0 0H300L270 58H0Z" fill="#${RED}"/>`), 0, 0, '제목 띠');
  K.t(panel, '조작법', 30, 30, 28, 3, WH);
  const closeBtn = K.g(panel, '닫기', 630, 12, 40, 40);
  ic(closeBtn, 'x', 6, 6, 26, WH, 3);
  action(closeBtn, '닫기', close);
  K.t(panel, '마우스', 230, 92, 16, 3, YEL);
  K.t(panel, '키보드', 462, 92, 16, 3, YEL);
  KEY_ROWS.forEach(([key, label, how, keys], i) => {
    const y = 134 + i * 54;
    para(panel, 24, y - 22, 652, 48, 12, WH, i % 2 ? .03 : .08);
    ic(panel, key, 46, y - 9, 22, YEL, 2.4);
    K.t(panel, label, 82, y + 2, 18, 3, WH);
    K.t(panel, how, 230, y + 2, 15, 0, 'dbe2ff');
    let x = 462;
    keys.forEach(k => {
      const w = k.length > 1 ? 68 : 36;
      rect(panel, x, y - 13, w, 33, '9aa6d6', 1, 7, '키 아래');
      rect(panel, x, y - 15, w, 30, WH, 1, 7, '키');
      K.t(panel, k, x + w / 2, y, 14, 1, NV, 1);
      x += w + 7;
    });
  });
  if (online) K.t(panel, '온라인 경기에서는 잠시 멈춰 있어도 상대의 시간 제한은 계속 흐릅니다.', 30, 498, 13, 1, YEL);
}

// -- 25: lane state (design2.js#25) - the player's own real oil grid, no line, spot or advice.
export function renderLaneState(stage, {oilUrl, left = false}) {
  cover(stage, .45);
  const g = K.g(stage, '레인 상태', 500, 74, 440, 610);
  cut(g, 0, 0, 440, 610, NV, .97, 30);
  K.svg(g, S(230, 58, `<path d="M0 0H230L200 58H0Z" fill="#${RED}"/>`), 0, 0, '제목 띠');
  K.t(g, '레인 상태', 26, 30, 26, 3, WH);
  const lane = K.g(g, '레인 그림', 36, 96, 190, 470);
  K.svg(lane, S(190, 470, `<path d="M0 0H14V470H0ZM176 0H190V470H176Z" fill="#05081f"/>`), 0, 0, '테두리');
  const img = document.createElement('img');
  img.setAttribute('aria-hidden', 'true');
  Object.assign(img.style, {position: 'absolute', left: '14px', top: '0', width: '162px', height: '470px', pointerEvents: 'none'});
  img.src = oilUrl;
  lane.appendChild(img);
  K.svg(lane, S(162, 470, `<g fill="#ffffff">${[[81, 60], [68, 44], [94, 44], [55, 28], [81, 28], [107, 28], [42, 12], [68, 12], [94, 12], [120, 12]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" stroke="#${NV}" stroke-width="1.5"/>`).join('')}</g><g fill="#${NV}"><path d="M81 330L87 350H75ZM60 344L66 364H54ZM102 344L108 364H96ZM39 358L45 378H33ZM123 358L129 378H117Z"/></g>`), 14, 0, '핀과 발자국');
  // Top to bottom like the lane itself; the arrow shows what the ball does there (mirrored for a left-hander).
  [['ff7a2f', '마른 바닥', '크게 휨', 118, 'M35 38C36 24 28 15 13 14M21 6L12 14L20 23'],
    ['ffd23f', '기름 적음', '조금 휨', 262, 'M27 38C28 28 26 20 20 13M18 23L19 12L29 15'],
    ['2fbf5b', '기름 많음', '곧게 미끄러짐', 420, 'M24 38V12M16 20L24 11L32 20']].forEach(([c, a, b, y, d]) => {
    K.svg(g, S(48, 48, `<rect width="48" height="48" rx="8" fill="#${c}"/><path d="${d}"${left ? ' transform="matrix(-1 0 0 1 48 0)"' : ''} stroke="#${NV}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`), 252, y, '색');
    K.t(g, a, 314, y + 14, 21, 3, WH);
    K.t(g, b, 314, y + 38, 14, 1, GR);
  });
}

// -- 14: pause (design.js#14) - a striped-header navy panel, 4 slanted buttons.
export function renderPause(stage, {resume, keys, settings, quit}) {
  calm(stage, .5);
  const panel = K.g(stage, '멈춤 판', 500, 170, 440, 470);
  K.svg(panel, S(440, 470, `<path d="M0 0H440V444L414 470H0Z" fill="#${NV}"/>`), 0, 0, '판');
  // stripes() draws past its own width on both sides on purpose (so the pattern never ends on a
  // sliver at the edge) and relies on its SVG viewport to crop that - K.svg otherwise leaves
  // overflow visible (bursts/pins/the logo need their bleed), so this one call clips explicitly.
  K.svg(panel, S(440, 100, stripes(440, 100, .5) + `<path d="M0 98H440" stroke="#${RED}" stroke-width="5"/>`), 0, 0, '줄무늬 머리').firstChild.style.overflow = 'hidden';
  K.t(panel, '잠시 멈춤', 220, 51, 38, 3, WH, 1);
  const items = [['계속하기', resume, RED], ['조작법', keys, BLU], ['설정', settings, BLU], ['처음 화면으로', quit, BLU]];
  items.forEach(([label, invoke, color], i) => action(btn(panel, 50, 130 + i * 80, 340, 62, label, color, 23), label, invoke, {index: i}));
}

// -- 15: end (design.js#15) - burst + big win text, a frame-by-frame table, 3 buttons. design.js's
// demo is fixed at 5 frames (step 72, box 78); 10-frame games shrink both by the same factor so the
// scoring strip still ends exactly where the total column starts, as it does in the approved demo.
export function renderEnd(stage, {rows, reason, restart, rechoose, rechooseLabel = '선수 고르기', titleScreen}) {
  K.svg(stage, S(700, 400, burst(330, 170, 330, 190, 20, .76, NV) + burst(330, 164, 304, 170, 20, .76, YEL)), 20, 16, '폭죽');
  K.t(stage, '승리!', 354, 186, 128, 3, NV, 1, 1);
  K.t(stage, '승리!', 350, 176, 128, 3, RED, 1, 1);
  if (reason) K.t(stage, reason, 48, 312, 16, 1, YEL);
  const table = K.g(stage, '점수표', 48, 340, 690, 220);
  cut(table, 0, 0, 690, 220, NV, .96, 26);
  const n = rows[0].marks.length, scale = n > 5 ? 5 / n : 1;
  const frameW = 72 * scale, boxW = 78 * scale, fs = Math.round(16 * scale), ts = Math.round(22 * scale);
  rows.forEach(({player, marks, perFrame, final, side, lead}, k) => {
    const y = 22 + k * 92, row = K.g(table, PP[player][1] + ' 줄', 18, y, 654, 84);
    photo(row, player, 0, 0, 92, 84, 16, lead ? 1 : .8);
    K.t(row, PP[player][1], 102, 42, 20, 3, WH, 0, lead ? 1 : .7);
    marks.forEach((mark, i) => {
      const x = 172 + i * frameW;
      para(row, x, 4, boxW, 76, 12, WH, lead ? .18 : .1);
      K.t(row, mark, x + boxW / 2 + 2 * scale, 24, fs, 1, lead ? YEL : GR, 1);
      K.t(row, String(perFrame[i] ?? ''), x + boxW / 2 - 2 * scale, 54, ts, 3, WH, 1, lead ? 1 : .7);
    });
    para(row, 538, 0, 116, 84, 16, side ? BLU : RED, 1, lead ? YEL : 0, 4);
    K.t(row, String(final), 596, 44, 46, 3, WH, 1);
  });
  [['다시 하기', restart, RED, 48, 250, 28], [rechooseLabel, rechoose, BLU, 300, 220, 22], ['처음 화면', titleScreen, BLU, 522, 216, 22]]
    .forEach(([label, invoke, color, x, w, fs2]) => action(btn(stage, x, 600, w, 72, label, color, fs2), label, invoke));
}
