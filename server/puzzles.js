import { randomBytes } from 'node:crypto';
import { generate, DIFFICULTIES } from './generator.js';
import { httpError } from './http-error.js';

// The salt keeps solutions unpredictable from the seed alone. Set PUZZLE_SALT to a fixed
// value in production so a seed always gives the same puzzle across restarts.
const SALT = process.env.PUZZLE_SALT || randomBytes(16).toString('hex');
if (!process.env.PUZZLE_SALT) console.warn('PUZZLE_SALT not set: puzzles will change when the server restarts.');

const cache = new Map();

export function puzzle(difficulty, seed) {
  if (!Object.hasOwn(DIFFICULTIES, difficulty)) throw httpError(400, 'bad-difficulty');
  if (typeof seed !== 'string' || !/^[A-Z0-9]{1,16}$/.test(seed)) throw httpError(400, 'bad-seed');
  const key = `${difficulty}:${seed}`;
  let p = cache.get(key);
  if (!p) {
    p = generate(difficulty, seed, SALT);
    cache.set(key, p);
    if (cache.size > 5000) cache.delete(cache.keys().next().value);
  }
  return p;
}

// What a player is allowed to see: the cards, never the chosen rules or the solution.
export const publicVerifiers = (p) =>
  p.verifiers.map(({ card }) => ({ title: card.title, rules: card.rules.map((r) => r.text) }));

export const solve = (p, code) => ({
  correct: code.every((x, i) => x === p.solution[i]),
  checks: p.verifiers.map((v) => v.rule.test(code)),
});
