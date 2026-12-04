export const KEYS = ['a', 'b', 'c'];
export const LETTERS = 'ABCDEF';
export const DIFFICULTIES = ['easy', 'medium', 'hard'];

const SHAPES = {
  a: '<rect x="3" y="3" width="18" height="18"/>',
  b: '<polygon points="12,2.5 22.5,21 1.5,21"/>',
  c: '<circle cx="12" cy="12" r="10"/>',
};
export const shape = (k) => `<span class="shape shape-${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${SHAPES[k]}</svg></span>`;
export const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
export const withShapes = (s) => s.replace(/\{([abc])\}/g, (_, k) => shape(k));
export const rich = (s) => withShapes(esc(s));

export const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(`boole:${key}`)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`boole:${key}`, JSON.stringify(value)); } catch { /* storage unavailable */ }
  },
  remove(key) {
    try { localStorage.removeItem(`boole:${key}`); } catch { /* storage unavailable */ }
  },
};

// GET when there is no body, POST otherwise. Failures carry the server's error code.
export async function api(path, body) {
  const res = await fetch(path, body === undefined ? undefined : {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'failed'), { code: data.error, status: res.status });
  return data;
}

export function randomSeed() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => alphabet[x % alphabet.length]).join('');
}

// Click handlers, keyed by an element's data-act (or a form's data-form). Filled in by each module.
export const actions = {};
// Set by main.js: go(url) navigates, refresh() redraws the header controls.
export const ui = { go() {}, refresh() {} };
export const main = () => document.getElementById('game');
