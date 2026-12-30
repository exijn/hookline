import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MAX_LOG = 64 * 1024;
const MAX_BODY = 4096;
const dataDir = process.env.HOOKLINE_DATA_DIR || process.env.STATE_DIRECTORY ||
  (process.env.NODE_ENV === 'production' ? null : path.join(os.tmpdir(), 'hookline-accounts-dev'));
const logFile = dataDir && path.join(dataDir, 'client-errors.log');
const recent = [];

function cleanMessage(value) {
  const s = typeof value === 'string' ? value : '';
  const kind = /^(TypeError|ReferenceError|RangeError|SyntaxError|URIError|Error)\b/.exec(s)?.[1] || 'Error';
  const detail = /Cannot read propert(?:y|ies) of (?:undefined|null)/.test(s) ? 'Cannot read properties' :
    /is not a function/.test(s) ? 'Not a function' :
    /is not defined/.test(s) ? 'Not defined' :
    /out of memory/i.test(s) ? 'Out of memory' : 'Other';
  return `${kind}: ${detail}`;
}

function cleanStack(value) {
  if (typeof value !== 'string') return '';
  return value.split('\n').slice(0, 12).map(line => {
    const match = /:(\d{1,7}):(\d{1,5})\)?\s*$/.exec(line);
    return match ? `at ${match[1]}:${match[2]}` : '';
  }).filter(Boolean).slice(0, 8).join('\n');
}

export function handleClientError(req, res) {
  if (req.method !== 'POST') { res.writeHead(405); res.end(); return; }
  if (!logFile) { res.writeHead(503); res.end(); return; }
  const now = Date.now();
  while (recent.length && now - recent[0] > 60000) recent.shift();
  if (recent.length >= 30) { res.writeHead(429); res.end(); return; }
  let body = '', tooLarge = false;
  req.on('data', chunk => {
    body += chunk;
    if (body.length > MAX_BODY && !tooLarge) { tooLarge = true; res.writeHead(413); res.end(); }
  });
  req.on('end', () => {
    if (tooLarge) return;
    let data;
    try { data = JSON.parse(body); } catch { res.writeHead(400); res.end(); return; }
    const version = typeof data?.version === 'string' && /^(?:dev|[a-f0-9]{12})$/.test(data.version) ? data.version : 'unknown';
    const entry = JSON.stringify({message: cleanMessage(data?.message), stack: cleanStack(data?.stack), version}) + '\n';
    try {
      fs.mkdirSync(dataDir, {recursive: true, mode: 0o700});
      const old = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
      let next = old + entry;
      if (next.length > MAX_LOG) next = next.slice(next.indexOf('\n', next.length - MAX_LOG) + 1);
      fs.writeFileSync(logFile, next, {mode: 0o600});
      recent.push(now);
      res.writeHead(204); res.end();
    } catch { res.writeHead(503); res.end(); }
  });
}
