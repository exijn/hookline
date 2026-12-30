import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const credentials = () => ({
  id: 't' + randomBytes(5).toString('hex'),
  password: randomBytes(18).toString('base64url')
});

export async function signup(base) {
  const user = credentials();
  const res = await fetch(base + '/api/signup', {
    method: 'POST', headers: {origin: base, 'content-type': 'application/json'}, body: JSON.stringify(user)
  });
  if (res.status !== 201) throw Error('Test signup failed: ' + res.status);
  const cookie = res.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw Error('Test signup did not set a cookie');
  await res.arrayBuffer();
  return {id: user.id, cookie};
}

export function withTimeout(promise, ms = 15000) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('Test operation timed out')), ms);
  })]).finally(() => clearTimeout(timer));
}

export async function fixture(mode = 'auto') {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hookline-account-test-'));
  let child, endpoint, log = '';
  async function start() {
    for (let attempt = 0; attempt < 12; attempt++) {
      child = spawn(process.execPath, ['server/index.js'], {
        env: {...process.env, NODE_ENV: 'test', HOST: '127.0.0.1', PORT: '0', HOOKLINE_DATA_DIR: dir, HOOKLINE_STORE: mode},
        stdio: ['ignore', 'pipe', 'pipe']
      });
      child.stderr.on('data', chunk => { log += chunk; });
      const startAt = log.length;
      endpoint = await withTimeout(new Promise((resolve, reject) => {
        child.stdout.on('data', chunk => {
          log += chunk;
          const match = /hookline server listening on 127\.0\.0\.1:(\d+)/.exec(log.slice(startAt));
          if (match) resolve('http://127.0.0.1:' + match[1]);
        });
        child.once('error', () => reject(Error('Test server could not start')));
        child.once('exit', () => reject(Error('Test server exited')));
      }));
      try { const response = await fetch(endpoint + '/healthz'); await response.arrayBuffer(); return endpoint; }
      catch (error) {
        await stop();
        if (!/bad port/i.test(String(error.cause?.message || error.message))) throw error;
      }
    }
    throw Error('Could not find a fetch-safe test port');
  }
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const exit = once(child, 'exit');
    child.kill();
    await withTimeout(exit);
  }
  return {dir, start, stop, log: () => log, async close() { await stop(); await fs.rm(dir, {recursive: true, force: true}); }};
}
