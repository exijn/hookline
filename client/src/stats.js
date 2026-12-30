// S5.5 (MODES.md#records): strike/spare/pocket rate from the roll history alone, so a recorded
// match's numbers can always be recomputed and hand-checked against the same rolls.
// Mirrors shared/physics.js#score's own "fresh ball" definition exactly, so a mark classified here
// as a strike or a spare is always the same ball the scoreboard itself called a strike or a spare.
export function matchStats(rolls, N, pocketLog = []) {
  let strikes = 0, strikeOpp = 0, spares = 0, spareOpp = 0, i = 0;
  for (let f = 0; f < N; f++) {
    if (f < N - 1) {
      const a = rolls[i], b = rolls[i + 1];
      if (a == null) break;
      strikeOpp++;
      if (a === 10) { strikes++; i++; continue; }
      if (b == null) break;
      spareOpp++;
      if (a + b === 10) spares++;
      i += 2;
    } else {
      const r = rolls.slice(i, i + 3).filter(x => x != null);
      r.forEach((x, k) => {
        const fresh = k === 0 || (k === 1 && r[0] === 10) || (k === 2 && ((r[1] === 10 && r[0] === 10) || r[0] !== 10));
        if (fresh) { strikeOpp++; if (x === 10) strikes++; }
        else { spareOpp++; if (r[k - 1] + x === 10) spares++; }
      });
    }
  }
  return {strikes, strikeOpp, spares, spareOpp, pocketHits: pocketLog.filter(Boolean).length, pocketOpp: pocketLog.length};
}
export const rate = (n, d) => d ? Math.round(n / d * 100) : 0;
