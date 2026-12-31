// UI.4: result band, strike/spare celebration, key list, pause, end (screens 10, 12, 13, 14, 15).
// Same approach as client/src/menus.js (owner's standard, feature/menus): real DOM painted from
// docs/plan/design/parts.js's exact coordinates/colours, never hand-rolled CSS shapes.
import {designParts} from '../../docs/plan/design/parts.js';
import {calm, shadeLeft, keyName} from './menus.js';
import * as Sound from './audio.js';
import {redButton} from './red-button.js';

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
const {NV, BLU, RED, YEL, WH, GR, S, para, cut, pin, burst, stripes, ic, ball, PP, photo, btn, rack, rect, fade, slash} = designParts(K);
// The stage is 16:9; the dark cover must also fill the sides (wide window) or top and bottom (tall).
const cover = (stage, a) => rect(stage, -1440, -810, 4320, 2430, '000', a);

function action(group, label, invoke, {id, index, pressed, disabled} = {}) {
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

// S5.4 (screen 39): the current stage number (1-based), top left, in place of the normal scoreboard
// - spare-challenge attempts have no frames to score.
export function renderSpareStage(stage, n, all, left, tries) {
  K.t(stage, '스페어 연습', 72, 104, 22, 3, YEL);
  K.t(stage, `${n} / ${all}`, 72, 152, 56, 3, WH);
  for (let i = 0; i < tries; i++) rect(stage, 74 + i * 26, 196, 16, 16, i < left ? YEL : WH, i < left ? 1 : .25, 8);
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
    keys.forEach(k => { x += keyName(panel, x, y, k) + 7; });
  });
  if (online) K.t(panel, '온라인 경기에서는 잠시 멈춰 있어도 상대의 시간 제한은 계속 흐릅니다.', 30, 498, 13, 1, YEL);
}

