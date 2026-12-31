// UI.16: the in-match HUD (scoreboard, ball plate, remaining pins, power gauge), ported from
// docs/plan/design/aim.js's score2/ball2/pins2/gauge2 - same approach as client/src/menus.js
// (owner's standard): real DOM built from docs/plan/design/parts.js's exact coordinates/colours,
// mounted once at 1440x810 and uniformly scaled like every other screen (client/src/ui.js#mountStage),
// instead of the old hand-tuned per-breakpoint CSS.
import {designParts} from '../../docs/plan/design/parts.js';
import {action} from './menus.js';
import {withPhoto, ballMaker} from './ball-icon.js';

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
    return item;
  },
  photo(parent, x, y, width, height, slant, id, color, opacity) {
    const item = place(parent, 'span', x, y, width, height);
    item.setAttribute('aria-hidden', 'true');
    Object.assign(item.style, {background: `#${color} url("/char/${id}_p.jpg") 50% ${height > 200 ? 50 : 20}% / cover`,
      opacity, clipPath: `polygon(${slant}px 0, 100% 0, ${width - slant}px 100%, 0 100%)`, pointerEvents: 'none'});
  }
};
const {NV, RED, YEL, WH, GR, S, para, cut, pin, ball: drawnBall, BL, photo} = designParts(K);
const ball = withPhoto(drawnBall);
const GC = {하드볼: '8b95b8', 우레탄: '35c9a5', 엔트리: '58c13f', 미드: '3a9cf0', 어퍼: '7f7cf5', 하이: 'c052f0'};
const HOT = ['ffd84a', 'ffc629', 'ffb020', 'ff9f1c', 'ff8a20', 'fb7428', 'f45c2c', 'ec442c', 'e8352b'];
// aim.js's own local helpers (not part of designParts - copied verbatim/adapted).
const sbox = (p, x, y, w, h, c, o, sc, sw) => K.svg(p, S(w, h, `<path d="M7 1H${w - 1}L${w - 7} ${h - 1}H1Z" fill="#${c}" fill-opacity="${o}" stroke="#${sc}" stroke-width="${sw}" stroke-linejoin="round"/>`), x, y, '칸');
const keyc = (g, x, y, q) => { const w = q.length > 1 ? 68 : 36; K.svg(g, S(w, 33, `<rect y="2" width="${w}" height="30" rx="7" fill="#9aa6d6"/><rect width="${w}" height="28" rx="7" fill="#dfe5fb"/><text x="${w / 2}" y="19" font-family="Gothic A1" font-weight="700" font-size="14" fill="#0b1440" text-anchor="middle">${q}</text>`), x, y, '키'); };

const RIGHT_EDGE = 1416; // aim.js#44: score2 at x=1070 width 346 -> right edge 1416; ball2 always ends there too.

// 35 (screens-10 job 4): two arrow keys on the floor until the player moves once, never again on
// this browser (game.js owns the one-time localStorage flag and the hud() gating).
export function renderFirstMove(stage) {
  const g = K.g(stage, '첫 판 안내', 0, 0, 1440, 810);
  g.style.pointerEvents = 'none';
  K.svg(g, S(1440, 810, `<defs><radialGradient id="fmv" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(1090 640) scale(260 130)"><stop offset="0" stop-color="#050a26" stop-opacity=".58"/><stop offset="1" stop-color="#050a26" stop-opacity="0"/></radialGradient></defs><rect width="1440" height="810" fill="url(#fmv)"/>`), 0, 0, '글자 뒤만 어둡게');
  K.t(g, '설 자리를 정해요', 1090, 618, 34, 3, WH, 1);
  let x = 1048;
  for (const q of ['←', '→']) { keyc(g, x, 650, q); x += 46; }
}

