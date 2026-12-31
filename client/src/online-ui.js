import {designParts} from '../../docs/plan/design/parts.js';
import {K, action, calm, shadeLeft} from './menus.js';
import {redButton} from './red-button.js';

const {NV, BLU, RED, YEL, WH, GR, S, para, burst, photo, btn, rect, fade} = designParts(K);
const CLOCK = 'M12 21A9 9 0 1 0 12 3A9 9 0 0 0 12 21M12 7V12L15 14';
export const roomReasons = {
  room_closed: '이미 끝난 방입니다',
  room_full: '방이 가득 찼습니다',
  room_not_found: '없는 방입니다'
};
const endReasons = {
  left: ['상대가 경기를 나갔습니다', '경기를 나가 기권했습니다'],
  timeout: ['상대가 돌아오지 않았습니다', '시간 안에 돌아오지 못했습니다'],
  missed: ['상대가 3번 연속 던지지 못했습니다', '3번 연속 던지지 못했습니다']
};

function symbol(stage, path, x, y, size, color, stroke) {
  K.svg(stage, S(size, size, `<path d="${path}" stroke="#${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`, '0 0 24 24'), x, y);
}
function button(group, x, y, w, h, text, color, size, run) {
  const height = h <= 68 ? 62 : 84;
  const item = K.g(group, '버튼 ' + text, x, y, w, height);
  redButton(item, w, text, true, {height, secondary: color === BLU});
  return action(item, text, run);
}
export function showClock(stage, {seconds, mine, scoreboardLeft}) {
  if (seconds > 5) {
    const group = K.g(stage, '남은 시간', Math.min(662, scoreboardLeft - 128), 24, 116, 48);
    para(group, 0, 0, 116, 48, 12, NV, .92, BLU, 2);
    symbol(group, CLOCK, 18, 13, 22, YEL, 2.4);
    K.t(group, seconds, 74, 25, 24, 3, WH, 1);
  } else {
    const center = Math.min(720, scoreboardLeft - 122);
    fade(stage, -1440, 0, 4320, 330, NV, .85, 0, 'v');
    K.t(stage, seconds, center, 150, 230, 3, YEL, 1);
    if (mine) K.t(stage, '곧 자동으로 던집니다', center, 280, 17, 3, WH, 1);
  }
}
export function showConnection(stage, seconds) {
  const own = seconds == null;
  shadeLeft(stage, 520, .72);
  if (own) {
    K.t(stage, '다시 연결하는 중', 72, 380, 72, 3, WH);
    K.t(stage, '인터넷 연결이 끊겼습니다. 경기는 그대로 남아 있으니 잠시만 기다려 주세요', 72, 440, 16, 1, GR);
    const d = K.g(stage, '기다림', 72, 480, 86, 20);
    [0, 1, 2].forEach(i => rect(d, i * 26, 0, 14, 14, WH, [1, .55, .25][i], 7));
  } else {
    K.t(stage, String(seconds), 72, 260, 160, 3, WH);
    K.t(stage, '상대의 연결이 끊겼습니다', 72, 380, 36, 3, YEL);
    K.t(stage, '상대를 기다리는 중 · 시간 안에 돌아오지 않으면 내가 이깁니다', 72, 420, 16, 1, GR);
  }
}
export function showClosedRoom(stage, reason, fresh, exit) {
  stage.replaceChildren();
  calm(stage, .5);
  const b = K.g(stage, '뒤로', 24, 18, 56, 46);
  para(b, 0, 0, 56, 46, 12, BLU);
  K.svg(b, S(22, 22, '<path d="M15 5L8 12L15 19" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'), 16, 12);
  action(b, '뒤로', exit, {id: 'closedBack'});
  K.t(stage, roomReasons[reason], 160, 350, 104, 3, WH);
  button(stage, 160, 470, 300, 80, '새 방', RED, 30, fresh);
  const link = K.g(stage, '처음 화면', 520, 486, 260, 48);
  K.t(link, '처음 화면', 0, 24, 28, 3, WH);
  action(link, '처음 화면', exit);
}
export function showForfeit(stage, {opponent, won, reason, fresh, exit}) {
  shadeLeft(stage, 520, .72);
  K.t(stage, won ? '기권승!' : '기권패', 58, 330, 150, 3, won ? YEL : WH, 0, 1);
  K.t(stage, endReasons[reason][won ? 0 : 1], 72, 430, 24, 3, WH);
  K.t(stage, won ? '내 승리로 경기가 끝났습니다' : '상대의 승리로 경기가 끝났습니다', 72, 466, 16, 1, GR);
  button(stage, 72, 560, 280, 76, '새 방', RED, 30, fresh);
  const link = K.g(stage, '처음 화면', 420, 574, 260, 48);
  K.t(link, '처음 화면', 0, 24, 28, 3, WH);
  action(link, '처음 화면', exit);
}
export function showRematch(stage, {players, me, wanted, refused, fresh, exit}) {
  calm(stage, .55);
  K.t(stage, '한 판 더?', 720, 190, 110, 3, WH, 1);
  [me, 1 - me].forEach((index, side) => {
    const p = players[index], ready = wanted[index], x = side ? 730 : 390;
    photo(stage, p.c, x, 300, 300, 280, 60, side ? .55 : 1);
    K.t(stage, p.name, x + 120, 628, 26, 2, WH, 1, side ? .6 : 1);
    if (ready) rect(stage, x + 0, 580, 240, 8, YEL);
    else if (!refused) { const d = K.g(stage, '기다림', x + 87, 648, 86, 20); [0, 1, 2].forEach(i => rect(d, i * 26, 0, 14, 14, WH, [1, .55, .25][i], 7)); }
  });
  if (refused) {
    K.t(stage, '상대가 경기를 나갔습니다', 720, 684, 17, 1, GR, 1);
    button(stage, 449, 706, 260, 62, '새 방', RED, 23, fresh);
    button(stage, 731, 706, 260, 62, '처음 화면', BLU, 23, exit);
  } else {
    K.t(stage, '상대의 대답을 기다리고 있습니다', 720, 684, 17, 1, GR, 1);
    const link = K.g(stage, '그만하기', 627, 720, 186, 48);
    K.t(link, '그만하기', 93, 24, 26, 3, GR, 1);
    action(link, '그만하기', exit);
  }
}
