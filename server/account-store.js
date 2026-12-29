import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const DATA_DIR = process.env.HOOKLINE_DATA_DIR || process.env.STATE_DIRECTORY ||
  (process.env.NODE_ENV === 'production' ? null : path.join(os.tmpdir(), 'hookline-accounts-dev'));

function writable(file) {
  if (!fs.existsSync(file)) return;
  if (!(fs.statSync(file).mode & 0o222)) throw Error('read-only store');
  fs.accessSync(file, fs.constants.W_OK);
}

function mkdir(dir) { fs.mkdirSync(dir, {recursive: true, mode: 0o700}); }
function syncDir(dir) {
  if (process.platform === 'win32') return;
  const fd = fs.openSync(dir, 'r');
  try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}
function atomic(file, data) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try {
    try { fs.writeFileSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file); syncDir(path.dirname(file));
  } finally { fs.rmSync(tmp, {force: true}); }
}
function backups(dir, source) {
  const stamp = new Date().toISOString().slice(0, 10);
  const ext = path.extname(source);
  const target = path.join(dir, `accounts-${stamp}${ext}`);
  if (!fs.existsSync(target)) {
    atomic(target, fs.readFileSync(source));
  }
  const names = fs.readdirSync(dir).filter(n => /^accounts-\d{4}-\d{2}-\d{2}\.(json|sqlite)$/.test(n)).sort().reverse();
  for (const name of names.slice(7)) fs.unlinkSync(path.join(dir, name));
}

class JsonStore {
  constructor(dir) {
    this.dir = dir; this.file = path.join(dir, 'accounts.json');
    this.data = fs.existsSync(this.file) ? JSON.parse(fs.readFileSync(this.file, 'utf8')) : {users: {}, sessions: {}};
    const record = o => o && typeof o === 'object' && !Array.isArray(o);
    if (!record(this.data?.users) || !record(this.data?.sessions) ||
        (this.data.records != null && !record(this.data.records)) ||
        (this.data.matches != null && !record(this.data.matches))) throw Error('invalid store');
    this.data.users = Object.assign(Object.create(null), this.data.users);
    this.data.sessions = Object.assign(Object.create(null), this.data.sessions);
    this.data.records = Object.assign(Object.create(null), this.data.records || {});
    this.data.matches = Object.assign(Object.create(null), this.data.matches || {});
    writable(this.file);
    if (!fs.existsSync(this.file)) atomic(this.file, JSON.stringify(this.data));
  }
  save() { writable(this.file); atomic(this.file, JSON.stringify(this.data)); }
  backup() { backups(this.dir, this.file); }
  getUser(id) { return this.data.users[id] || null; }
  signup(user, hash, expires) {
    if (this.getUser(user.id)) return false;
    this.data.users[user.id] = user;
    this.addSession(hash, user.id, expires);
    return true;
  }
  setUser(user) {
    if (!this.getUser(user.id)) return false;
    this.data.users[user.id] = user;
    this.deleteSessions(user.id);
    this.save();
    return true;
  }
  deleteUser(id) {
    if (!this.getUser(id)) return false;
    delete this.data.users[id];
    delete this.data.records[id];
    this.deleteSessions(id);
    this.save();
    return true;
  }
  getRecord(id) { return this.getUser(id) ? {...(this.data.records[id] || {wins: 0, losses: 0, best: 0})} : null; }
  saveMatch(matchId, ids, winner, totals, forfeit) {
    if (this.data.matches[matchId]) return false;
    if (ids.length !== 2 || ids.some(id => !this.getUser(id))) return false;
    const records = {...this.data.records}, matches = {...this.data.matches, [matchId]: true};
    ids.forEach((id, index) => {
      const old = this.getRecord(id);
      records[id] = {wins: old.wins + (index === winner ? 1 : 0),
        losses: old.losses + (index === winner ? 0 : 1),
        best: forfeit ? old.best : Math.max(old.best, totals[index])};
    });
    const next = {...this.data, records, matches};
    writable(this.file); atomic(this.file, JSON.stringify(next)); this.data = next;
    return true;
  }
  addSession(hash, id, expires) { this.data.sessions[hash] = {id, expires}; this.save(); }
  getSession(hash) { return this.data.sessions[hash] || null; }
  deleteSession(hash) { delete this.data.sessions[hash]; this.save(); }
  deleteSessions(id) { for (const [hash, s] of Object.entries(this.data.sessions)) if (s.id === id) delete this.data.sessions[hash]; }
  expireSessions(now) {
    const expired = Object.keys(this.data.sessions).filter(hash => this.data.sessions[hash].expires <= now);
    if (!expired.length) return;
    for (const hash of expired) delete this.data.sessions[hash];
    this.save();
  }
}

