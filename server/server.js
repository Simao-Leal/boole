import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { httpError } from './http-error.js';
import { puzzle, publicVerifiers, solve } from './puzzles.js';
import * as rooms from './rooms.js';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function readCode(code) {
  const ok = Array.isArray(code) && code.length === 3 && code.every((x) => Number.isInteger(x) && x >= 1 && x <= 5);
  if (!ok) throw httpError(400, 'bad-code');
  return code;
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 2000) throw httpError(413, 'body-too-large');
  }
  try {
    const data = JSON.parse(body || '{}');
    if (data && typeof data === 'object') return data;
  } catch { /* fall through */ }
  throw httpError(400, 'bad-json');
}

async function api(req, url) {
  const path = url.pathname;
  const post = req.method === 'POST';
  if (req.method !== 'GET' && !post) throw httpError(405, 'bad-method');

  // Solo play: the puzzle is identified by difficulty and seed.
  if (!post && path === '/api/puzzle') {
    return { verifiers: publicVerifiers(puzzle(url.searchParams.get('d'), url.searchParams.get('s'))) };
  }
  if (post && path === '/api/test') {
    const body = await readJson(req);
    const v = puzzle(body.d, body.s).verifiers[body.verifier];
    if (!v) throw httpError(400, 'bad-verifier');
    return { pass: v.rule.test(readCode(body.code)) };
  }
  if (post && path === '/api/solve') {
    const body = await readJson(req);
    return solve(puzzle(body.d, body.s), readCode(body.code));
  }

  // Classroom rooms.
  if (post && path === '/api/rooms') {
    const body = await readJson(req);
    return rooms.create(body.levels, body.codes);
  }
  const m = /^\/api\/rooms\/([A-Z]{5})(?:\/(.+))?$/.exec(path);
  if (!m) throw httpError(404, 'not-found');
  const room = rooms.get(m[1]);
  const rest = m[2] || '';

  if (!post) {
    const tok = url.searchParams.get('t');
    if (!rest) return rooms.board(room);
    if (rest === 'me') return rooms.me(room, tok);
    const lv = /^levels\/(\d{1,2})$/.exec(rest);
    if (lv) return rooms.level(room, tok, Number(lv[1]));
    throw httpError(404, 'not-found');
  }

  const body = await readJson(req);
  if (rest === 'join') return rooms.join(room, body.name);
  if (rest === 'start') return rooms.start(room, body.hostKey);
  if (rest === 'end') return rooms.end(room, body.hostKey);
  if (rest === 'kick') return rooms.kick(room, body.hostKey, body.playerId);
  const lv = /^levels\/(\d{1,2})\/(test|next|solve)$/.exec(rest);
  if (!lv) throw httpError(404, 'not-found');
  const n = Number(lv[1]);
  if (lv[2] === 'test') return rooms.test(room, body.token, n, readCode(body.code), body.verifier);
  if (lv[2] === 'next') return rooms.next(room, body.token, n);
  return rooms.solve(room, body.token, n, readCode(body.code));
}

async function serveStatic(url, res) {
  const rel = normalize(url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname));
  const file = join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC)) throw httpError(403, 'forbidden');
  let data;
  try {
    data = await readFile(file);
  } catch {
    throw httpError(404, 'not-found');
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(data);
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      const out = await api(req, url);
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(out));
    } else {
      await serveStatic(url, res);
    }
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: status === 500 ? 'server-error' : err.message }));
  }
}).listen(PORT, () => console.log(`Boole listening on http://localhost:${PORT}`));
