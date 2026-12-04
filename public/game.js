// The puzzle board: verifier cards, code picker, test log, notes and the answer modal.
// It is driven by a "session", which says where tests and answers are sent:
//   key      localStorage key for this puzzle's progress and notes
//   sheet()  the line of text above the cards
//   load()   -> { verifiers, state? }
//   test(code, i) -> { pass } | { state }      next?() -> { state }
//   solve(code)   -> { correct, checks, state? }
//   retry    whether a wrong answer may be retried
//   done     { act, label() }: the main button once the puzzle is finished
//   finished?()  called when an answer has been given
// A session that returns `state` keeps the rounds on the server (classroom rooms).
import { KEYS, LETTERS, actions, esc, main, rich, shape, store } from './util.js';
import { errText, getLang as lang, t } from './i18n.js';

let session = null, puzzle = null, state = null, modal = null, busy = false, notice = '';

const answerDialog = document.getElementById('answer');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freshState = () => ({ code: [0, 0, 0], round: 1, tested: [], log: [], struck: {}, notes: {}, queries: 0, result: null, answered: null, checks: [] });
const saveState = () => store.set(session.key, state);
const codeReady = () => state.code.every(Boolean);
const codeText = (code) => code.join(' ');
const score = () => ({ r: Math.max(1, state.log.length), q: state.queries });
const revealing = () => modal?.phase === 'result' && modal.shown <= state.checks.length;

// Copies the server's record of this puzzle over the local one.
function applyServer(sv) {
  const last = sv.log.at(-1);
  state.log = sv.log;
  state.tested = sv.open ? Object.keys(last.res).map(Number) : [];
  state.round = sv.log.length + (sv.open ? 0 : 1);
  if (sv.open) state.code = [...last.code];
  state.queries = sv.log.reduce((n, row) => n + Object.keys(row.res).length, 0);
  state.result = sv.result;
  state.answered = sv.answered;
  state.checks = sv.checks;
}

export async function mountGame(newSession) {
  closeGame();
  session = newSession;
  state = { ...freshState(), ...store.get(session.key, {}) };
  main().className = 'game';
  main().innerHTML = `<p class="sheet-title">${t('loading')}</p>`;
  const mine = session;
  try {
    const loaded = await session.load();
    if (session !== mine) return;
    puzzle = loaded;
    if (loaded.state) applyServer(loaded.state);
    renderGame();
  } catch (e) {
    if (session === mine) main().innerHTML = `<p class="error">${e.code ? errText(e) : t('loadError')}</p>`;
  }
}

export function closeGame() {
  session = null; puzzle = null; notice = ''; busy = false;
  closeAnswer();
}

function closeAnswer() {
  modal = null;
  if (answerDialog.open) answerDialog.close();
}
answerDialog.addEventListener('cancel', (e) => { if (revealing()) e.preventDefault(); });
answerDialog.addEventListener('close', () => { modal = null; });

// --- Actions ----------------------------------------------------------------

async function testVerifier(i) {
  if (busy || state.result || !codeReady() || state.tested.length >= 3 || state.tested.includes(i)) return;
  busy = true; notice = '';
  const mine = session;
  try {
    const r = await session.test(state.code, i);
    if (session !== mine) return;
    if (r.state) {
      applyServer(r.state);
    } else {
      if (!state.tested.length) state.log.push({ code: [...state.code], res: {} });
      state.log.at(-1).res[i] = r.pass;
      state.tested.push(i);
      state.queries++;
    }
    saveState();
  } catch (e) {
    if (session !== mine) return;
    notice = errText(e);
  }
  busy = false;
  renderGame();
}

async function nextRound() {
  if (busy || state.result || !state.tested.length) return;
  const mine = session;
  if (session.next) {
    busy = true; notice = '';
    try {
      const r = await session.next();
      if (session !== mine) return;
      applyServer(r.state);
    } catch (e) {
      if (session !== mine) return;
      notice = errText(e);
    }
    busy = false;
  } else {
    state.round++;
    state.tested = [];
  }
  saveState();
  renderGame();
}

