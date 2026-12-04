// Classroom rooms: a teacher creates a room with a list of puzzles, students join with a
// name, and the server keeps every student's rounds and tests so the leaderboard is trustworthy.
import { randomBytes, randomInt } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join as joinPath } from 'node:path';
import { DIFFICULTIES } from './generator.js';
import { httpError } from './http-error.js';
import { puzzle, publicVerifiers, solve as solvePuzzle } from './puzzles.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const SEED_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOMS = 500;
const MAX_PLAYERS = 200;
const MAX_LEVELS = 20;
const MAX_ROUNDS = 200;
const ROOM_TTL = 7 * 24 * 60 * 60 * 1000;

const DATA_DIR = process.env.DATA_DIR || null;
const FILE = DATA_DIR && joinPath(DATA_DIR, 'rooms.json');
const rooms = new Map();

if (FILE) {
  try {
    for (const room of JSON.parse(readFileSync(FILE, 'utf8'))) rooms.set(room.code, room);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Could not read saved rooms:', err.message);
  }
}

let saveTimer = null;
function save() {
  if (!FILE || saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      mkdirSync(DATA_DIR, { recursive: true });
      writeFileSync(`${FILE}.tmp`, JSON.stringify([...rooms.values()]));
      renameSync(`${FILE}.tmp`, FILE);
    } catch (err) {
      console.error('Could not save rooms:', err.message);
    }
  }, 500);
}

const pick = (chars, n) => Array.from({ length: n }, () => chars[randomInt(chars.length)]).join('');
const token = () => randomBytes(16).toString('hex');
const newLevel = () => ({ log: [], open: false, result: null, answered: null, checks: [] });
const testsIn = (lv) => lv.log.reduce((n, row) => n + Object.keys(row.res).length, 0);

// --- Rooms --------------------------------------------------------------------

// A puzzle code names one exact puzzle: the difficulty's letter and the seed, as in "E-ABC123".
// It is the same code solo play shows, so a teacher can try puzzles first and then list them.
const CODE_LETTERS = { E: 'easy', M: 'medium', H: 'hard' };
function fromCodes(codes) {
  if (!Array.isArray(codes) || codes.length > MAX_LEVELS) throw httpError(400, 'bad-codes');
  return codes.map((c) => {
    const m = typeof c === 'string' && /^([EMH])-([A-Z0-9]{1,16})$/.exec(c.trim().toUpperCase());
    if (!m) throw httpError(400, 'bad-codes');
    return { d: CODE_LETTERS[m[1]], seed: m[2] };
  });
}

export function create(counts, codes) {
  const now = Date.now();
  for (const [code, room] of rooms) if (now - room.created > ROOM_TTL) rooms.delete(code);
  if (rooms.size >= MAX_ROOMS) throw httpError(503, 'too-many-rooms');

  // Listed puzzle codes replace the random selection.
  const levels = codes?.length ? fromCodes(codes) : [];
  if (!levels.length) for (const d of Object.keys(DIFFICULTIES)) {
    const n = counts?.[d] ?? 0;
    if (!Number.isInteger(n) || n < 0 || n > MAX_LEVELS) throw httpError(400, 'bad-levels');
    for (let i = 0; i < n; i++) levels.push({ d, seed: pick(SEED_CHARS, 12) });
  }
  if (levels.length < 1 || levels.length > MAX_LEVELS) throw httpError(400, 'bad-levels');

  let code;
  do code = pick(LETTERS, 5); while (rooms.has(code));
  const room = { code, hostKey: token(), status: 'lobby', created: now, levels, players: [] };
  rooms.set(code, room);
  save();
  return { code, hostKey: room.hostKey };
}

export function get(code) {
  const room = rooms.get(code);
  if (!room) throw httpError(404, 'room-not-found');
  return room;
}

function summary(lv) {
  const s = lv.result || (lv.log.length ? 'playing' : 'none');
  return { s, rounds: lv.result ? Math.max(1, lv.log.length) : lv.log.length, tests: testsIn(lv) };
}

