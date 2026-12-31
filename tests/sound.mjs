// Browser checks for the private music files, mute gate and one-at-a-time playback.
import {chromium} from 'playwright-core';
import fs from 'node:fs';

const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(fs.existsSync);
const browser = await chromium.launch({executablePath: chrome, args: process.platform === 'linux' ? ['--no-sandbox'] : []});
const page = await browser.newPage();
const errors = [], requests = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
page.on('request', request => { if (request.url().includes('/audio/music/')) requests.push(request.url()); });
await page.addInitScript(() => {
  const Original = window.Audio; window.__songs = []; window.__songUrls = [];
  window.Audio = function (...args) { const song = new Original(...args); window.__songs.push(song); window.__songUrls.push(args[0]); return song; };
  localStorage.setItem('hookline-music-volume', '0');
});
await page.goto((process.env.URL || 'http://127.0.0.1:5173') + '/#test');
await page.waitForFunction(() => window.__g);
await page.mouse.click(10, 10);
await page.waitForTimeout(300);
if (requests.length) throw Error('Music downloaded while muted');
const check = await page.evaluate(async () => {
  const sound = await import('/src/audio.js');
  sound.unlock();
  sound.setVolume('music', 6);
  await new Promise(resolve => setTimeout(resolve, 300));
  sound.match(); sound.finalFrame(); sound.screen('end'); sound.screen('title');
  await new Promise(resolve => setTimeout(resolve, 1000));
  const playing = window.__songs.filter(song => !song.paused).length;
  sound.screen('pause');
  const paused = window.__songs.every(song => song.paused);
  sound.resumeMusic();
  sound.match(); await new Promise(resolve => setTimeout(resolve, 900));
  sound.screen('title'); await new Promise(resolve => setTimeout(resolve, 900));
  return {playing, paused, state: sound.status(), titleCreated: window.__songUrls.filter(url => url?.endsWith('01-title.opus')).length};
});
if (!requests.length || check.playing !== 1 || !check.paused || check.state.track !== 'title' || check.titleCreated !== 1) throw Error(JSON.stringify({requests, check}));
if (errors.length) throw Error(errors.join(' | '));
console.log(`PASS music mute, rapid screens, single playback, title object ${check.titleCreated}, title requests ${requests.filter(url => url.endsWith('01-title.opus')).length}, pause and no console errors`);
await browser.close();
