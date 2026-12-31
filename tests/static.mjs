import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fixture} from './account-fixture.mjs';

const server = await fixture();
const sample = path.join('dist', '__mime-test.mp3');
try {
  await fs.writeFile(sample, Buffer.from([0, 1, 2]));
  const base = await server.start();
  const assets = await fs.readdir('dist/assets');
  const js = '/assets/' + assets.find(name => /^main-.*\.js$/.test(name));
  const size = (await fs.stat(path.join('dist', js))).size;
  const request = (file, headers = {}, method = 'GET') => fetch(base + file, {headers, method});
  const br = await request(js, {'accept-encoding': 'br'});
  assert.equal(br.status, 200);
  assert.equal(br.headers.get('content-encoding'), 'br');
  assert.equal(br.headers.get('vary'), 'Accept-Encoding');
  assert.match(br.headers.get('cache-control'), /immutable/);
  const packed = Number(br.headers.get('content-length'));
  assert.ok(packed < size);
  await br.arrayBuffer();
  const again = await request(js, {'accept-encoding': 'br', 'if-none-match': br.headers.get('etag')});
  assert.equal(again.status, 304);
  const gzip = await request('/index.html', {'accept-encoding': 'gzip'});
  assert.equal(gzip.headers.get('content-encoding'), 'gzip');
  assert.equal(gzip.headers.get('cache-control'), 'public, no-cache');
  await gzip.arrayBuffer();
  const audio = await request('/audio/music/01-title.opus', {range: 'bytes=0-99'});
  assert.equal(audio.status, 206);
  assert.equal(audio.headers.get('content-type'), 'audio/ogg');
  assert.equal(audio.headers.get('content-length'), '100');
  assert.match(audio.headers.get('content-range'), /^bytes 0-99\//);
  assert.equal((await audio.arrayBuffer()).byteLength, 100);
  assert.equal((await request('/audio/music/01-title.opus', {range: 'bytes=999999999-'})).status, 416);
  assert.equal((await request('/__mime-test.mp3', {}, 'HEAD')).headers.get('content-type'), 'audio/mpeg');
  assert.equal((await request('/char/wear/bob02.webp', {}, 'HEAD')).headers.get('content-type'), 'image/webp');
  console.log(`PASS static: main JS ${size} -> ${packed} bytes br (${Math.round((1 - packed / size) * 100)}% smaller), ETag, cache, Range, MIME`);
} finally { await server.close(); await fs.rm(sample, {force: true}); }