// S5.1 (screen 36): a deciding-moment band, top left, while aiming in the last two frames - only
// when it is actually true this throw (game.js#decidingLine tries every result with the real
// scoring code, never a score-gap guess). No background dim - it must not cover the lane/bowler.
export function renderClutchBand(stage, text) {
  const g = K.g(stage, '승부처 띠', 0, 136, 700, 104);
  g.style.pointerEvents = 'none';
  K.svg(g, S(724, 104, `<path d="M0 0H700L664 104H0Z" fill="#${YEL}"/><path d="M0 0H190L154 104H0Z" fill="#${RED}"/><path d="M700 0H724L688 104H664Z" fill="#${RED}"/>`), 0, 0, '띠');
  K.t(g, '승부처', 84, 53, 34, 3, WH, 1);
  K.t(g, text, 206, 53, 40, 3, NV);
}

// 44/45/46 score2: 346x98 at 5 frames, widens to the right (516x98) at 10 - never past the 1440
// reference width, and the ball plate (ballPlate2) keeps its own fixed position directly under it.
// turn: the row whose player is throwing gets the yellow frame.
export function scoreboard2(stage, rows, N, turn = 0) {
  const boxX = 126, pitch = 34, totalX = boxX + N * pitch + 4, totalW = 61, rowW = totalX + totalW + 3;
  const g = K.g(stage, '점수판', RIGHT_EDGE - rowW, 24, rowW, 98);
  g.id = 'mh-score';
  rows.forEach(([i, c, m, t, cur, T0, name], k) => {
    const r = K.g(g, k ? '상대' : '나', 0, k * 51, rowW, 47);
    para(r, 0, 0, rowW, 47, 12, NV, .94, k === turn ? YEL : '3f63e0', k === turn ? 3 : 1.5);
    photo(r, i, 3, 3, 52, 41, 11);
    K.t(r, name.replace(/^CPU /, ''), 60, 24, 14, 1, WH);
    Object.assign(r.lastElementChild.style, {maxWidth: '62px', overflow: 'hidden', textOverflow: 'ellipsis'});
    for (let f = 0; f < N; f++) {
      const on = f === cur;
      sbox(r, boxX + f * pitch, 5, 36, 37, on ? YEL : 'ffffff', on ? 1 : m[f] ? .14 : .05, on ? WH : '7f92d8', on ? 2 : 1.5);
      K.t(r, m[f] || (on ? '' : String(f + 1)), boxX + 18 + f * pitch, m[f] ? 14 : 24, m[f] ? 12 : 11, m[f] ? 2 : 1, on ? NV : WH, 1, m[f] || on ? 1 : .4);
      if (t[f] != null) K.t(r, String(t[f]), boxX + 17 + f * pitch, 31, 14, 3, on ? NV : WH, 1);
    }
    para(r, totalX, 3, totalW, 41, 11, c);
    K.t(r, String(T0), totalX + 30, 25, 25, 3, WH, 1);
  });
  return g;
}

// 44/45/46 ball2: the ball in play large, the next Q-cycle ball small with a key hint.
export function ballPlate2(stage, aIdx, bIdx, onSwitch) {
  const g = K.g(stage, '쓰는 공', RIGHT_EDGE - 324, 142, 324, 108);
  para(g, 6, 8, 324, 108, 22, '050a26', .6);
  para(g, 0, 0, 324, 108, 22, NV, .95, '3f63e0', 2);
  para(g, 2, 2, 28, 104, 21, GC[BL[aIdx][1].split(' ')[0]]);
  ball(g, aIdx, 34, 10, 84, 1);
  const letters = BL[aIdx][0], longName = letters.length > 5, fs = longName ? 18 : 25;
  const name = K.t(g, letters, 130, longName ? 49 : 47, fs, 3, WH);
  K.t(g, ballMaker[aIdx], 130, 20, 13, 1, YEL);
  Object.assign(name.style, {width: '112px', textAlign: 'left', whiteSpace: longName ? 'normal' : 'nowrap', wordBreak: 'keep-all', lineHeight: '20px', maxHeight: longName ? '40px' : '34px', overflow: 'hidden'});
  K.t(g, BL[aIdx][1], 130, longName ? 85 : 78, 13, 1, GR);
  K.svg(g, S(2, 70, '<path d="M1 0V70" stroke="#ffffff" stroke-opacity=".2" stroke-width="2"/>'), 246, 19, '선');
  ball(g, bIdx, 257, 10, 46);
  keyc(g, 257, 64, 'Q');
  return action(g, '공 바꾸기 (Q)', onSwitch, {id: 'mh-ball'});
}

