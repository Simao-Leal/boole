import test from 'node:test';
import assert from 'node:assert/strict';
import * as rooms from '../server/rooms.js';
import { puzzle } from '../server/puzzles.js';

test('a room runs from lobby to leaderboard', () => {
  const { code, hostKey } = rooms.create({ easy: 1, medium: 1, hard: 0 });
  const room = rooms.get(code);
  const ana = rooms.join(room, '  Ana  ').token;
  const rui = rooms.join(room, 'Rui').token;
  assert.throws(() => rooms.join(room, 'ana'), /name-taken/);
  assert.throws(() => rooms.level(room, ana, 0), /not-running/);
  assert.throws(() => rooms.start(room, 'wrong'), /not-host/);
  rooms.start(room, hostKey);

  // Round rules: one code per round, three tests, no verifier twice.
  rooms.test(room, ana, 0, [1, 2, 3], 0);
  assert.throws(() => rooms.test(room, ana, 0, [1, 2, 4], 1), /code-locked/);
  assert.throws(() => rooms.test(room, ana, 0, [1, 2, 3], 0), /already-tested/);
  rooms.test(room, ana, 0, [1, 2, 3], 1);
  rooms.test(room, ana, 0, [1, 2, 3], 2);
  assert.throws(() => rooms.test(room, ana, 0, [1, 2, 3], 3), /no-tests-left/);
  rooms.next(room, ana, 0);
  rooms.test(room, ana, 0, [5, 5, 5], 3);

  const solution = (n) => puzzle(room.levels[n].d, room.levels[n].seed).solution;
  assert.equal(rooms.solve(room, ana, 0, solution(0)).correct, true);
  assert.throws(() => rooms.solve(room, ana, 0, solution(0)), /level-finished/);
  assert.equal(rooms.solve(room, rui, 0, solution(0)).correct, true);
  const wrong = solution(1).map((x) => (x % 5) + 1);
  assert.equal(rooms.solve(room, rui, 1, wrong).correct, false);

  const b = rooms.board(room);
  assert.deepEqual(b.players.map((p) => p.name), ['Rui', 'Ana']); // same solved, Rui used fewer rounds
  assert.deepEqual(b.players[1], {
    id: b.players[1].id, name: 'Ana', solved: 1, rounds: 2, tests: 4,
    levels: [{ s: 'won', rounds: 2, tests: 4 }, { s: 'none', rounds: 0, tests: 0 }],
  });
  assert.equal(b.players[0].levels[1].s, 'lost');
  assert.ok(!JSON.stringify(b).includes(hostKey) && !JSON.stringify(b).includes(ana));

  rooms.end(room, hostKey);
  assert.throws(() => rooms.test(room, ana, 1, [1, 1, 1], 0), /not-running/);
  assert.throws(() => rooms.join(room, 'Late'), /room-ended/);
});

test('room creation validates the puzzle list', () => {
  assert.throws(() => rooms.create({ easy: 0 }), /bad-levels/);
  assert.throws(() => rooms.create({ easy: 15, medium: 15 }), /bad-levels/);
  assert.throws(() => rooms.create({ easy: 1.5 }), /bad-levels/);
});

test('a room can be built from puzzle codes', () => {
  const { code } = rooms.create({ easy: 3 }, ['e-abc123', ' H-XYZ9 ']);
  assert.deepEqual(rooms.get(code).levels, [{ d: 'easy', seed: 'ABC123' }, { d: 'hard', seed: 'XYZ9' }]);
  assert.throws(() => rooms.create({}, ['E-ABC', 'X-123']), /bad-codes/);
  assert.throws(() => rooms.create({}, ['EABC']), /bad-codes/);
});