// -- 25: lane state (design2.js#25) - the player's own real oil grid, no line, spot or advice.
// UI.28: the three dry/oiled/wet explanation rows (arrows and coloured squares) are gone - only the
// coloured lane itself remains - and today's pattern name sits under the title instead, so the plate
// narrows to just the lane graphic's own width.
export function renderLaneState(stage, {oilUrl, patternLabel}) {
  cover(stage, .45);
  const g = K.g(stage, '레인 상태', 500, 74, 262, 610);
  cut(g, 0, 0, 262, 610, NV, .97, 30);
  K.svg(g, S(230, 58, `<path d="M0 0H230L200 58H0Z" fill="#${RED}"/>`), 0, 0, '제목 띠');
  K.t(g, '레인 상태', 26, 30, 26, 3, WH);
  if (patternLabel) {
    const words = patternLabel.split(' ');
    let lines = [patternLabel];
    if (fitLabelSize(patternLabel, 220, 21, 18) === 18 && words.length > 1) {
      const breaks = words.slice(1).map((_, i) => i + 1);
      const at = breaks.reduce((best, n) =>
        Math.max(words.slice(0, n).join(' ').length, words.slice(n).join(' ').length) <
        Math.max(words.slice(0, best).join(' ').length, words.slice(best).join(' ').length) ? n : best, 1);
      lines = [words.slice(0, at).join(' '), words.slice(at).join(' ')];
    }
    lines.forEach((line, i) => K.t(g, line, 26, 72 + i * 25, fitLabelSize(line, 220, 21, 16), 1, WH, 0, 1));
  }
  const lane = K.g(g, '레인 그림', 36, 118, 190, 470);
  K.svg(lane, S(190, 470, `<path d="M0 0H14V470H0ZM176 0H190V470H176Z" fill="#05081f"/>`), 0, 0, '테두리');
  const img = document.createElement('img');
  img.setAttribute('aria-hidden', 'true');
  Object.assign(img.style, {position: 'absolute', left: '14px', top: '0', width: '162px', height: '470px', pointerEvents: 'none'});
  img.src = oilUrl;
  lane.appendChild(img);
  K.svg(lane, S(162, 470, `<g fill="#ffffff">${[[81, 60], [68, 44], [94, 44], [55, 28], [81, 28], [107, 28], [42, 12], [68, 12], [94, 12], [120, 12]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" stroke="#${NV}" stroke-width="1.5"/>`).join('')}</g><g fill="#${NV}"><path d="M81 330L87 350H75ZM60 344L66 364H54ZM102 344L108 364H96ZM39 358L45 378H33ZM123 358L129 378H117Z"/></g>`), 14, 0, '핀과 발자국');
}

// -- 24: oil notice (design2.js#24) - the drawn pattern's real name and length class, shown once at
// match start; "the numbers are samples" (UI.md#more-screens) so the oil graphic is the player's
// own actual fresh grid (same renderer as screen 25), never an invented picture.
let measureCtx;
function fitLabelSize(text, maxWidth, maxSize = 48, minSize = 16) {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  let size = maxSize;
  for (; size > minSize; size--) {
    measureCtx.font = `900 ${size}px "Black Han Sans"`;
    if (measureCtx.measureText(text).width <= maxWidth) break;
  }
  return size;
}
export function renderOilNotice(stage, {label, lengthClass, oilUrl, close}) {
  cover(stage, .35);
  const g = K.g(stage, '레인 안내', 330, 236, 780, 250);
  para(g, 10, 12, 780, 250, 60, '050a26', .7);
  para(g, 0, 0, 780, 250, 60, NV, .97, YEL, 5);
  para(g, 0, 0, 250, 250, 60, BLU);
  // UI.28: no timer - the player closes this himself (X or Enter); Esc still opens pause instead.
  const x = K.g(g, '닫기', 726, 14, 40, 40);
  ic(x, 'x', 9, 9, 22, WH, 2.6);
  action(x, '닫기', close, {id: 'oilNoticeClose'});
  const img = document.createElement('img');
  img.setAttribute('aria-hidden', 'true');
  Object.assign(img.style, {position: 'absolute', left: '83px', top: '31px', width: '90px', height: '188px', pointerEvents: 'none'});
  img.src = oilUrl;
  g.append(img);
  K.svg(g, S(92, 190, '<rect x="1" y="1" width="90" height="188" fill="none" stroke="#ffffff" stroke-width="3"/>'), 82, 30, '테두리');
  K.t(g, '오늘의 레인', 290, 52, 18, 3, YEL);
  // Real pattern names vary a lot in length ("Kegel Route 66" to "USBC Women's Open Championships
  // 2026") - measured against the real font (not a char-count guess) so even the longest name
  // never runs past the plate; all ten checked at 1280x720/1440x731/1600x900/1920x1080.
  K.t(g, label, 286, 102, fitLabelSize(label, 450), 3, WH);
  K.t(g, '기름 길이', 280, 162, 16, 1, GR);
  ['짧게', '보통', '길게'].forEach((s, i) => {
    para(g, 366 + i * 106, 142, 112, 40, 11, i === lengthClass ? YEL : WH, i === lengthClass ? 1 : .13);
    K.t(g, s, 422 + i * 106, 163, 17, 3, i === lengthClass ? NV : WH, 1, i === lengthClass ? 1 : .6);
  });
  K.t(g, '던질 때마다 기름이 조금씩 바뀝니다', 268, 212, 14, 1, GR);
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
  const items = [['계속하기', resume, RED], ['조작법', keys, BLU], ['설정', settings, BLU], ['처음 화면', quit, BLU]];
  items.forEach(([label, invoke, color], i) => {
    const group = K.g(panel, '버튼 ' + label, 50, 130 + i * 80, 340, 62);
    redButton(group, 340, label, true, {height: 62, secondary: color === BLU});
    action(group, label, invoke, {index: i});
  });
}

// -- 15: end (hookline-screens-10/code/design4.js#15) - the live winner's 3D model behind a shaded
// headline and two full-width score rows, winner on top and larger. The clear-14 shade rule applies
// (calm()/shadeLeft only, no veil over the whole picture): the headline gets a narrow left shade,
// the rows carry their own colour wash so nothing else darkens the live hall.
// design4.js's row() is fixed at 5 frames (step 128); 10-frame games shrink the step by the same
// factor so the scoring strip still ends exactly where the total column starts.
// fromTotal (job 2/3's screen 34, the scoreboard cut): when given and lower than total, the total
// counts up from there with a soft click every few steps instead of just appearing, then a hit.
function scoreRow(stage, who, color, y, h, marks, perFrame, total, lead, fromTotal) {
  const n = marks.length, scale = n > 5 ? 5 / n : 1, q = h * .24, o = v => 1440 + v;
  const row = K.g(stage, PP[who][1] + ' 줄', -1440, y, 4320, h);
  rect(row, 0, 0, 4320, h, NV, lead ? .94 : .86);
  rect(row, 0, 0, o(0) + 1, h, color); // the colour reaches the window edge
  fade(row, o(0), 0, 1000, h, color, 1, 0, 'h');
  photo(row, who, o(lead ? 36 : 52), 0, lead ? 230 : 150, h, q);
  K.t(row, PP[who][1], o(lead ? 292 : 226), h / 2 + 2, lead ? h * .24 : 36, 3, WH);
  const x0 = o(520), step = 128 * scale;
  marks.forEach((mark, i) => {
    const cx = x0 + i * step + step / 2;
    if (i) slash(row, x0 + i * step, h * .2, h * .6, .22);
    if (!mark) return;
    K.t(row, mark, cx, h * .31, (lead ? h * .12 : 20) * scale, 3, lead ? YEL : GR, 1);
    K.t(row, String(perFrame[i] ?? ''), cx, h * .63, (lead ? h * .24 : 40) * scale, 3, WH, 1, lead ? 1 : .8);
  });
  K.t(row, String(total), o(1384), h / 2 + 4, lead ? h * .68 : 92, 3, WH, 2, lead ? 1 : .85);
  if (fromTotal != null && fromTotal < total) {
    const totalEl = row.lastElementChild;
    totalEl.textContent = fromTotal;
    let n2 = fromTotal;
    setTimeout(function step() {
      n2++; totalEl.textContent = n2;
      if (n2 % 3 === 0) Sound.uiClick();
      if (n2 < total) setTimeout(step, 26); else Sound.uiHit();
    }, 420);
  }
  return row;
}
// -- 34: scoreboard cut (hookline-screens-10 job 4, S3.2) - only on a lead change, before the last
// frame, 1.6s, any key skips it (game.js wires the skip and the auto-close timer). Rows slide in
// (340ms, staggered) over the live scene, the new leader's total counts up (scoreRow's fromTotal).
const motionOk = !matchMedia('(prefers-reduced-motion: reduce)').matches;
export function renderScoreCut(stage, {rows, fromTotal}) {
  rect(stage, -1440, -810, 4320, 2430, '05070c', .55);
  const ordered = [...rows].sort((a, b) => (b.lead ? 1 : 0) - (a.lead ? 1 : 0));
  const slots = [[178, 248], [432, 150]];
  ordered.forEach(({player, marks, perFrame, final, side, lead}, k) => {
    const row = scoreRow(stage, player, side ? BLU : RED, slots[k][0], slots[k][1], marks, perFrame, final, lead, lead ? fromTotal : null);
    if (motionOk) row.animate([{transform: `translateX(${k ? 1440 : -1440}px)`}, {transform: 'none'}],
      {duration: 340, delay: k * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards'});
  });
}
function textLink(stage, label, x, y, run) {
  const g = K.g(stage, label, x, y - 24, 260, 48);
  K.t(g, label, 0, 24, 28, 3, WH);
  return action(g, label, run);
}
export function renderEnd(stage, {rows, won = true, solo = false, reason, restart, rechoose, rechooseLabel = '선수 고르기', titleScreen, bestShot, ballResults}) {
  shadeLeft(stage, 520, .72);
  K.t(stage, solo ? '경기 끝' : won ? '승리!' : '패배', 58, 206, 150, 3, won ? YEL : WH, 0, 1);
  if (reason) K.t(stage, reason, 60, 272, 16, 1, WH);
  const ordered = [...rows].sort((a, b) => (b.lead ? 1 : 0) - (a.lead ? 1 : 0));
  const slots = ordered.length > 1 ? [[372, 170], [546, 110]] : [[430, 170]];
  ordered.forEach(({player, marks, perFrame, final, side, lead}, k) => {
    scoreRow(stage, player, side ? BLU : RED, slots[k][0], slots[k][1], marks, perFrame, final, lead);
  });
  // S6.1 (MODES.md#later): small and calm, this screen only - one quiet line, never louder than
  // the score rows above it. One line (not two) so it never crowds the narrower two-player gap.
  const recap = [bestShot && `베스트 샷: ${bestShot}`, ballResults].filter(Boolean).join(' · ');
  if (recap) K.t(stage, recap, 58, ordered.length > 1 ? 678 : 628, 14, 1, WH, 0, .7);
  const again = K.g(stage, '버튼 다시 하기', 72, 700, 280, 84);
  redButton(again, 280, '다시 하기');
  action(again, '다시 하기', restart, {id: 's2restart'});
  textLink(stage, rechooseLabel, 420, 738, rechoose);
  textLink(stage, '처음 화면', 640, 738, titleScreen);
}