async function answer() {
  if (busy || state.result || !modal?.code?.every(Boolean)) return;
  busy = true; modal.error = '';
  const mine = session;
  try {
    const r = await session.solve(modal.code);
    if (session !== mine) return;
    state.result = r.correct ? 'won' : 'lost';
    state.answered = [...modal.code];
    state.checks = r.checks;
    if (r.state) applyServer(r.state);
    saveState();
    session.finished?.(r.correct);
  } catch (e) {
    if (session !== mine) return;
    modal.error = errText(e);
    busy = false;
    renderAnswer();
    return;
  }
  busy = false;
  // The verifiers answer one at a time, then the verdict appears.
  const reveal = modal = { phase: 'result', shown: 0 };
  renderAnswer();
  while (modal === reveal && revealing()) {
    await sleep(750);
    reveal.shown++;
    if (modal === reveal) renderAnswer();
  }
  if (session === mine) renderGame();
}

const local = (fn) => (el) => {
  if (!puzzle) return;
  fn(el);
  saveState();
  renderGame();
};

Object.assign(actions, {
  digit: local((el) => {
    if (!state.tested.length && !state.result) state.code[+el.dataset.i] = +el.dataset.v;
  }),
  strike: local((el) => { state.struck[el.dataset.k] = !state.struck[el.dataset.k]; }),
  note: local((el) => { state.notes[el.dataset.k] = !state.notes[el.dataset.k]; }),
  test: (el) => testVerifier(+el.dataset.i),
  next: nextRound,
  ask() {
    if (!puzzle) return;
    modal = state.result ? { phase: 'result', shown: Infinity } : { phase: 'pick', code: [0, 0, 0] };
    renderAnswer();
    answerDialog.showModal();
  },
  adigit(el) { modal.code[+el.dataset.i] = +el.dataset.v; renderAnswer(); },
  cancel() { if (!revealing()) closeAnswer(); },
  answer,
  retry() {
    if (!session?.retry) return;
    state = freshState();
    closeAnswer();
    saveState();
    renderGame();
  },
});

// --- Rendering --------------------------------------------------------------

function verifierCard(v, i) {
  const letter = LETTERS[i];
  const current = state.tested.includes(i) ? state.log.at(-1).res[i] : null;
  const canTest = !state.result && codeReady() && state.tested.length < 3 && current === null && !busy;
  return `<article class="verifier">
    <header class="verifier-head"><span class="letter">${letter}</span><h3>${rich(v.title[lang()])}</h3></header>
    <ul class="rules">${v.rules.map((r, j) =>
      `<li><button class="rule" data-act="strike" data-k="${i}-${j}" aria-pressed="${!!state.struck[`${i}-${j}`]}">${rich(r[lang()])}</button></li>`).join('')}</ul>
    <footer class="verifier-foot">
      <button class="btn" data-act="test" data-i="${i}" ${canTest ? '' : 'disabled'}>${t('test', { l: letter })}</button>
      ${current === null ? '' : `<span class="mark ${current ? 'mark-yes' : 'mark-no'}">${current ? '✓' : '✗'}</span>`}
    </footer>
  </article>`;
}

function dials(code, act, locked) {
  return `<div class="dials">${KEYS.map((k, i) => `<div class="dial dial-${k}">${shape(k)}<div class="dial-digits">${[1, 2, 3, 4, 5].map((v) =>
    `<button class="digit" data-act="${act}" data-i="${i}" data-v="${v}" aria-pressed="${code[i] === v}" ${locked ? 'disabled' : ''}>${v}</button>`).join('')}</div></div>`).join('')}</div>`;
}

const doneButtons = () => `${session.retry && state.result === 'lost' ? `<button class="btn" data-act="retry">${t('retry')}</button>` : ''}
  <button class="btn btn-main" data-act="${session.done.act}">${session.done.label()}</button>`;

function codePanel() {
  const locked = state.tested.length > 0 || !!state.result;
  let status, buttons;
  if (state.result && !revealing()) {
    status = `<p class="outcome outcome-${state.result}">${t(state.result, { code: codeText(state.answered) })}</p>`;
    buttons = `<button class="btn" data-act="ask">${t('seeResult')}</button>${doneButtons()}`;
  } else {
    const left = 3 - state.tested.length;
    status = `<p class="hint">${!codeReady() ? t('pickFirst') : t(left ? 'testsLeft' : 'noTestsLeft', { r: state.round, n: left })}</p>`;
    buttons = `${state.tested.length ? `<button class="btn btn-main" data-act="next" ${busy ? 'disabled' : ''}>${t('nextRound', { r: state.round + 1 })}</button>` : ''}
      <button class="btn" data-act="ask" ${state.result ? 'disabled' : ''}>${t('answer')}</button>`;
  }
  return `<section class="panel panel-code">
    <h2>${t('yourCode')}</h2>
    ${state.result ? status : ''}
    ${dials(state.code, 'digit', locked)}
    ${state.result ? '' : status}
    ${notice ? `<p class="hint error">${esc(notice)}</p>` : ''}
    <div class="actions">${buttons}</div>
  </section>`;
}

