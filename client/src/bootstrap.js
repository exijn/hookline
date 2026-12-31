// Paint the approved title before loading the renderer and physics bundle.
import {renderTitle} from './menus.js';
import {mountStage} from './ui.js';

const hasRoom = location.pathname.startsWith('/r/') || sessionStorage.getItem('hookline-room');
let game;
const loadGame = () => game ??= import('./game.js').catch(error => {
  document.getElementById('boot').dataset.mode = 'error';
  document.getElementById('boot').hidden = false;
  document.getElementById('boot-retry').onclick = () => location.reload();
  throw error;
});

if (hasRoom) {
  void loadGame();
} else {
  const stage = mountStage(document.getElementById('stage2'));
  window.__earlyStage = stage;
  const choose = (type, index = 0) => {
    window.__earlyAction = {type, index};
    document.body.classList.add('loading');
    const boot = document.getElementById('boot');
    boot.dataset.mode = 'first'; boot.hidden = false;
    void loadGame().then(() => { boot.hidden = true; document.body.classList.remove('loading'); });
  };
  renderTitle(stage, 0, index => choose('mode', index), () => choose('settings'), () => choose('hub'));
  document.getElementById('stage2').style.display = 'block';
  document.getElementById('stage2').style.background = 'linear-gradient(#1537b4 50%, #0a1036 50%)';
  document.body.classList.add('menu');
  window.__loading?.complete();
  performance.mark('game-title-interactive');
  // Leave the first two and a half seconds clear for input, then prepare the game in idle time.
  setTimeout(() => (window.requestIdleCallback || (cb => setTimeout(cb, 0)))(loadGame), location.hash === '#test' ? 0 : 2600);
}
