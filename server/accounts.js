import {randomBytes, createHash, scrypt as scryptCb, timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
import {promisify} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {openStore} from './account-store.js';

const scrypt = promisify(scryptCb);
const PARAMS = {n: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024};
const COOKIE = 'hookline_session';
const AGE = 30 * 24 * 3600 * 1000;
const BAD_LOGIN = '아이디 또는 비밀번호가 맞지 않습니다.';
const OFFLINE = '지금은 온라인 대결을 할 수 없습니다.';
export const accountId = value => typeof value === 'string' && /^[A-Za-z][A-Za-z0-9]{3,11}$/.test(value) ? value.toLowerCase() : null;
const LOGIN_WINDOW = 600000;
const STORE_WAIT_MS = 2000;
const queue = []; let active = 0;
async function limitedHash(password, salt, opts = PARAMS) {
  if (queue.length >= 20) throw {status: 429, error: 'hash_busy'};
  await new Promise(resolve => { queue.push(resolve); pump(); });
  try { return await scrypt(password, salt, 64, {N: opts.n, r: opts.r, p: opts.p, maxmem: opts.maxmem}); }
  finally { active--; pump(); }
}
function pump() { while (active < 2 && queue.length) { active++; queue.shift()(); } }
const digest = s => createHash('sha256').update(s).digest('hex');
const loopback = a => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
export function clientIp(req) {
  const peer = req.socket.remoteAddress || '';
  const real = req.headers['x-real-ip'];
  return loopback(peer) && typeof real === 'string' && isIP(real) ? real : peer;
}
function originAllowed(req, required = true) {
  const origin = req.headers.origin;
  if (!origin) return !required;
  let url; try { url = new URL(origin); } catch { return false; }
  const host = req.headers.host;
  const local = /^localhost(?::\d+)?$|^127\.0\.0\.1(?::\d+)?$|^\[::1\](?::\d+)?$/.test(host || '');
  return origin === url.origin && url.origin === (local && !secure(req) ? `http://${host}` : (process.env.HOOKLINE_PUBLIC_ORIGIN || 'https://hookline.exijn.com'));
}
function cookie(req) {
  const raw = req.headers.cookie || '';
  const item = raw.split(';').map(x => x.trim()).find(x => x.startsWith(COOKIE + '='));
  const token = item?.slice(COOKIE.length + 1);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}
function output(res, status, body, extra = {}) {
  res.writeHead(status, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra});
  res.end(JSON.stringify(body));
}
function fail(res, status, error, message) { output(res, status, {ok: false, error, message}); }
function limiter(map, key, max, period) {
  const now = Date.now(), times = (map.get(key) || []).filter(t => now - t < period);
  if (times.length >= max) { map.set(key, times); return false; }
  times.push(now); map.set(key, times); return true;
}
async function body(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw {status: 415, error: 'json_required'};
  if (Number(req.headers['content-length']) > 1024) throw {status: 413, error: 'body_too_large'};
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req.iterator({destroyOnReturn: false})) {
    bytes += chunk.length;
    if (bytes > 1024) throw {status: 413, error: 'body_too_large'};
    chunks.push(chunk);
  }
  try { const parsed = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks))); if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error(); return parsed; }
  catch { throw {status: 400, error: 'bad_json'}; }
}
const secure = req => !(process.env.NODE_ENV !== 'production' && loopback(req.socket.remoteAddress) && /^localhost(?::\d+)?$|^127\.0\.0\.1(?::\d+)?$|^\[::1\](?::\d+)?$/.test(req.headers.host || ''));
function setCookie(req, token) { return `${COOKIE}=${token}; HttpOnly; ${secure(req) ? 'Secure; ' : ''}SameSite=Lax; Path=/; Max-Age=${AGE / 1000}`; }
function clearCookie(req) { return `${COOKIE}=; HttpOnly; ${secure(req) ? 'Secure; ' : ''}SameSite=Lax; Path=/; Max-Age=0`; }

export async function hashPassword(password, salt = randomBytes(16)) {
  const hash = await limitedHash(password.normalize('NFC'), salt);
  return {salt: salt.toString('base64'), hash: hash.toString('base64'), ...PARAMS};
}