function logPanel() {
  const n = puzzle.verifiers.length;
  const rows = state.log.map((row, r) => `<tr>
    <td class="round">${r + 1}</td>
    ${row.code.map((v, i) => `<td class="code-${KEYS[i]}">${v}</td>`).join('')}
    ${Array.from({ length: n }, (_, i) => (i in row.res
      ? `<td class="${row.res[i] ? 'mark-yes' : 'mark-no'}">${row.res[i] ? '✓' : '✗'}</td>` : '<td></td>')).join('')}
  </tr>`).join('');
  return `<section class="panel">
    <h2>${t('log')}</h2>
    ${state.log.length ? `<table class="log">
      <thead><tr><th scope="col" aria-label="${t('round')}"></th>${KEYS.map((k) => `<th scope="col">${shape(k)}</th>`).join('')}
        ${Array.from({ length: n }, (_, i) => `<th scope="col">${LETTERS[i]}</th>`).join('')}</tr></thead>
      <tbody>${rows}</tbody></table>` : `<p class="hint">${t('logEmpty')}</p>`}
  </section>`;
}

function notesPanel() {
  return `<section class="panel">
    <h2>${t('notes')}</h2>
    <div class="notes">${KEYS.map((k) => `<div class="notes-row">${shape(k)}${[1, 2, 3, 4, 5].map((v) =>
      `<button class="note" data-act="note" data-k="${k}${v}" aria-pressed="${!!state.notes[`${k}${v}`]}">${v}</button>`).join('')}</div>`).join('')}</div>
    <p class="hint">${t('notesHint')}</p>
  </section>`;
}

function renderAnswer() {
  if (!modal || !puzzle) return;
  const body = document.getElementById('answer-body');
  if (modal.phase === 'pick') {
    body.innerHTML = `<h2>${t('answer')}</h2>
      <p>${t('answerWarn')}</p>
      ${dials(modal.code, 'adigit', busy)}
      ${modal.error ? `<p class="hint error">${esc(modal.error)}</p>` : ''}
      <div class="actions">
        <button class="btn" data-act="cancel">${t('cancel')}</button>
        <button class="btn btn-main" data-act="answer" ${modal.code.every(Boolean) && !busy ? '' : 'disabled'}>${t('submit')}</button>
      </div>`;
    return;
  }
  const done = modal.shown > state.checks.length;
  const won = state.result === 'won';
  body.innerHTML = `
    <div class="answer-code">${state.answered.map((v, i) => `<span>${shape(KEYS[i])}${v}</span>`).join('')}</div>
    <table class="log checks">
      <thead><tr>${state.checks.map((_, i) => `<th scope="col">${LETTERS[i]}</th>`).join('')}</tr></thead>
      <tbody><tr>${state.checks.map((ok, i) => (i < modal.shown
        ? `<td class="${ok ? 'mark-yes' : 'mark-no'}">${ok ? '✓' : '✗'}</td>` : '<td><span class="spinner"></span></td>')).join('')}</tr></tbody>
    </table>
    <p class="verdict ${won ? 'mark-yes' : 'mark-no'}">${done ? (won ? '✓' : '✗') : '<span class="spinner"></span>'}</p>
    <div class="${done ? '' : 'waiting'}">
      <p class="verdict-text">${won ? t('score', score()) : t('lost', { code: codeText(state.answered) })}</p>
      <div class="actions">
        <button class="btn" data-act="cancel">${t('closeAnswer')}</button>
        ${doneButtons()}
      </div>
    </div>`;
}

export function renderGame() {
  if (!puzzle) return;
  main().className = 'game';
  main().innerHTML = `
    <p class="sheet-title">${session.sheet()}</p>
    <div class="verifiers">${puzzle.verifiers.map(verifierCard).join('')}</div>
    <aside class="desk">${codePanel()}${logPanel()}${notesPanel()}</aside>`;
  renderAnswer();
}
