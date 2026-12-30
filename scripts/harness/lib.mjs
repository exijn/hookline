// Shared by the harness scripts. No dependencies; works on Windows, macOS and Linux.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const TASKS = path.join(ROOT, 'docs/plan/tasks.json');
export const LOCKS = path.join(ROOT, 'docs/plan/locks.json');
export const LOCAL = path.join(ROOT, '.harness');
export const VERIFY = path.join(LOCAL, 'last-verify.json');

export const git = (...a) => { try { return execFileSync('git', a, {cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64e6}).trimEnd(); } catch { return ''; } };
export const readJSON = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
export const load = () => { const d = readJSON(TASKS); if (!d) throw new Error('docs/plan/tasks.json is missing or not valid JSON'); return d; };
export const save = d => fs.writeFileSync(TASKS, JSON.stringify(d, null, 1) + '\n');

const rx = g => new RegExp('^' + g.split('**').map(s => s.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');
export const matches = (file, globs) => globs.some(g => rx(g).test(file));

// Files git knows about or would add, with forward slashes, that still exist.
export const files = () => [...new Set(git('-c', 'core.quotePath=false', 'ls-files', '-co', '--exclude-standard').split('\n').filter(Boolean))].filter(f => fs.existsSync(path.join(ROOT, f))).sort();
// Line endings are normalised so a Windows checkout gives the same hash.
const TEXT = /\.(m?js|json|md|html|css|yml|yaml|txt|sh|service|conf|py)$/;
export const hashFile = f => { let b = fs.readFileSync(path.join(ROOT, f)); if (TEXT.test(f)) b = Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n')); return crypto.createHash('sha256').update(b).digest('hex').slice(0, 16); };
// Everything that can change behaviour. Docs and task status do not count.
export const isCode = f => !f.startsWith('docs/') && !/^\.(claude|codex|agents)\//.test(f) && f !== 'CLAUDE.md' && f !== 'AGENTS.md';
export const codeHash = () => { const h = crypto.createHash('sha256'); for (const f of files().filter(isCode)) h.update(f + ':' + hashFile(f) + '\n'); return h.digest('hex').slice(0, 16); };
export const lockState = d => Object.fromEntries(files().filter(f => matches(f, d.locks)).map(f => [f, hashFile(f)]));

export const active = d => d.tasks.filter(t => t.status === 'doing');
export const stageOpen = (d, id) => { for (const s of d.stages) { if (s.id === id) return true; if (s.ownerGate && !s.approved) return false; } return false; };
// Owner-authorized oil preview before SV.2, confined to the unpublished feature branch.
export const oilPreview = t => git('branch', '--show-current') === 'feature/s2-oil' && ['S2.1', 'S2.2', 'S2.3', 'S2.4', 'S2.9'].includes(t.id);
export const earlyBranch = t => t.earlyBranch && git('branch', '--show-current') === t.earlyBranch;
// Deploy/ask-the-owner gates that an owner-authorized early task may skip while it runs on its recorded earlyBranch.
export const GATE_DEPS = new Set(['SV.2', 'S3.6', 'S4.7', 'S5.6']);
export const ready = d => { const ok = id => d.tasks.find(t => t.id === id)?.status === 'done'; return d.tasks.filter(t => t.status === 'todo' && !t.waitsForOwner && t.deps.every(x => ok(x) || (oilPreview(t) || earlyBranch(t)) && GATE_DEPS.has(x)) && (stageOpen(d, t.stage) || oilPreview(t) || earlyBranch(t))); };
export const onOwner = d => { const ok = id => d.tasks.find(t => t.id === id)?.status === 'done'; return d.tasks.filter(t => t.status === 'todo' && t.waitsForOwner && t.deps.every(ok) && stageOpen(d, t.stage)); };
