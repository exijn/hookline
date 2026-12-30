// S5.3 (MODES.md#challenge, screen 38): ten opponents, one real oil pattern each (PHYSICS.md#oil),
// drawn in roster order - deterministic, not the uniform per-match draw normal CPU matches use, so
// the same opponent never repeats a pattern and the order never changes between sessions.
import {PATTERNS} from '../../shared/oil.js';

export const CHALLENGE_LEVEL = index => index < 3 ? 0 : index < 7 ? 1 : 2;
export const CHALLENGE_PATTERN = index => PATTERNS[index].key;