const PIN_LAYOUT = [[90, 130], [67, 92], [113, 92], [44, 54], [90, 54], [136, 54], [21, 16], [67, 16], [113, 16], [159, 16]];
// 44/45/46 pins2: bottom left, the pins still standing - visible the whole time a human aims.
export function pinsPanel2(stage, downNumbers) {
  const g = K.g(stage, '남은 핀', 24, 548, 210, 226);
  g.id = 'mh-pins';
  cut(g, 0, 0, 210, 226, NV, .92, 20);
  K.t(g, '남은 핀', 20, 30, 18, 3, WH);
  K.t(g, String(10 - downNumbers.length), 190, 30, 26, 3, YEL, 2);
  let b = '';
  PIN_LAYOUT.forEach(([a, c], idx) => {
    const n = idx + 1, down = downNumbers.includes(n);
    b += down
      ? `<circle cx="${a}" cy="${c}" r="13" stroke="#ffffff" stroke-opacity=".3" stroke-width="2"/>`
      : `<circle cx="${a}" cy="${c}" r="15" fill="#ffffff"/><circle cx="${a}" cy="${c}" r="7" fill="#${RED}"/>`;
  });
  K.svg(g, S(180, 150, b), 15, 60, '핀 배치');
  return g;
}

// 44/45/46 gauge2: bottom centre power bar. Returns the 9 box <path> elements and the throw button
// so the caller can repaint the fill in place every tick while holding, without rebuilding the DOM
// (same reason the old drawGauge() never replaced #gauge's innerHTML mid-hold).
export function gauge2(stage, filled, holding, onDown, onUp, onLeave) {
  const g = K.g(stage, '던지기 막대', 390, 716, 660, 76);
  g.id = 'mh-gauge';
  para(g, 0, 0, 660, 76, 18, NV, .95, filled ? YEL : '3f63e0', filled ? 3 : 2);
  K.t(g, '약', 38, 38, 15, 1, GR, 1);
  const boxPaths = [];
  for (let i = 0; i < 9; i++) {
    const span = para(g, 54 + i * 44, 16, 50, 44, 12, i < filled ? HOT[i] : WH, i < filled ? 1 : .12, '7f92d8', 1.5, 1, (i + 1) + '칸');
    boxPaths.push(span.querySelector('path'));
  }
  K.t(g, '강', 470, 38, 15, 1, GR, 1);
  const bGroup = K.g(g, '던지기', 488, 0, 172, 76);
  para(bGroup, 0, 0, 172, 76, 18, filled ? 'b51f15' : RED, 1, filled ? YEL : WH, 3);
  K.svg(bGroup, S(30, 44, pin(15, 22, .062, 14, 0)), 26, 16, '핀');
  K.t(bGroup, '던지기', 103, 26, 24, 3, WH, 1);
  K.svg(bGroup, S(64, 16, '<rect x=".6" y=".6" width="62.8" height="14.8" rx="4" stroke="#ffffff" stroke-opacity=".5" stroke-width="1.2"/>'), 71, 46, 'Space');
  K.t(bGroup, 'Space', 103, 54, 11, 1, WH, 1, .8);
  const btn = action(bGroup, '던지기 (Space)', () => {}, {id: 'throwBtn'});
  btn.classList.toggle('on', holding);
  btn.onpointerdown = onDown; btn.onpointerup = onUp; btn.onpointerleave = onLeave;
  return {boxPaths, btn};
}
