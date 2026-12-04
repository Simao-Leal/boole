const TEXT = {
  en: {
    easy: 'Easy', medium: 'Medium', hard: 'Hard',
    newPuzzle: 'New puzzle', daily: "Today's puzzle", how: 'How to play', close: 'Got it',
    solved: 'Solved: {n}',
    sheet: '<strong>{d}</strong> puzzle {s}. Exactly one code passes every verifier.',
    yourCode: 'Your code',
    test: 'Test {l}',
    pickFirst: 'Choose a digit for each shape, then test it against up to three verifiers.',
    testsLeft: 'Round {r}: {n} of 3 tests left with this code.',
    noTestsLeft: 'Round {r}: no tests left with this code.',
    nextRound: 'Start round {r}',
    answer: 'Give your answer',
    answerWarn: 'You only get one attempt at the answer. If you are not sure yet, test more codes against the verifiers first.',
    submit: 'Submit answer',
    seeResult: 'See the result',
    score: 'Rounds: {r} | Tests: {q}',
    closeAnswer: 'Close',
    cancel: 'Cancel',
    won: '{code} is the code!',
    lost: '{code} is not the code.',
    retry: 'Try this puzzle again',
    log: 'Tests so far',
    logEmpty: 'Your test results will be written here.',
    round: 'Round',
    notes: 'Digit notes',
    notesHint: 'Cross out digits you have ruled out. On the cards, click a rule to cross it out.',
    loadError: 'The puzzle could not be loaded. Check your connection and reload the page.',
    testError: 'The test did not go through. Try again.',
    help: `<h2>How to play</h2>
      <ol>
        <li>The secret code has three digits from 1 to 5, one for each shape: {a} {b} {c}.</li>
        <li>Each verifier checks <em>one</em> of the rules on its card, and you don't know which. Only one code passes all the verifiers.</li>
        <li>Choose a code and test it against up to three verifiers. A verifier answers ✓ if your code follows its secret rule and ✗ if it doesn't.</li>
        <li>Start a new round to test a different code. Use the answers to work out each verifier's rule, and from the rules, the code.</li>
        <li>When you are sure, give your answer. Fewer rounds is better; fewer tests breaks ties.</li>
      </ol>`,
  },
  pt: {
    easy: 'Fácil', medium: 'Médio', hard: 'Difícil',
    newPuzzle: 'Novo desafio', daily: 'Desafio de hoje', how: 'Como jogar', close: 'Percebi',
    solved: 'Resolvidos: {n}',
    sheet: 'Desafio <strong>{d}</strong> {s}. Só um código passa em todos os verificadores.',
    yourCode: 'O teu código',
    test: 'Testar {l}',
    pickFirst: 'Escolhe um algarismo para cada forma e testa-o em até três verificadores.',
    testsLeft: 'Ronda {r}: restam {n} de 3 testes com este código.',
    noTestsLeft: 'Ronda {r}: não restam testes com este código.',
    nextRound: 'Começar ronda {r}',
    answer: 'Dar a resposta',
    answerWarn: 'Atenção: só tens uma tentativa para acertar no código! Se ainda não tens a certeza, testa mais códigos nos verificadores.',
    submit: 'Submeter',
    seeResult: 'Ver o resultado',
    score: 'Rondas: {r} | Testes: {q}',
    closeAnswer: 'Fechar',
    cancel: 'Cancelar',
    won: '{code} é o código!',
    lost: '{code} não é o código.',
    retry: 'Tentar este desafio outra vez',
    log: 'Testes feitos',
    logEmpty: 'Os resultados dos teus testes ficam escritos aqui.',
    round: 'Ronda',
    notes: 'Notas dos algarismos',
    notesHint: 'Risca os algarismos que já excluíste. Nas cartas, clica numa regra para a riscar.',
    loadError: 'Não foi possível carregar o desafio. Verifica a ligação e recarrega a página.',
    testError: 'O teste não foi enviado. Tenta outra vez.',
    help: `<h2>Como jogar</h2>
      <ol>
        <li>O código secreto tem três algarismos de 1 a 5, um para cada forma: {a} {b} {c}.</li>
        <li>Cada verificador confere <em>uma</em> das regras da sua carta, e tu não sabes qual. Só um código passa em todos os verificadores.</li>
        <li>Escolhe um código e testa-o em até três verificadores. O verificador responde ✓ se o código cumpre a sua regra secreta e ✗ se não cumpre.</li>
        <li>Começa uma nova ronda para testar outro código. Usa as respostas para descobrir a regra de cada verificador e, com as regras, o código.</li>
        <li>Quando tiveres a certeza, dá a tua resposta. Menos rondas é melhor; menos testes desempata.</li>
      </ol>`,
  },
};

const SHAPES = {
  a: '<rect x="3" y="3" width="18" height="18"/>',
  b: '<polygon points="12,2.5 22.5,21 1.5,21"/>',
  c: '<circle cx="12" cy="12" r="10"/>',
};
const KEYS = ['a', 'b', 'c'];
const LETTERS = 'ABCDEF';
const DIFFICULTIES = ['easy', 'medium', 'hard'];

