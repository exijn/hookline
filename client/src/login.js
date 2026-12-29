import './login.css';
import {ballSvg, headerHTML, icon, pinArtwork, BLU, NV, RED, WH, YEL} from './ui.js';

const unavailable = '지금은 온라인 대결을 할 수 없습니다.';
const roomErrors = {
  room_not_found: '초대장을 찾을 수 없습니다.',
  same_account: '같은 아이디로 양쪽 자리에 들어갈 수 없습니다.',
  room_full: '이미 두 사람이 들어간 방입니다.',
  bad_token: '이 계정으로 경기에 다시 들어갈 수 없습니다.',
  too_many_rooms: '잠시 후 다시 시도해 주세요.',
};
const errors = {
  bad_id: ['id', '영문자로 시작하는 영문자와 숫자 4~12자를 입력해 주세요.'],
  bad_password: ['password', '비밀번호는 8~64자로 입력해 주세요.'],
  invalid_credentials: ['password', '아이디 또는 비밀번호가 맞지 않습니다.'],
  id_taken: ['id', '이미 쓰는 아이디입니다.'],
  bad_origin: ['form', '게임 주소에서 다시 접속해 주세요.'],
  unavailable: ['form', unavailable],
};
const validId = /^[a-z][a-z0-9]{3,11}$/i;
const retry = ['form', '잠시 후 다시 시도해 주세요.'];

async function request(action, data) {
  const r = await fetch('/api/' + action, data === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)
  });
  return r.json();
}

export async function onlineAccount() {
  const result = await request('me').catch(() => null);
  if (result?.ok) return result.id;
  if (result?.error === 'login_required') return null;
  throw new Error(unavailable);
}

const pos = (x, y) => `left:${x}px;top:${y}px`;
const svg = (w, h, art, x = 0, y = 0) =>
  `<svg class="login-art" style="${pos(x, y)}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" aria-hidden="true">${art}</svg>`;
// The stage is 16:9; a full-background svg must also reach the sides (wide window) or top/bottom
// (tall) - same reasoning as client/src/match-screens.js#cover, but login's own 1440x810 art is a
// plain string template, not designParts(K), so it gets its own oversized wrapper instead.
const coverSvg = art =>
  `<svg class="login-art" style="left:-1440px;top:-810px" width="4320" height="2430" viewBox="0 0 4320 2430" fill="none" aria-hidden="true"><g transform="translate(1440 810)">${art}</g></svg>`;
const para = (w, h, s, c, opacity = 1, border = 'none', stroke = 0) =>
  `<path d="M${s} 1H${w - 1}L${w - s} ${h - 1}H1Z" fill="${c}" fill-opacity="${opacity}" stroke="${border}" stroke-width="${stroke}" stroke-linejoin="round"/>`;
const label = (s, x, y, cls = '') =>
  `<span class="login-text ${cls}" style="${pos(x, y)}">${s}</span>`;

function backdrop() {
  // Oversized (coverSvg) so the stripe/floor art still reaches the edges at wider-than-16:9 windows,
  // not just the plain blue/dark base fills - same owner complaint the full-width.patch fixed for
  // match-screens.js's covers.
  let stripes = '<rect x="-1440" y="-810" width="4320" height="2430" fill="#1537b4"/>';
  const colors = ['#1b45d0', '#10298c', '#d8382b'];
  for (let x = -2025, i = 0; x < 3465; x += 92, i++) {
    const w = i % 3 === 2 ? 14 : 46;
    stripes += `<path d="M${x + 405} 0h${w}L${x + w} 810H${x}Z" fill="${colors[i % 3]}"/>`;
  }
  return coverSvg(stripes + `<path d="M-1440 560H2880V2430H-1440Z" fill="#0a1036"/>
    <path d="M560 560H880L1230 810H210Z" fill="#d99a4e"/>
    <path d="M640 560H672L466 810H338ZM768 560H800L1102 810H974Z" fill="#c9873b"/>
    <path d="M544 560H560L210 810H150ZM880 560H896L1290 810H1230Z" fill="#05081f"/>
    <path d="M-1440 560H2880" stroke="${NV}" stroke-width="14"/>
    <path d="M-1440 569H2880" stroke="${RED}" stroke-width="5"/>`);
}

const headerArt = svg(1440, 84, `<path d="M0 0H1440V60H560L536 84H0Z" fill="${NV}" fill-opacity=".9"/>
  <path d="M0 82H536L560 58H1440" stroke="${RED}" stroke-width="4"/>`);
const cardArt = svg(790, 512, `<path d="M10 14H790V512H40L10 482Z" fill="#050a26" fill-opacity=".6"/>
  <path d="M0 0H780V498H30L0 468Z" fill="${WH}"/>
  <path d="M0 0H250V498H30L0 468Z" fill="${BLU}"/>
  <path d="M40 0H100L0 170V68ZM170 0H230L0 392V290ZM250 86V188L68 498H30L14 486Z" fill="#10298c"/>
  <path d="M250 0H258V498H250Z" fill="${YEL}"/>
  ${pinArtwork(82, 250, .42, -16)}${pinArtwork(178, 262, .36, 18)}`);

