// S5.3/S5.5 (MODES.md#challenge, #records): browser-only progress and records. Every read/write is
// wrapped so blocked storage (private mode, disabled storage) degrades to "nothing saved yet"
// rather than throwing - the records page must still render with zeroes.
const CHALLENGE_KEY = 'hooklineChallenge10', RECORDS_KEY = 'hooklineRecords';

function readJSON(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? {...fallback, ...JSON.parse(raw)} : {...fallback}; } catch { return {...fallback}; }
}
function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} return value; }

// PPL.1: the ladder grew from 10 to 15 opponents; a saved array shorter than that (an older
// session) is padded rather than replaced, so a player who already beat all 10 keeps that progress
// and continues straight into the 5 new slots instead of the ladder silently restarting at 0.
export function loadChallenge() {
  const c = readJSON(CHALLENGE_KEY, {beaten: Array(15).fill(false)});
  while (c.beaten.length < 15) c.beaten.push(false);
  return c;
}
export function nextChallengeIndex() { const i = loadChallenge().beaten.findIndex(b => !b); return i < 0 ? 0 : i; }
export function recordChallengeResult(index, won) {
  const state = loadChallenge();
  if (won) state.beaten[index] = true;
  return writeJSON(CHALLENGE_KEY, state);
}

const emptyRecords = () => ({games: 0, totalScore: 0, bestScore: 0, wins: 0, losses: 0,
  strikes: 0, strikeOpp: 0, spares: 0, spareOpp: 0, pocketHits: 0, pocketOpp: 0, vsName: {}});
export function loadRecords() { const r = readJSON(RECORDS_KEY, emptyRecords()); return {...emptyRecords(), ...r, vsName: {...r.vsName}}; }
// kind is only used to keep this out of challenge/spare-practice stats (MODES.md#challenge: "no
// stat rewards"); those still get their own progress via recordChallengeResult.
export function recordMatch({score, won, lost, stats, opponentName}) {
  const r = loadRecords();
  r.games++; r.totalScore += score; r.bestScore = Math.max(r.bestScore, score);
  if (won) r.wins++; if (lost) r.losses++;
  r.strikes += stats.strikes; r.strikeOpp += stats.strikeOpp;
  r.spares += stats.spares; r.spareOpp += stats.spareOpp;
  r.pocketHits += stats.pocketHits; r.pocketOpp += stats.pocketOpp;
  if (opponentName) {
    const v = r.vsName[opponentName] || {wins: 0, losses: 0};
    if (won) v.wins++; if (lost) v.losses++;
    r.vsName[opponentName] = v;
  }
  return writeJSON(RECORDS_KEY, r);
}
