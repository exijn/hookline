// Dev-only page (UI.1): renders each shared part on its own so it can be held up against
// docs/plan/design/screens.jpg. Not linked from the real game.
import {mountStage, NV, YEL, WH, logoSvg, pinSvg, burstSvg, icon, segGauge, headerHTML, ballSvg, pinRackSvg, laneMapSvg} from './ui.js';

const stage = mountStage(document.getElementById('stage'));
stage.style.background = '#0a1036';

function part(name, x, y, w, h, html) {
  const d = document.createElement('div');
  d.dataset.part = name; d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  d.innerHTML = html; stage.appendChild(d); return d;
}

part('logo', 40, 20, 420, 160, logoSvg(420, 160));
part('header', 40, 200, 700, 84, headerHTML({title: '화면 제목', step: 1}));
part('pin', 780, 200, 60, 70, pinSvg(60));
part('burst', 860, 190, 160, 100, burstSvg(160, 100, [[80, 50, 76, 48, 14, .72, NV], [80, 50, 66, 40, 14, .72, YEL]]));
part('btn-red', 40, 310, 220, 62, '<button class="btn red" style="position:static;width:100%;height:100%">경기 시작</button>');
part('btn-blue', 280, 310, 220, 62, '<button class="btn blue" style="position:static;width:100%;height:100%">뒤로</button>');
part('seg-gauge', 40, 400, 240, 20, segGauge(10, 6));
part('ball', 40, 450, 64, 64, ballSvg(4, 64, YEL));
part('portrait', 140, 440, 90, 90, '<img src="char/tom_p.jpg" alt="" style="width:100%;height:100%;object-fit:cover;object-position:50% 25%;clip-path:polygon(14px 0,100% 0,calc(100% - 14px) 100%,0 100%)">');
part('pin-rack', 260, 440, 120, 96, pinRackSvg([1,0,1,1,0,1,0,1,0,1]));
part('lane-map', 420, 400, 118, 236, laneMapSvg(20, 20));
part('icon-set', 40, 660, 500, 40, ['back','menu','help','lane','ok','speed','spin','cpu','duo','solo','net','set','x'].map(k => icon(k, 28, WH)).join(''));

const note = document.createElement('p');
note.dataset.part = 'note';
note.style.cssText = 'position:absolute;left:40px;top:720px;width:1360px;color:#aeb9e6;font-size:14px';
note.textContent = 'UI.1 dev page: shared parts only, held up against docs/plan/design/screens.jpg. No request leaves this host.';
stage.appendChild(note);

window.__ui = {stage};