function button({id, x, y, w, h, text, color, size, submit = false}) {
  const light = submit ? svg(w - 24, h * .42, para(w - 24, h * .42, 8, WH, .14), 12, 4) : '';
  return `<button id="${id}" class="login-button" type="${submit ? 'submit' : 'button'}"
      style="${pos(x, y)};width:${w}px;height:${h}px;font-size:${size}px">
    ${svg(w, h, para(w, h, 16, '#050a26', .7), 4, 6)}
    ${svg(w, h, para(w, h, 16, color))}${light}
    <span>${text}</span>${submit ? icon('next', 22, WH, 3) : ''}
  </button>`;
}

function field(name, text, y, hint, signup) {
  const pw = name === 'password';
  return `<div class="login-field ${pw ? 'login-password' : ''}" style="top:${y}px">
    <label for="login-${name}">${text}</label>
    ${hint ? label(hint, 440, 0, 'login-hint') : ''}
    ${svg(452, 60, para(452, 60, 12, '#eef2ff', 1, pw ? '#aeb9e6' : BLU, 3), 0, 18)}
    <input id="login-${name}" name="${name}" type="${pw ? 'password' : 'text'}"
      autocomplete="${pw ? (signup ? 'new-password' : 'current-password') : 'username'}"
      ${pw ? '' : 'autocapitalize="none" spellcheck="false"'} aria-describedby="login-${name}-error">
    ${!pw && signup ? '<span class="login-id-format" hidden>쓸 수 있어요</span>' : ''}
    ${pw ? '<span class="login-mask" aria-hidden="true"></span>' : ''}
    ${pw ? '<button class="login-reveal" type="button" aria-controls="login-password" aria-pressed="false">보기</button>' : ''}
    <p id="login-${name}-error" class="login-error" role="alert"></p>
  </div>`;
}

function auth(root, actions, signup = false, id = '') {
  root.innerHTML = `<section class="login-card" aria-label="선수 카드">
    ${cardArt}<div class="login-ball">${ballSvg(4, 104)}</div>${label('선수 카드', 125, 60, 'login-display')}
    ${['로그인', '회원가입'].map((name, i) => {
      const active = Boolean(i) === signup;
      return `<button class="login-tab" type="button" data-signup="${i}" aria-pressed="${active}" style="left:${292 + i * 220}px">
        ${svg(232, 56, para(232, 56, 14, active ? RED : '#dfe5fb'))}<span>${name}</span>
      </button>`;
    }).join('')}
    <form novalidate>
      ${field('id', '아이디', 126, signup ? '영문 소문자와 숫자 4~12자' : '', signup)}
      ${field('password', '비밀번호', 242, signup ? '8자 이상' : '', signup)}
      <p id="login-form-error" class="login-error" role="alert"></p>
      ${button({id: 'login-submit', x: 292, y: 360, w: 452, h: 68, text: signup ? '가입하고 시작' : '로그인', color: RED, size: 28, submit: true})}
    </form>
    ${label(signup ? '비밀번호를 잊으면 직접 찾을 수 없으니 꼭 기억해 두세요' : '처음이면 위에서 회원가입을 눌러 주세요', 518, 460, 'login-note')}
  </section>`;
  const form = root.querySelector('form');
  const username = form.elements.id, password = form.elements.password;
  username.value = id;
  const format = form.querySelector('.login-id-format');
  if (format) {
    const updateFormat = () => { format.hidden = !validId.test(username.value); };
    username.addEventListener('input', updateFormat);
    updateFormat();
  }
  const tabs = [...root.querySelectorAll('[data-signup]')];
  for (const tab of tabs) tab.onclick = () => {
    if (Boolean(+tab.dataset.signup) !== signup) auth(root, actions, !signup, username.value);
  };
  const mask = form.querySelector('.login-mask');
  const updateMask = () => { mask.textContent = '●'.repeat(Math.min(password.value.length, 64)); };
  password.addEventListener('input', updateMask);
  password.addEventListener('blur', updateMask);
  const reveal = form.querySelector('.login-reveal');
  reveal.onclick = () => {
    const visible = password.type === 'password';
    password.type = visible ? 'text' : 'password';
    reveal.setAttribute('aria-pressed', String(visible));
    reveal.textContent = visible ? '숨기기' : '보기';
  };
  const submit = form.querySelector('#login-submit');
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    for (const input of [username, password]) input.removeAttribute('aria-invalid');
    for (const error of form.querySelectorAll('.login-error')) error.textContent = '';
    function showError([field, message]) {
      form.querySelector('#login-' + field + '-error').textContent = message;
      if (field !== 'form') form.elements[field].setAttribute('aria-invalid', 'true');
      if (field === 'id' && format) format.hidden = true;
    }
    if (signup && !validId.test(username.value)) return showError(errors.bad_id);
    const length = password.value.normalize('NFC').length;
    if (signup && (length < 8 || length > 64)) return showError(errors.bad_password);
    submit.disabled = true;
    for (const tab of tabs) tab.disabled = true;
    try {
      const result = await request(signup ? 'signup' : 'login', {id: username.value, password: password.value});
      if (!form.isConnected) return;
      if (result.ok) actions.retry();
      else showError(errors[result.error] || retry);
    } catch {
      if (form.isConnected) showError(retry);
    } finally {
      submit.disabled = false;
      for (const tab of tabs) tab.disabled = false;
    }
  };
}

