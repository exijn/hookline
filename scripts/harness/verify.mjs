// node scripts/harness/verify.mjs [quick|full]   quick: about a minute. full: also starts its own server for the browser, online and bad-input tests.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import os from 'node:os';
import {spawn, spawnSync} from 'node:child_process';
import {ROOT, LOCAL, VERIFY, LOCKS, load, readJSON, files, codeHash, lockState, active, matches, git} from './lib.mjs';

const level = process.argv[2] || 'quick', res = [], t0 = Date.now(), before = codeHash();
if (!['quick', 'full'].includes(level)) { console.error('use quick or full'); process.exit(1); }
const win = process.platform === 'win32';
const add = (name, ok, detail = '') => { res.push({name, ok, detail}); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? '\n' + detail : ''}`); };
const run = (name, args, env = {}, ms = 900000) => {
  const npm = args[0] === 'npm', r = spawnSync(npm ? (win ? 'npm.cmd' : 'npm') : process.execPath, npm ? args.slice(1) : args, {cwd: ROOT, encoding: 'utf8', timeout: ms, shell: npm && win, env: {...process.env, ...env}, maxBuffer: 64e6});
  add(name, r.status === 0, ((r.stdout || '') + (r.stderr || '') + (r.error ? r.error.message : '')).split('\n').slice(-25).join('\n'));
};

run('plan is consistent', ['scripts/harness/task.mjs', 'check']);
{ // locked files may only differ from the recorded state while a task that unlocks them is in progress
  const d = load(), was = readJSON(LOCKS), now = lockState(d), open = active(d).flatMap(t => t.unlock);
  const diff = was ? [...new Set([...Object.keys(was), ...Object.keys(now)])].filter(f => was[f] !== now[f] && !matches(f, open)) : [];
  add('locked files untouched', !!was && !diff.length, was ? diff.join('\n') : 'docs/plan/locks.json is missing');
}
{ // public repository: no keys, no server address
  const bad = [], pub = /\b(?!(?:0|10|127|255)\.)(?!192\.168\.)(?!172\.(?:1[6-9]|2\d|3[01])\.)(?!169\.254\.)(?!(?:192\.0\.2|198\.51\.100|203\.0\.113)\.)(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/;
  for (const f of files()) {
    if (/(^|\/)\.env(\.|$)|\.(pem|key|p12)$/.test(f)) bad.push(f + ': secret file');
    if (!/\.(m?js|json|md|html|yml|yaml|sh|service|conf|txt|py)$/.test(f) || /package-lock|client\/public\/|^handoff\//.test(f)) continue;
    fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').forEach((l, i) => { if (l.length < 4000 && (pub.test(l) || /-----BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{30}|github_pat_[A-Za-z0-9]{10}|sk-ant-[a-z0-9]/.test(l))) bad.push(`${f}:${i + 1}`); });
  }
  add('no secrets or server address in tracked files', !bad.length, bad.join('\n'));
}
run('build', ['npm', 'run', 'build']);
run('shipped font glyph coverage', ['tests/glyphs.mjs']);
run('unit tests', ['npm', 'test']);
run('golden throws', ['npm', 'run', 'test:golden']);
run('smoke: menus, start and one throw in all three offline modes', ['tests/smoke.mjs']);

if (level === 'full') {
  let port;
  for (let i = 0; i < 12; i++) {
    const p = await new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const n = s.address().port; s.close(() => r(n)); }); });
    try { await fetch(`http://127.0.0.1:${p}/healthz`); }
    catch (error) { if (/bad port/i.test(String(error.cause?.message || error.message))) continue; }
    port = p; break;
  }
  if (!port) throw Error('Could not find a fetch-safe test port');
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hookline-verify-'));
  const srv = spawn(process.execPath, ['server/index.js'], {cwd: ROOT, env: {...process.env, PORT: String(port), HOST: '127.0.0.1', NODE_ENV: 'test', HOOKLINE_DATA_DIR: stateDir, HOOKLINE_STORE: 'auto'}, stdio: 'ignore'});
  const URL = `http://127.0.0.1:${port}`; let up = false;
  for (let i = 0; i < 60 && !up; i++) { await new Promise(r => setTimeout(r, 250)); up = await fetch(URL + '/healthz').then(r => r.ok, () => false); }
  add('server starts', up);
  if (up) {
    run('static compression, cache, range and MIME', ['tests/static.mjs']);
    run('accounts: HTTP, WebSocket, storage and restart', ['tests/accounts.mjs']);
    run('UI.11: migrated records, once-only match result and deletion', ['tests/ui11-record.mjs']);
    run('bad input never kills the server', ['tests/malformed.mjs'], {URL});
    run('browser: CPU, two players, pause, restart', ['tests/browser.mjs'], {URL});
    run('browser history: Back, Forward, reload and match pause', ['tests/history.mjs'], {URL});
    run('UI.10: clock, missed turns, disconnect and rematch', ['tests/online-clock.mjs']);
    run('UI.10: online overlay layout and clock interrupts a hold', ['tests/ui10-browser.mjs']);
    run('S6.4: pixel caps, geometry, automatic quality and title', ['tests/smooth.mjs']);
    run('online: account screens, matching score and oil, reconnect', ['tests/online.mjs'], {URL, MATCHES: process.env.MATCHES || '3'});
    run('character screen: head/feet margins at 3 sizes', ['tests/camera-margins.mjs'], {URL});
    run('aim cameras: unobstructed, coverage, ball visible', ['tests/camera-aim.mjs'], {URL});
    run('camera clearance: never within 0.8m of the bowler, swing through clear', ['tests/camera-clearance.mjs'], {URL});
    run('UI.1: shared parts render, no overlap, same host', ['tests/ui-sizes.mjs'], {URL});
    run('UI.2: menus start a match by mouse alone and keyboard alone', ['tests/ui2.mjs'], {URL});
    run('UI.3: power gauge, no aim memory, mouse and keyboard agree', ['tests/ui3.mjs'], {URL});
    run('UI.3: match-screen elements match design.js (scoreboard, bar, map, banner, rack)', ['tests/ui3-match.mjs'], {URL});
    run('UI.4: result band, strike celebration, key list, pause, end', ['tests/ui4.mjs'], {URL});
    add('server still alive', srv.exitCode === null);
  }
  if (srv.exitCode === null && srv.signalCode === null) {
    const stopped = new Promise(resolve => srv.once('close', resolve));
    srv.kill();
    await stopped;
  }
  fs.rmSync(stateDir, {recursive: true, force: true});
}
const ok = res.every(r => r.ok) && before === codeHash();
if (before !== codeHash()) console.log('FAIL  code changed while verifying');
fs.mkdirSync(LOCAL, {recursive: true});
fs.writeFileSync(VERIFY, JSON.stringify({ok, level, code: codeHash(), commit: git('rev-parse', '--short', 'HEAD'), at: new Date().toISOString(), failed: res.filter(r => !r.ok).map(r => r.name)}, null, 1));
console.log(`\n${ok ? 'VERIFY PASSED' : 'VERIFY FAILED'} (${level}, ${Math.round((Date.now() - t0) / 1000)} s)`);
process.exit(ok ? 0 : 1);