export async function createAccounts({isPlaying = () => false} = {}) {
  let store = null;
  const open = async () => {
    try { store = await openStore(); } catch { console.error('accounts unavailable'); }
  };
  await open();
  const failed = new Map(), ipFailed = new Map(), pending = new Map(), ipPending = new Map(), signups = new Map();
  const busy = error => [5, 6].includes(error?.errcode & 255) || ['EBUSY', 'EAGAIN', 'EPERM'].includes(error?.code);
  const damaged = error => [11, 26].includes(error?.errcode & 255) || error instanceof SyntaxError;
  function use(fn) {
    if (!store) throw Error('accounts unavailable');
    try { return fn(store); } catch (error) {
      if (damaged(error)) {
        try { store.close?.(); } catch {}
        store = null;
      }
      throw error;
    }
  }
  async function retry(fn) {
    const end = performance.now() + STORE_WAIT_MS;
    for (;;) {
      try { return use(fn); } catch (error) {
        if (!busy(error) || performance.now() >= end) throw error;
        // DatabaseSync must not wait inside SQLite on the game server's event loop.
        await delay(Math.min(40, Math.max(1, end - performance.now())));
      }
    }
  }
  const maintenance = async () => {
    const now = Date.now();
    for (const [map, period] of [[failed, LOGIN_WINDOW], [ipFailed, LOGIN_WINDOW], [signups, 3600000]]) {
      for (const [key, times] of map) if (now - times.at(-1) >= period) map.delete(key);
    }
    if (!store) await open();
    if (store) {
      try { await retry(db => { db.expireSessions(now); db.backup(); }); } catch {}
    }
  };
  setInterval(maintenance, 60000).unref();
  const capped = (map, inflight, key, max) =>
    (map.get(key) || []).filter(t => Date.now() - t < LOGIN_WINDOW).length + (inflight.get(key) || 0) >= max;
  const reserve = (map, key, change) => {
    const count = (map.get(key) || 0) + change;
    if (count) map.set(key, count); else map.delete(key);
  };
  const auth = req => {
    const token = cookie(req);
    if (!token) return null;
    const session = digest(token);
    if (!store) return null;
    let s;
    try { s = use(db => db.getSession(session)); } catch { return null; }
    return s && s.expires > Date.now() ? {id: s.id, session} : null;
  };
  async function session(req, res, id, user) {
    const token = randomBytes(32).toString('base64url');
    const hash = digest(token), expires = Date.now() + AGE;
    const result = await retry(db => user ? db.signup(user, hash, expires) : db.addSession(hash, id, expires));
    if (result === false) return fail(res, 409, 'id_taken');
    output(res, user ? 201 : 200, {ok: true, id}, {'set-cookie': setCookie(req, token)});
  }
  async function handle(req, res, pathname) {
    if (!pathname.startsWith('/api/')) return false;
    const methods = {'/api/signup': 'POST', '/api/login': 'POST', '/api/logout': 'POST', '/api/me': req.method === 'DELETE' ? 'DELETE' : 'GET'};
    if (!methods[pathname]) { fail(res, 404, 'not_found'); return true; }
    if (req.method !== methods[pathname]) { fail(res, 405, 'method_not_allowed'); return true; }
    if (!originAllowed(req, req.method !== 'GET')) { fail(res, 403, 'bad_origin'); return true; }
    if (!store) { fail(res, 503, 'unavailable', OFFLINE); return true; }
    try {
      if (pathname === '/api/me') {
        const token = cookie(req);
        const candidate = token ? await retry(db => db.getSession(digest(token))) : null;
        const a = candidate?.expires > Date.now() ? candidate : null;
        if (!store) fail(res, 503, 'unavailable', OFFLINE);
        else if (!a) fail(res, 401, 'login_required');
        else if (req.method === 'DELETE') {
          if (isPlaying(a.id)) fail(res, 409, 'match_running');
          else {
            await retry(db => db.deleteUser(a.id));
            output(res, 200, {ok: true}, {'set-cookie': clearCookie(req)});
          }
        } else output(res, 200, {ok: true, id: a.id, record: await retry(db => db.getRecord(a.id))});
        return true;
      }
      const input = await body(req);
      if (pathname === '/api/logout') {
        const token = cookie(req);
        if (token) await retry(db => db.deleteSession(digest(token)));
        if (!store) fail(res, 503, 'unavailable', OFFLINE);
        else output(res, 200, {ok: true}, {'set-cookie': clearCookie(req)});
        return true;
      }
      const id = accountId(input.id);
      const password = typeof input.password === 'string' ? input.password.normalize('NFC') : null;
      if (!id) { fail(res, 400, 'bad_id'); return true; }
      if (typeof password !== 'string' || [...password].length < 8 || [...password].length > 64) { fail(res, 400, 'bad_password'); return true; }
      if (pathname === '/api/signup') {
        if (!limiter(signups, clientIp(req), 5, 3600000)) { fail(res, 429, 'signup_limit'); return true; }
        if (await retry(db => db.getUser(id))) { fail(res, 409, 'id_taken'); return true; }
        const user = {id, ...await hashPassword(password)};
        await session(req, res, id, user); return true;
      }
      const ip = clientIp(req), key = `${ip}:${id}`;
      if (capped(failed, pending, key, 10) || capped(ipFailed, ipPending, ip, 30)) {
        fail(res, 429, 'login_limit'); return true;
      }
      reserve(pending, key, 1);
      reserve(ipPending, ip, 1);
      try {
        const user = await retry(db => db.getUser(id));
        const opts = user ? {n: user.n, r: user.r, p: user.p, maxmem: user.maxmem} : PARAMS;
        const salt = user ? Buffer.from(user.salt, 'base64') : Buffer.alloc(16);
        const expected = user ? Buffer.from(user.hash, 'base64') : Buffer.alloc(64);
        const actual = await limitedHash(password, salt, opts);
        const equal = expected.length === actual.length && timingSafeEqual(expected, actual);
        const current = await retry(db => db.getUser(id));
        if (!equal || !user || current?.hash !== user.hash) {
          limiter(failed, key, 10, LOGIN_WINDOW);
          limiter(ipFailed, ip, 30, LOGIN_WINDOW);
          fail(res, 401, 'invalid_credentials', BAD_LOGIN); return true;
        }
        failed.delete(key);
        await session(req, res, id); return true;
      } finally {
        reserve(pending, key, -1);
        reserve(ipPending, ip, -1);
      }
    } catch (e) {
      if (e?.status && !res.destroyed) {
        if (e.status === 413) output(res, 413, {ok: false, error: e.error}, {connection: 'close'});
        else fail(res, e.status, e.error);
        req.resume();
      }
      else { console.error('accounts unavailable'); fail(res, 503, 'unavailable', '지금은 온라인 대결을 할 수 없습니다.'); }
      return true;
    }
  }
  const recordMatch = (matchId, ids, winner, totals, forfeit) =>
    retry(db => db.saveMatch(matchId, ids, winner, totals, forfeit));
  return {handle, auth, originAllowed, recordMatch, isAvailable: () => !!store};
}
