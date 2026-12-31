import './login.css';
import './small-red-button.css';
import {headerHTML, icon, BLU, NV, RED, WH} from './ui.js';
import {redButton} from './red-button.js';

const unavailable = '지금은 온라인 대결을 할 수 없습니다.';
const roomErrors = {
  room_not_found: '초대장을 찾을 수 없습니다.',
  same_account: '같은 아이디로 양쪽 자리에 들어갈 수 없습니다.',
  room_full: '이미 두 사람이 들어간 방입니다.',
  bad_token: '이 계정으로 경기에 다시 들어갈 수 없습니다.',
  too_many_rooms: '잠시 후 다시 시도해 주세요.',
};
const errors = {
  bad_id: ['id', '영문 소문자와 숫자 4~12자를 입력해 주세요.'],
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

// clear-14's shade rule for login/sign-up/waiting: the live hall keeps its own colours on the left:
// solid navy from x 700, so the whole form (764 to 1224) stands on it.
function backdrop() {
  return coverSvg(`<defs><linearGradient id="loginFade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${NV}" stop-opacity="0"/><stop offset="1" stop-color="${NV}" stop-opacity="1"/>
    </linearGradient></defs>
    <rect x="440" y="-810" width="260" height="2430" fill="url(#loginFade)"/>
    <rect x="699" y="-810" width="3621" height="2430" fill="${NV}"/>`);
}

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
    ${svg(452, 60, para(452, 60, 12, '#eef2ff', 1, pw ? '#aeb9e6' : BLU, 3), 0, 18).replace('class="login-art"', 'class="login-art login-border"')}
    <input id="login-${name}" name="${name}" type="${pw ? 'password' : 'text'}"
      autocomplete="${pw ? (signup ? 'new-password' : 'current-password') : 'username'}"
      ${pw ? '' : 'autocapitalize="none" spellcheck="false"'} aria-describedby="login-${name}-error">
    ${!pw && signup ? '<span class="login-id-format" hidden>쓸 수 있어요</span>' : ''}
    ${pw ? '<span class="login-mask" aria-hidden="true"></span>' : ''}
    ${pw ? '<button class="login-reveal" type="button" aria-controls="login-password" aria-pressed="false">보기</button>' : ''}
    <p id="login-${name}-error" class="login-error" role="alert"></p>
  </div>`;
}

function standardizeButtons(root) {
  root.querySelectorAll('.login-button, .login-retry').forEach(button => {
    const width = parseInt(button.style.width, 10) || 236;
    const height = 62;
    const label = button.querySelector('span')?.textContent || button.textContent.trim();
    redButton(button, width, label, !button.disabled, {height});
    button.classList.remove('small-red-button');
    button.style.height = '62px';
  });
}

function auth(root, actions, signup = false, id = '') {
  root.innerHTML = `<section class="login-card" aria-label="${signup ? '회원가입' : '로그인'}">
    ${['로그인', '회원가입'].map((name, i) => {
      const active = Boolean(i) === signup;
      return `<button class="login-tab" type="button" data-signup="${i}" aria-pressed="${active}" style="left:${292 + i * 220}px">
        ${svg(232, 56, para(232, 56, 14, active ? RED : '#dfe5fb'))}<span>${name}</span>
      </button>`;
    }).join('')}
    <form novalidate>
      ${field('id', '아이디', 126, signup ? '영문 소문자와 숫자 4~12자' : '', signup)}
      ${field('password', '비밀번호', 258, signup ? '8자 이상' : '', signup)}
      <p id="login-form-error" class="login-error" role="alert"></p>
      ${button({id: 'login-submit', x: 292, y: 376, w: 452, h: 68, text: signup ? '가입하고 시작' : '로그인', color: RED, size: 28, submit: true})}
    </form>
    ${label(signup ? '비밀번호를 잊으면 직접 찾을 수 없으니 꼭 기억해 두세요' : '처음이면 위에서 회원가입을 눌러 주세요', 518, 476, 'login-note')}
  </section>`;
  standardizeButtons(root);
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

const waitDots = (x, y) => [0, 1, 2].map(i =>
  svg(14, 14, `<circle cx="7" cy="7" r="7" fill="${WH}" fill-opacity="${[1, .55, .25][i]}"/>`, x + i * 22, y)).join('');

function waiting(root, state, actions) {
  // Once the opponent has joined (waiting-start) the invite code is moot - show both names and
  // that the match is about to begin instead (no approved picture for this brief hand-off moment).
  if (state.opponentName) {
    root.innerHTML = `
      ${label('상대가 들어왔습니다', 764, 230, 'login-wait')}
      ${label(state.id, 764, 306, 'login-player-name')}
      ${label('VS', 764, 366, 'login-vs')}
      ${label(state.opponentName, 764, 426, 'login-player-name')}`;
    addLogout(root, state, actions, false);
    return;
  }
  const link = new URL('/r/' + state.code, location.href);
  root.innerHTML = `
    ${label('초대 코드', 764, 230, 'login-invite-label')}
    ${label(state.code, 764, 306, 'login-code left')}
    ${button({id: 'login-copy', x: 764, y: 398, w: 236, h: 60, text: '링크 복사', color: RED, size: 21})}
    ${label('상대를 기다리는 중', 764, 494, 'login-wait')}
    <span class="login-wait-dots" style="visibility:hidden">${waitDots(0, 487)}</span>
    <span class="login-copy-status" role="status"></span>`;
  const placeDots = () => {
    const text = root.querySelector('.login-wait'), dots = root.querySelector('.login-wait-dots');
    if (!text?.isConnected || !dots) return;
    const stage = root.closest('.stage'), bounds = stage.getBoundingClientRect();
    const x = (text.getBoundingClientRect().right - bounds.left) / (bounds.width / 1440) + 14;
    dots.querySelectorAll('svg').forEach((dot, i) => { dot.style.left = `${x + i * 22}px`; });
    dots.style.visibility = 'visible';
  };
  placeDots();
  void document.fonts.ready.then(placeDots);
  root.querySelector('#login-copy').setAttribute('aria-label', '링크 복사: ' + link.href);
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

function addLogout(root, state, actions, showId = true) {
  if (!state.id) return;
  if (showId) root.insertAdjacentHTML('beforeend', `<span class="login-text login-id">${state.id}</span>`);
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
  stage.innerHTML = `<section class="login-screen">${backdrop()}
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
    root.innerHTML = `<p class="login-status" role="status"></p>${state.status === 'error'
      ? '<button class="small-red-button login-retry" type="button"><span>다시 연결</span></button>' : ''}`;
    root.querySelector('.login-status').textContent = message;
    if (state.status === 'error') root.querySelector('.login-retry').onclick = actions.retry;
    addLogout(root, state, actions);
  }
  standardizeButtons(root);
}