const shape = (k) => `<span class="shape shape-${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${SHAPES[k]}</svg></span>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const withShapes = (s) => s.replace(/\{([abc])\}/g, (_, k) => shape(k));
const rich = (s) => withShapes(esc(s));

const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(`boole:${key}`)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`boole:${key}`, JSON.stringify(value)); } catch { /* storage unavailable */ }
  },
};

let lang = store.get('lang', navigator.language?.startsWith('pt') ? 'pt' : 'en');
const t = (key, vars = {}) => TEXT[lang][key].replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

let difficulty, seed, puzzle, state, modal = null, busy = false, notice = '';

const freshState = () => ({ code: [0, 0, 0], round: 1, tested: [], log: [], struck: {}, notes: {}, queries: 0, result: null, answered: null, checks: [] });
const saveState = () => store.set(`game:${difficulty}:${seed}`, state);

function randomSeed() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => alphabet[x % alphabet.length]).join('');
}
function dailySeed() {
  const d = new Date();
  return `D${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

async function post(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function open(d, s, push = true) {
  difficulty = DIFFICULTIES.includes(d) ? d : store.get('difficulty', 'easy');
  seed = /^[A-Z0-9]{1,16}$/.test(s || '') ? s : randomSeed();
  store.set('difficulty', difficulty);
  const url = `/?d=${difficulty}&s=${seed}`;
  if (push && location.pathname + location.search !== url) history.pushState(null, '', url);
  else history.replaceState(null, '', url);

  puzzle = null; notice = ''; closeAnswer();
  state = { ...freshState(), ...store.get(`game:${difficulty}:${seed}`, {}) };
  renderControls();
  try {
    const res = await fetch(`/api/puzzle?d=${difficulty}&s=${seed}`);
    if (!res.ok) throw new Error(res.status);
    puzzle = await res.json();
    render();
  } catch {
    document.getElementById('game').innerHTML = `<p class="error">${t('loadError')}</p>`;
  }
}

// --- Actions ----------------------------------------------------------------

const codeReady = () => state.code.every(Boolean);
const codeText = (code) => code.join(' ');

async function testVerifier(i) {
  if (busy || state.result || !codeReady() || state.tested.length >= 3 || state.tested.includes(i)) return;
  busy = true; notice = '';
  try {
    const { pass } = await post('/api/test', { d: difficulty, s: seed, code: state.code, verifier: i });
    if (!state.tested.length) state.log.push({ code: [...state.code], res: {} });
    state.log.at(-1).res[i] = pass;
    state.tested.push(i);
    state.queries++;
    saveState();
  } catch {
    notice = t('testError');
  }
  busy = false;
  render();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const answerDialog = document.getElementById('answer');
const revealing = () => modal?.phase === 'result' && modal.shown <= state.checks.length;

function closeAnswer() {
  modal = null;
  if (answerDialog.open) answerDialog.close();
}
answerDialog.addEventListener('cancel', (e) => { if (revealing()) e.preventDefault(); });
answerDialog.addEventListener('close', () => { modal = null; });

async function answer() {
  if (busy || state.result || !modal?.code?.every(Boolean)) return;
  busy = true; modal.error = '';
  try {
    const { correct, checks } = await post('/api/solve', { d: difficulty, s: seed, code: modal.code });
    state.result = correct ? 'won' : 'lost';
    state.answered = [...modal.code];
    state.checks = checks;
    saveState();
    if (correct) {
      const done = store.get('solved', []);
      const id = `${difficulty}:${seed}`;
      if (!done.includes(id)) store.set('solved', [...done, id]);
    }
  } catch {
    modal.error = t('testError');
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
  render(); renderControls();
}

const ACTIONS = {
  digit(el) {
    if (state.tested.length || state.result) return;
    state.code[+el.dataset.i] = +el.dataset.v;
  },
  test: (el) => testVerifier(+el.dataset.i),
  next() { state.round++; state.tested = []; },
  strike(el) { state.struck[el.dataset.k] = !state.struck[el.dataset.k]; },
  note(el) { state.notes[el.dataset.k] = !state.notes[el.dataset.k]; },
  ask() {
    modal = state.result ? { phase: 'result', shown: Infinity } : { phase: 'pick', code: [0, 0, 0] };
    renderAnswer();
    answerDialog.showModal();
  },
  adigit(el) { modal.code[+el.dataset.i] = +el.dataset.v; },
  cancel() { if (!revealing()) closeAnswer(); },
  answer,
  retry() { state = freshState(); closeAnswer(); },
  difficulty: (el) => open(el.dataset.d, randomSeed()),
  new: () => open(difficulty, randomSeed()),
  daily: () => open(difficulty, dailySeed()),
  lang() { lang = lang === 'en' ? 'pt' : 'en'; store.set('lang', lang); renderControls(); },
  help() { document.getElementById('help').showModal(); },
};

const SELF_RENDERING = ['test', 'answer', 'difficulty', 'new', 'daily', 'help', 'lang'];
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  ACTIONS[el.dataset.act](el);
  if (puzzle && !SELF_RENDERING.includes(el.dataset.act)) { saveState(); render(); renderAnswer(); }
});
window.addEventListener('popstate', () => {
  const p = new URLSearchParams(location.search);
  open(p.get('d'), p.get('s'), false);
});

// --- Rendering --------------------------------------------------------------

function renderControls() {
  document.documentElement.lang = lang;
  document.getElementById('wordmark-shapes').innerHTML = KEYS.map(shape).join('');
  const solved = store.get('solved', []).length;
  document.getElementById('controls').innerHTML = `
    ${solved ? `<span class="tally">${t('solved', { n: solved })}</span>` : ''}
    <div class="segmented">${DIFFICULTIES.map((d) =>
      `<button data-act="difficulty" data-d="${d}" aria-pressed="${d === difficulty}">${t(d)}</button>`).join('')}</div>
    <button class="btn" data-act="new">${t('newPuzzle')}</button>
    <button class="btn" data-act="daily">${t('daily')}</button>
    <button class="btn btn-plain" data-act="help">${t('how')}</button>
    <button class="btn btn-plain" data-act="lang" lang="${lang === 'en' ? 'pt' : 'en'}">${lang === 'en' ? 'Português' : 'English'}</button>`;
  document.getElementById('help-body').innerHTML = withShapes(TEXT[lang].help);
  document.getElementById('help-close').textContent = t('close');
  if (puzzle) { render(); renderAnswer(); }
}

function verifierCard(v, i) {
  const letter = LETTERS[i];
  const current = state.tested.includes(i) ? state.log.at(-1).res[i] : null;
  const canTest = !state.result && codeReady() && state.tested.length < 3 && current === null && !busy;
  return `<article class="verifier">
    <header class="verifier-head"><span class="letter">${letter}</span><h3>${rich(v.title[lang])}</h3></header>
    <ul class="rules">${v.rules.map((r, j) =>
      `<li><button class="rule" data-act="strike" data-k="${i}-${j}" aria-pressed="${!!state.struck[`${i}-${j}`]}">${rich(r[lang])}</button></li>`).join('')}</ul>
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

const score = () => ({ r: Math.max(1, state.log.length), q: state.queries });

function codePanel() {
  const locked = state.tested.length > 0 || !!state.result;
  let status, actions;
  if (state.result && !revealing()) {
    status = `<p class="outcome outcome-${state.result}">${t(state.result, { code: codeText(state.answered), ...score() })}</p>`;
    actions = `<button class="btn" data-act="ask">${t('seeResult')}</button>
      ${state.result === 'lost' ? `<button class="btn" data-act="retry">${t('retry')}</button>` : ''}
      <button class="btn btn-main" data-act="new">${t('newPuzzle')}</button>`;
  } else {
    const left = 3 - state.tested.length;
    status = `<p class="hint">${!codeReady() ? t('pickFirst') : t(left ? 'testsLeft' : 'noTestsLeft', { r: state.round, n: left })}</p>`;
    actions = `${state.tested.length ? `<button class="btn btn-main" data-act="next">${t('nextRound', { r: state.round + 1 })}</button>` : ''}
      <button class="btn" data-act="ask" ${state.result ? 'disabled' : ''}>${t('answer')}</button>`;
  }
  return `<section class="panel">
    <h2>${t('yourCode')}</h2>
    ${state.result ? status : ''}
    ${dials(state.code, 'digit', locked)}
    ${state.result ? '' : status}
    ${notice ? `<p class="hint error">${notice}</p>` : ''}
    <div class="actions">${actions}</div>
  </section>`;
}

function renderAnswer() {
  if (!modal) return;
  const body = document.getElementById('answer-body');
  if (modal.phase === 'pick') {
    body.innerHTML = `<h2>${t('answer')}</h2>
      <p>${t('answerWarn')}</p>
      ${dials(modal.code, 'adigit', busy)}
      ${modal.error ? `<p class="hint error">${modal.error}</p>` : ''}
      <div class="actions">
        <button class="btn" data-act="cancel">${t('cancel')}</button>
        <button class="btn btn-main" data-act="answer" ${modal.code.every(Boolean) && !busy ? '' : 'disabled'}>${t('submit')}</button>
      </div>`;
    return;
  }
  const n = state.checks.length;
  const done = modal.shown > n;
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
        ${won ? '' : `<button class="btn" data-act="retry">${t('retry')}</button>`}
        <button class="btn btn-main" data-act="new">${t('newPuzzle')}</button>
      </div>
    </div>`;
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

function render() {
  document.getElementById('game').innerHTML = `
    <p class="sheet-title">${t('sheet', { d: t(difficulty).toLowerCase(), s: esc(seed) })}</p>
    <div class="verifiers">${puzzle.verifiers.map(verifierCard).join('')}</div>
    <aside class="desk">${codePanel()}${logPanel()}${notesPanel()}</aside>`;
}

const params = new URLSearchParams(location.search);
open(params.get('d'), params.get('s'), false);