class SqliteStore {
  constructor(dir, DatabaseSync) {
    this.dir = dir; this.file = path.join(dir, 'accounts.sqlite');
    writable(this.file);
    this.db = new DatabaseSync(this.file);
    try {
      fs.chmodSync(this.file, 0o600);
      this.db.exec('PRAGMA busy_timeout=0; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL, n INTEGER NOT NULL, r INTEGER NOT NULL, p INTEGER NOT NULL, maxmem INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, best INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY)');
    } catch (error) { this.db.close(); throw error; }
  }
  backup() { backups(this.dir, this.file); }
  getUser(id) { return this.db.prepare('SELECT * FROM users WHERE id=?').get(id) || null; }
  transaction(change) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = change();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  signup(user, hash, expires) {
    return this.transaction(() => {
      if (this.getUser(user.id)) return false;
      this.db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?)')
        .run(user.id, user.salt, user.hash, user.n, user.r, user.p, user.maxmem);
      this.addSession(hash, user.id, expires);
      return true;
    });
  }
  setUser(user) {
    return this.transaction(() => {
      const changed = this.db.prepare('UPDATE users SET salt=?,hash=?,n=?,r=?,p=?,maxmem=? WHERE id=?')
        .run(user.salt, user.hash, user.n, user.r, user.p, user.maxmem, user.id);
      this.db.prepare('DELETE FROM sessions WHERE id=?').run(user.id);
      return Boolean(changed.changes);
    });
  }
  deleteUser(id) { return Boolean(this.db.prepare('DELETE FROM users WHERE id=?').run(id).changes); }
  getRecord(id) {
    if (!this.getUser(id)) return null;
    return {...(this.db.prepare('SELECT wins,losses,best FROM records WHERE id=?').get(id) || {wins: 0, losses: 0, best: 0})};
  }
  saveMatch(matchId, ids, winner, totals, forfeit) {
    return this.transaction(() => {
      if (this.db.prepare('SELECT 1 FROM matches WHERE id=?').get(matchId)) return false;
      if (ids.length !== 2 || ids.some(id => !this.getUser(id))) return false;
      this.db.prepare('INSERT INTO matches(id) VALUES (?)').run(matchId);
      const update = this.db.prepare('INSERT INTO records (id,wins,losses,best) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET wins=wins+excluded.wins,losses=losses+excluded.losses,best=MAX(best,excluded.best)');
      ids.forEach((id, index) => update.run(id, index === winner ? 1 : 0, index === winner ? 0 : 1, forfeit ? 0 : totals[index]));
      return true;
    });
  }
  addSession(hash,id,expires) { this.db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash,id,expires); }
  getSession(hash) { return this.db.prepare('SELECT id,expires FROM sessions WHERE hash=?').get(hash) || null; }
  deleteSession(hash) { this.db.prepare('DELETE FROM sessions WHERE hash=?').run(hash); }
  expireSessions(now) { this.db.prepare('DELETE FROM sessions WHERE expires<=?').run(now); }
  close() { this.db.close(); }
}

export async function openStore(dir = DATA_DIR, mode = process.env.HOOKLINE_STORE || 'auto') {
  if (!dir) throw Error('account state directory is required');
  mkdir(dir);
  if (!['auto', 'json', 'sqlite'].includes(mode)) throw Error('unknown store mode');
  let DatabaseSync;
  if (mode !== 'json') {
    try { ({DatabaseSync} = await import('node:sqlite')); }
    catch (error) { if (mode === 'sqlite' || error.code !== 'ERR_UNKNOWN_BUILTIN_MODULE') throw error; }
  }
  if (mode === 'auto') {
    const json = fs.existsSync(path.join(dir, 'accounts.json'));
    const sqlite = fs.existsSync(path.join(dir, 'accounts.sqlite'));
    if (json && sqlite) throw Error('multiple account stores');
    if (sqlite && !DatabaseSync) throw Error('sqlite unavailable');
    if (json) return new JsonStore(dir);
  }
  return DatabaseSync ? new SqliteStore(dir, DatabaseSync) : new JsonStore(dir);
}
