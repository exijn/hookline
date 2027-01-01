// S5.3 (MODES.md#challenge, screen 38): opponents drawn in roster order - deterministic, not the
// uniform per-match draw normal CPU matches use, so the order never changes between sessions.
// PPL.1: the ladder grew from 10 to 15 opponents (one per new bowler); shared/oil.js still lists
// only the 10 sourced real patterns (PHYSICS.md#oil) - owner-approved data this task may not touch
// or invent more of - so patterns repeat for the 5 new slots rather than gaining fabricated ones.
import {PATTERNS} from '../../shared/oil.js';

export const CHALLENGE_LEVEL = index => index < 5 ? 0 : index < 10 ? 1 : 2;
export const CHALLENGE_PATTERN = index => PATTERNS[index % PATTERNS.length].key;
