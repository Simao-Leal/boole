import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, CODES } from '../server/cards.js';
import { generate, DIFFICULTIES } from '../server/generator.js';

test('every rule accepts some codes but not all, and rules on a card differ', () => {
  for (const card of CARDS) {
    const seen = new Set();
    for (const r of card.rules) {
      const n = r.mask.filter(Boolean).length;
      assert.ok(n > 0 && n < CODES.length, `${card.id}: "${r.text.en}" accepts ${n} codes`);
      seen.add(r.mask.join());
    }
    assert.equal(seen.size, card.rules.length, `${card.id} has duplicate rules`);
  }
});

for (const [name, cfg] of Object.entries(DIFFICULTIES)) {
  test(`${name} puzzles have one solution and no spare verifier`, () => {
    for (let i = 0; i < 300; i++) {
      const p = generate(name, `T${i}`, 'salt');
      assert.equal(p.verifiers.length, cfg.verifiers);
      assert.equal(new Set(p.verifiers.map((v) => v.card.id)).size, cfg.verifiers);
      const passing = (skip) =>
        CODES.filter((c) => p.verifiers.every((v, j) => j === skip || v.rule.test(c)));
      assert.deepEqual(passing(-1), [p.solution]);
      for (let j = 0; j < cfg.verifiers; j++) assert.ok(passing(j).length > 1);
    }
  });
}

test('the same seed gives the same puzzle', () => {
  const a = generate('medium', 'ABC', 's');
  const b = generate('medium', 'ABC', 's');
  assert.deepEqual(a.solution, b.solution);
  assert.deepEqual(a.verifiers.map((v) => v.card.id), b.verifiers.map((v) => v.card.id));
});