// The public leaderboard. Most puzzles solved first; ties go to fewer rounds, then fewer
// tests, counted over the solved puzzles.
export function board(room) {
  const players = room.players.map((p) => {
    const levels = p.levels.map(summary);
    const won = levels.filter((l) => l.s === 'won');
    return {
      id: p.id,
      name: p.name,
      levels,
      solved: won.length,
      rounds: won.reduce((n, l) => n + l.rounds, 0),
      tests: won.reduce((n, l) => n + l.tests, 0),
    };
  });
  players.sort((a, b) => b.solved - a.solved || a.rounds - b.rounds || a.tests - b.tests || a.name.localeCompare(b.name));
  return { code: room.code, status: room.status, levels: room.levels.map((l) => l.d), players };
}

function host(room, key) {
  if (typeof key !== 'string' || key !== room.hostKey) throw httpError(403, 'not-host');
}

export function start(room, key) {
  host(room, key);
  if (room.status === 'lobby') room.status = 'running';
  save();
  return board(room);
}

export function end(room, key) {
  host(room, key);
  room.status = 'ended';
  save();
  return board(room);
}

export function kick(room, key, playerId) {
  host(room, key);
  room.players = room.players.filter((p) => p.id !== playerId);
  save();
  return board(room);
}

// --- Players ------------------------------------------------------------------

export function join(room, rawName) {
  if (room.status === 'ended') throw httpError(409, 'room-ended');
  if (room.players.length >= MAX_PLAYERS) throw httpError(409, 'room-full');
  const name = typeof rawName === 'string' ? rawName.trim().replace(/\s+/g, ' ').slice(0, 24) : '';
  if (!name) throw httpError(400, 'bad-name');
  if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) throw httpError(409, 'name-taken');
  const player = { id: randomBytes(4).toString('hex'), token: token(), name, levels: room.levels.map(newLevel) };
  room.players.push(player);
  save();
  return { token: player.token, name };
}

function player(room, tok) {
  const p = typeof tok === 'string' && room.players.find((x) => x.token === tok);
  if (!p) throw httpError(401, 'not-in-room');
  return p;
}

export function me(room, tok) {
  const p = player(room, tok);
  return {
    name: p.name,
    status: room.status,
    levels: p.levels.map((lv, i) => ({ d: room.levels[i].d, ...summary(lv) })),
  };
}

function levelOf(room, p, n) {
  if (!Number.isInteger(n) || !p.levels[n]) throw httpError(404, 'level-not-found');
  return { lv: p.levels[n], pz: puzzle(room.levels[n].d, room.levels[n].seed) };
}

const view = (lv) => ({ log: lv.log, open: lv.open, result: lv.result, answered: lv.answered, checks: lv.checks });

export function level(room, tok, n) {
  const p = player(room, tok);
  if (room.status === 'lobby') throw httpError(409, 'not-running');
  const { lv, pz } = levelOf(room, p, n);
  return { d: room.levels[n].d, verifiers: publicVerifiers(pz), state: view(lv) };
}

function playing(room, tok, n) {
  const p = player(room, tok);
  if (room.status !== 'running') throw httpError(409, 'not-running');
  const found = levelOf(room, p, n);
  if (found.lv.result) throw httpError(409, 'level-finished');
  return found;
}

// One round is one code tested against up to three different verifiers.
export function test(room, tok, n, code, verifier) {
  const { lv, pz } = playing(room, tok, n);
  const v = pz.verifiers[verifier];
  if (!v) throw httpError(400, 'bad-verifier');
  let row = lv.open ? lv.log.at(-1) : null;
  if (row) {
    if (row.code.join() !== code.join()) throw httpError(409, 'code-locked');
    if (Object.keys(row.res).length >= 3) throw httpError(409, 'no-tests-left');
    if (verifier in row.res) throw httpError(409, 'already-tested');
  } else {
    if (lv.log.length >= MAX_ROUNDS) throw httpError(409, 'no-tests-left');
    row = { code, res: {} };
    lv.log.push(row);
    lv.open = true;
  }
  row.res[verifier] = v.rule.test(code);
  save();
  return { state: view(lv) };
}

export function next(room, tok, n) {
  const { lv } = playing(room, tok, n);
  lv.open = false;
  save();
  return { state: view(lv) };
}

// A student gets a single attempt at each puzzle.
export function solve(room, tok, n, code) {
  const { lv, pz } = playing(room, tok, n);
  const { correct, checks } = solvePuzzle(pz, code);
  Object.assign(lv, { result: correct ? 'won' : 'lost', answered: code, checks, open: false });
  save();
  return { correct, checks, state: view(lv) };
}
