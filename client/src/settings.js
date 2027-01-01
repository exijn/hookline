import './settings.css';
import './small-red-button.css';
import {getVolumes, setVolume, unlock} from './audio.js';
import {calm} from './menus.js';
import {redButton} from './red-button.js';

const qualityNames = ['낮음', '보통', '높음'];
let serial = 0;
const button = (text, className, click) => {
  const element = document.createElement('button');
  element.type = 'button'; element.className = className; element.textContent = text;
  const size = className.includes('settings-close') ? 260 : className.includes('settings-logout') ? 170 : 240;
  if (/(settings-close|settings-logout|settings-cancel|settings-delete)/.test(className)) {
    redButton(element, size, text, true, {height: 62, secondary: className.includes('settings-cancel')});
    element.classList.remove('small-red-button');
    element.style.width = `${size}px`; element.style.height = '62px';
  }
  element.onclick = click;
  return element;
};

export function renderSettings(stage, {quality, setQuality, close, logout}) {
  const current = ++serial;
  stage.replaceChildren();
  calm(stage, .4);
  const panel = document.createElement('section'); panel.className = 'settings-panel';
  panel.setAttribute('aria-label', '설정'); stage.append(panel);
  const back = button('←', 'settings-back', close);
  back.setAttribute('aria-label', '뒤로'); panel.append(back);
  const title = document.createElement('h2'); title.textContent = '설정'; panel.append(title);
  const graphics = document.createElement('div'); graphics.className = 'settings-graphics'; panel.append(graphics);
  const label = document.createElement('strong'); label.textContent = '그래픽'; graphics.append(label);
  const choices = document.createElement('div'); choices.className = 'settings-choices'; graphics.append(choices);
  qualityNames.forEach((name, value) => {
    const choice = button(name, 'settings-choice', () => {
      setQuality(value);
      try { localStorage.setItem('hookline-quality', String(value)); } catch {}
      choices.querySelectorAll('button').forEach((item, index) => item.setAttribute('aria-pressed', index === value));
    });
    choice.setAttribute('aria-pressed', value === quality);
    choices.append(choice);
  });
  const levels = document.createElement('div'); levels.className = 'settings-levels'; panel.append(levels);
  for (const [kind, name] of [['effects', '효과음'], ['music', '음악']]) {
    const row = document.createElement('div'); row.className = 'settings-level';
    const title = document.createElement('strong'); title.textContent = name;
    const control = document.createElement('div'); control.className = 'settings-volume';
    const down = button('‹', 'settings-volume-arrow', () => change(-1)); down.setAttribute('aria-label', `${name} 줄이기`);
    const up = button('›', 'settings-volume-arrow', () => change(1)); up.setAttribute('aria-label', `${name} 올리기`);
    const track = document.createElement('div'); track.className = 'settings-volume-track';
    const steps = Array.from({length: 10}, () => { const step = document.createElement('span'); track.append(step); return step; });
    const slider = document.createElement('input'); slider.type = 'range'; slider.min = '0'; slider.max = '10'; slider.step = '1';
    slider.value = String(getVolumes()[kind]); slider.setAttribute('aria-label', `${name} 음량`);
    const number = document.createElement('output'); number.textContent = slider.value;
    const paint = () => steps.forEach((step, i) => step.classList.toggle('on', i < Number(slider.value)));
    const change = direction => { slider.value = String(Math.max(0, Math.min(10, Number(slider.value) + direction))); slider.dispatchEvent(new Event('input', {bubbles: true})); };
    slider.oninput = () => { unlock(); setVolume(kind, slider.value); number.textContent = slider.value; paint(); };
    paint(); track.append(slider); control.append(down, track, up, number);
    row.append(title, control); levels.append(row);
  }
  const account = document.createElement('div'); account.className = 'settings-account'; account.hidden = true; panel.append(account);
  const closeButton = button('닫기', 'settings-close small-red-button', close);
  panel.append(closeButton);
  fetch('/api/me', {cache: 'no-store'}).then(async response => {
    if (response.status === 401) return null;
    if (!response.ok) throw Error('계정 정보를 불러올 수 없습니다.');
    return response.json();
  }).then(data => {
    if (current !== serial || !panel.isConnected || !data?.ok) return;
    account.hidden = false;
    account.innerHTML = '<div class="settings-account-title">온라인 아이디</div>';
    const id = document.createElement('strong'); id.textContent = data.id; account.append(id);
    const record = document.createElement('p');
    record.textContent = `${data.record.wins}승 ${data.record.losses}패 · 최고 점수 ${data.record.best}`;
    account.append(record);
    account.append(button('로그아웃', 'settings-logout', async () => {
      const response = await fetch('/api/logout', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
      if (!response.ok) { error.textContent = '로그아웃할 수 없습니다.'; return; }
      logout(); close();
    }));
    account.append(button('회원 탈퇴', 'settings-leave', () => confirmLeave()));
    const error = document.createElement('p'); error.className = 'settings-error'; account.append(error);
    function confirmLeave() {
      const confirm = document.createElement('section'); confirm.className = 'settings-confirm';
      confirm.setAttribute('role', 'dialog'); confirm.setAttribute('aria-modal', 'true');
      confirm.innerHTML = '<h2>회원 탈퇴</h2><strong>정말 탈퇴할까요?</strong><p>아이디와 온라인 전적이 모두 지워지고<br>되돌릴 수 없습니다.</p>';
      const cancel = button('취소', 'settings-cancel', () => { confirm.remove(); panel.classList.remove('confirming'); });
      const leave = button('탈퇴하기', 'settings-delete', async () => {
        leave.disabled = true;
        try {
          const response = await fetch('/api/me', {method: 'DELETE'});
          if (response.status === 409) { error.textContent = '진행 중인 경기가 있어 탈퇴할 수 없습니다.'; confirm.remove(); panel.classList.remove('confirming'); return; }
          if (!response.ok) throw Error();
          logout(); close();
        } catch { error.textContent = '탈퇴하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'; }
        finally { leave.disabled = false; }
      });
      confirm.append(cancel, leave); panel.append(confirm); panel.classList.add('confirming');
      confirm.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); cancel.click(); } });
      cancel.focus();
    }
  }).catch(() => {});
}