const ticketArt = svg(640, 412, `<path d="M10 14H640V226A22 22 0 0 0 640 270V412H10V270A22 22 0 0 0 10 226Z" fill="#050a26" fill-opacity=".6"/>
  <path d="M0 0H630V212A22 22 0 0 0 630 256V398H0V256A22 22 0 0 0 0 212Z" fill="${WH}"/>
  <path d="M0 0H630V72H0Z" fill="${RED}"/>
  <path d="M34 234H596" stroke="${NV}" stroke-opacity=".35" stroke-width="3" stroke-dasharray="10 9"/>
  ${pinArtwork(560, 38, .09, 18, 0)}${pinArtwork(590, 38, .09, -14, 0)}`);

function seat(x, name, photo, ready) {
  return `<div class="login-seat" style="left:${x}px">
    ${svg(304, 96, para(304, 96, 20, NV, .95, ready ? YEL : '#3f63e0', 3))}
    ${ready ? `<img src="/char/${photo}_p.jpg" alt="">` : svg(100, 84, para(100, 84, 18, BLU, .35), 8, 6) + label('?', 58, 49, 'login-question')}
    ${label('', 124, 36, 'login-seat-name' + (name ? '' : ' empty'))}
    ${label(ready ? '준비 끝' : '기다리는 중', 120, 66, 'login-seat-state' + (ready ? ' ready' : ''))}
  </div>`;
}

function waiting(root, state, actions) {
  const link = new URL('/r/' + state.code, location.href);
  root.innerHTML = `<div class="login-ticket">
    ${ticketArt}${label('초대장', 34, 36, 'login-display left')}
    ${[...state.code].map((c, i) => svg(126, 112, para(126, 112, 18, NV), 86 + i * 114, 96) + label(c, 149 + i * 114, 153, 'login-code')).join('')}
    ${label('이 링크를 친구에게 보내 주세요', 315, 282, 'login-invite-help')}
    ${svg(390, 56, para(390, 56, 14, '#e6ebff'), 60, 308)}
    ${label('', 84, 336, 'login-link')}
    ${button({id: 'login-copy', x: 444, y: 308, w: 128, h: 56, text: '복사', color: BLU, size: 21})}
    <span class="login-copy-status" role="status"></span>
  </div>
  ${seat(410, state.id, state.photo, true)}
  ${seat(726, state.opponentName, state.photo, false)}`;
  const ids = root.querySelectorAll('.login-seat-name');
  ids[0].textContent = state.id;
  ids[1].textContent = state.opponentName || '상대';
  root.querySelector('.login-link').textContent = link.host + link.pathname;
  const status = root.querySelector('.login-copy-status');
  root.querySelector('#login-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(link.href);
      status.textContent = '복사했습니다.';
    } catch {
      status.textContent = '링크를 선택해 복사해 주세요.';
    }
  };
  addLogout(root, state, actions);
}

function addLogout(root, state, actions) {
  if (!state.id) return;
  const logout = document.createElement('button');
  logout.className = 'login-logout';
  logout.textContent = '로그아웃';
  root.append(logout);
  logout.onclick = async () => {
    logout.disabled = true;
    try {
      if (!(await request('logout', {})).ok) throw new Error(unavailable);
      actions.logout();
    } catch {
      if (!logout.isConnected) return;
      logout.disabled = false;
      let error = root.querySelector('.login-logout-error');
      if (!error) {
        error = document.createElement('p');
        error.className = 'login-logout-error';
        error.setAttribute('role', 'alert');
        root.append(error);
      }
      error.textContent = retry[1];
    }
  };
}

export function renderOnline(stage, state, actions) {
  stage.innerHTML = `<section class="login-screen">${backdrop()}${headerArt}
    ${headerHTML({title: '온라인 대결', backId: 'login-back'})}<div class="login-content"></div></section>`;
  const back = stage.querySelector('#login-back');
  back.insertAdjacentHTML('afterbegin', svg(56, 46, para(56, 46, 12, BLU)));
  back.onclick = actions.back;
  const root = stage.querySelector('.login-content');
  if (state.status === 'login') auth(root, actions);
  else if (state.code && ['created-waiting', 'waiting-start'].includes(state.status)) waiting(root, state, actions);
  else {
    const message = state.status === 'error' ? (roomErrors[state.error] || state.error)
      : state.status === 'joining' ? '방에 참가하는 중...' : '연결하는 중...';
    root.innerHTML = '<p class="login-status" role="status"></p>';
    root.querySelector('.login-status').textContent = message;
    addLogout(root, state, actions);
  }
}
