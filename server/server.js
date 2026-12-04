import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, DIFFICULTIES } from './generator.js';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));

// The salt keeps solutions unpredictable from the seed alone. Set PUZZLE_SALT to a fixed
// value in production so a seed always gives the same puzzle across restarts.
const SALT = process.env.PUZZLE_SALT || randomBytes(16).toString('hex');
if (!process.env.PUZZLE_SALT) console.warn('PUZZLE_SALT not set: puzzles will change when the server restarts.');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const cache = new Map();
function puzzle(difficulty, seed) {
  if (!Object.hasOwn(DIFFICULTIES, difficulty)) throw httpError(400, 'unknown difficulty');
  if (typeof seed !== 'string' || !/^[A-Z0-9]{1,16}$/.test(seed)) throw httpError(400, 'bad seed');
  const key = `${difficulty}:${seed}`;
  let p = cache.get(key);
  if (!p) {
    p = generate(difficulty, seed, SALT);
    cache.set(key, p);
    if (cache.size > 5000) cache.delete(cache.keys().next().value);
  }
  return p;
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function readCode(code) {
  const ok = Array.isArray(code) && code.length === 3 && code.every((x) => Number.isInteger(x) && x >= 1 && x <= 5);
  if (!ok) throw httpError(400, 'bad code');
  return code;
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 2000) throw httpError(413, 'body too large');
  }
  try {
    return JSON.parse(body);
  } catch {
    throw httpError(400, 'bad json');
  }
}

async function api(req, url) {
  if (req.method === 'GET' && url.pathname === '/api/puzzle') {
    const p = puzzle(url.searchParams.get('d'), url.searchParams.get('s'));
    return {
      verifiers: p.verifiers.map(({ card }) => ({ title: card.title, rules: card.rules.map((r) => r.text) })),
    };
  }
  if (req.method === 'POST' && url.pathname === '/api/test') {
    const body = await readJson(req);
    const p = puzzle(body.d, body.s);
    const [a, b, c] = readCode(body.code);
    const v = p.verifiers[body.verifier];
    if (!v) throw httpError(400, 'bad verifier');
    return { pass: v.rule.test([a, b, c]) };
  }
  if (req.method === 'POST' && url.pathname === '/api/solve') {
    const body = await readJson(req);
    const p = puzzle(body.d, body.s);
    const code = readCode(body.code);
    return {
      correct: code.every((x, i) => x === p.solution[i]),
      checks: p.verifiers.map((v) => v.rule.test(code)),
    };
  }
  throw httpError(404, 'not found');
}

async function serveStatic(url, res) {
  const rel = normalize(url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname));
  const file = join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC)) throw httpError(403, 'forbidden');
  let data;
  try {
    data = await readFile(file);
  } catch {
    throw httpError(404, 'not found');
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
    res.end(JSON.stringify({ error: status === 500 ? 'server error' : err.message }));
  }
}).listen(PORT, () => console.log(`Boole listening on http://localhost:${PORT}`));
