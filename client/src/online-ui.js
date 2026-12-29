import {designParts} from '../../docs/plan/design/parts.js';
import {K, action, header} from './menus.js';

const {NV, BLU, RED, YEL, WH, GR, S, para, cut, burst, stripes, photo, btn, art} = designParts(K);
const CLOCK = 'M12 21A9 9 0 1 0 12 3A9 9 0 0 0 12 21M12 7V12L15 14';
const OFFLINE = 'M3 3L21 21M5 12C6.6 10.4 8.4 9.4 10.4 9.1M8.5 15.5C10.5 13.6 13.5 13.6 15.5 15.5M12 19V19.1M14.8 9.6C16.4 10.1 17.4 10.9 19 12';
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
function panel(stage, x, y, width, height, title, red) {
  const group = K.g(stage, title, x, y, width, height);
  K.svg(group, S(width + 8, height + 10, `<path d="M8 10H${width + 8}V${height - 16}L${width - 18} ${height + 10}H8Z" fill="#050a26" fill-opacity=".6"/><path d="M0 0H${width}V${height - 26}L${width - 26} ${height}H0Z" fill="#${NV}"/>`), 0, 0);
  const top = red ? `<rect width="${width}" height="84" fill="#${RED}"/>` : stripes(width, 84, .5);
  const heading = K.svg(group, S(width, 84, top + `<path d="M0 82H${width}" stroke="#${red ? YEL : RED}" stroke-width="5"/>`), 0, 0);
  heading.firstChild.style.overflow = 'hidden';
  K.t(group, title, width / 2, 43, 32, 3, WH, 1);
  return group;
}
function button(group, x, y, w, h, text, color, size, run) {
  return action(btn(group, x, y, w, h, text, color, size), text, run);
}
export function showClock(stage, {seconds, mine, scoreboardLeft}) {
  if (seconds > 5) {
    const group = K.g(stage, '남은 시간', Math.min(662, scoreboardLeft - 128), 24, 116, 48);
    para(group, 0, 0, 116, 48, 12, NV, .92, BLU, 2);
    symbol(group, CLOCK, 18, 13, 22, YEL, 2.4);
    K.t(group, seconds, 74, 25, 24, 3, WH, 1);
  } else {
    const center = Math.min(720, scoreboardLeft - 122);
    const group = K.g(stage, '남은 시간', center - 110, 14, 220, 190);
    K.svg(group, S(220, 190, burst(110, 95, 108, 92, 14, .74, NV) + burst(110, 95, 94, 79, 14, .74, YEL)), 0, 0);
    K.t(group, seconds, 110, 98, 84, 3, RED, 1);
    if (mine) {
      para(stage, center - 160, 206, 320, 44, 12, NV, .94);
      K.t(stage, '곧 자동으로 던집니다', center, 228, 17, 3, WH, 1);
    }
  }
}
export function showConnection(stage, seconds) {
  const own = seconds == null;
  const group = panel(stage, 420, 196, 600, 400, own ? '다시 연결하는 중' : '상대를 기다리는 중', true);
  K.svg(group, S(170, 150, burst(85, 75, 84, 72, 14, .74, YEL)), 215, 98);
  if (own) symbol(group, OFFLINE, 262, 134, 76, NV, 2.2);
  else K.t(group, seconds, 300, 176, 58, 3, NV, 1);
  K.t(group, own ? '인터넷 연결이 끊겼습니다' : '상대의 연결이 끊겼습니다', 300, 286, 24, 3, WH, 1);
  K.t(group, own ? '경기는 그대로 남아 있으니 잠시만 기다려 주세요' : '시간 안에 돌아오지 않으면 내가 이깁니다', 300, 326, 16, 1, GR, 1);
}
export function showClosedRoom(stage, reason, fresh, exit) {
  stage.replaceChildren();
  art(stage, 560);
  header(stage, '온라인 대결', -1, exit);
  const group = K.g(stage, '찢어진 초대장', 400, 150, 640, 380);
  K.svg(group, S(650, 390, `<path d="M10 14H640V390H10Z" fill="#050a26" fill-opacity=".6"/><path d="M0 0H630V376H0Z" fill="#ffffff"/><path d="M0 0H630V72H0Z" fill="#5b6796"/><path d="M352 0L330 40L358 84L336 112" stroke="#${NV}" stroke-width="7" stroke-linejoin="round"/>`), 0, 0);
  K.t(group, '초대장', 34, 36, 30, 3, WH);
  K.svg(group, S(460, 96, '<path d="M16 0H460L444 96H0Z" fill="#ffffff"/>'), 85, 112);
  K.t(group, roomReasons[reason], 315, 146, 40, 3, NV, 1);
  K.t(group, '친구에게 새 링크를 받거나 직접 방을 만들어 보세요', 315, 196, 17, 1, '5b6796', 1);
  button(group, 60, 276, 250, 64, '새 방 만들기', RED, 23, fresh);
  button(group, 322, 276, 250, 64, '처음 화면', BLU, 23, exit);
}
export function showForfeit(stage, {opponent, won, reason, fresh, exit}) {
  const title = won ? '기권승!' : '기권패';
  K.svg(stage, S(700, 400, burst(330, 170, 330, 190, 20, .76, NV) + burst(330, 164, 304, 170, 20, .76, YEL)), 20, 30);
  K.t(stage, title, 354, 202, 108, 3, NV, 1);
  K.t(stage, title, 350, 192, 108, 3, won ? RED : BLU, 1);
  const group = K.g(stage, '안내', 48, 372, 620, 110);
  cut(group, 0, 0, 620, 110, NV, .96, 22);
  if (opponent) photo(group, opponent.c, 16, 13, 92, 84, 16);
  K.t(group, endReasons[reason][won ? 0 : 1], 130, 40, 24, 3, WH);
  K.t(group, won ? '내 승리로 경기가 끝났습니다' : '상대의 승리로 경기가 끝났습니다', 128, 76, 15, 1, YEL);
  button(stage, 48, 520, 250, 72, '새 경기', RED, 28, fresh);
  button(stage, 300, 520, 220, 72, '처음 화면', BLU, 22, exit);
}
export function showRematch(stage, {players, me, wanted, refused, fresh, exit}) {
  const group = panel(stage, 380, 190, 680, 400, '한 판 더?', false);
  [me, 1 - me].forEach((index, side) => {
    const p = players[index], ready = wanted[index];
    const card = K.g(group, p.name, 60 + side * 300, 112, 260, 120);
    para(card, 0, 0, 260, 120, 22, BLU, .4, ready ? YEL : '3f63e0', ready ? 4 : 2);
    photo(card, p.c, 10, 8, 110, 104, 20);
    K.t(card, p.name, 126, 46, 18, 2, WH);
    K.t(card, ready ? '좋아요!' : '고르는 중', 126, 80, 16, 3, ready ? YEL : GR);
  });
  K.t(group, refused ? '상대가 경기를 나갔습니다' : '상대의 대답을 기다리고 있습니다', 340, 272, 17, 1, GR, 1);
  if (refused) {
    button(group, 68, 306, 260, 62, '새 경기', RED, 23, fresh);
    button(group, 352, 306, 260, 62, '처음 화면', BLU, 23, exit);
  } else button(group, 210, 306, 260, 62, '그만하기', BLU, 23, exit);
}
