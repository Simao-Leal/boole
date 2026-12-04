import { createHash } from 'node:crypto';
import { CARDS, CODES } from './cards.js';

export const DIFFICULTIES = {
  easy: { verifiers: 4, maxTier: 2, minTier3: 0 },
  medium: { verifiers: 5, maxTier: 3, minTier3: 1 },
  hard: { verifiers: 6, maxTier: 3, minTier3: 2 },
};

function rngFrom(text) {
  let s = createHash('sha256').update(text).digest().readUInt32LE(0);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Number of codes accepted by every rule in the list, optionally ignoring one of them.
function survivors(rules, skip = -1) {
  let n = 0;
  for (let c = 0; c < CODES.length; c++) {
    let ok = true;
    for (let r = 0; r < rules.length && ok; r++) if (r !== skip && !rules[r].mask[c]) ok = false;
    if (ok) n++;
  }
  return n;
}

// Builds a puzzle deterministically from (difficulty, seed, salt).
// Guarantees: exactly one code passes every verifier, and every verifier is needed
// (dropping any one of them leaves more than one possible code).
export function generate(difficulty, seed, salt = '') {
  const cfg = DIFFICULTIES[difficulty];
  if (!cfg) throw new Error(`unknown difficulty: ${difficulty}`);
  const rand = rngFrom(`${salt}|${difficulty}|${seed}`);
  const pick = (n) => Math.floor(rand() * n);
  const pool = CARDS.filter((c) => c.tier <= cfg.maxTier);

  for (let attempt = 0; attempt < 500000; attempt++) {
    const solution = pick(CODES.length);
    const deck = pool.slice();
    const chosen = [];
    while (chosen.length < cfg.verifiers) chosen.push(deck.splice(pick(deck.length), 1)[0]);
    if (chosen.filter((c) => c.tier === 3).length < cfg.minTier3) continue;

    const rules = [];
    for (const card of chosen) {
      const fits = card.rules.filter((r) => r.mask[solution]);
      if (!fits.length) break;
      rules.push(fits[pick(fits.length)]);
    }
    if (rules.length < chosen.length) continue;
    if (survivors(rules) !== 1) continue;
    if (rules.some((_, i) => survivors(rules, i) === 1)) continue;

    return {
      solution: CODES[solution],
      verifiers: chosen.map((card, i) => ({ card, rule: rules[i] })),
    };
  }
  throw new Error('could not generate a puzzle');
}
