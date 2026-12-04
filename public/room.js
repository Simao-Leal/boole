// The student's side of a classroom room, and the page where rooms are joined or created.
import { DIFFICULTIES, actions, api, esc, main, store, ui } from './util.js';
import { errText, t } from './i18n.js';
import { closeGame, mountGame, renderGame } from './game.js';

let code = '', auth = null, me = null, playing = null, error = '', draft = {}, timer = null, run = 0, drawn = '';

function stopPolling() {
  clearInterval(timer);
  timer = null;
}

async function poll() {
  const mine = run;
  try {
    const r = await api(`/api/rooms/${code}/me?t=${auth.token}`);
    if (mine !== run) return;
    me = r;
  } catch (e) {
    if (mine !== run) return;
    if (e.status !== 401 && e.status !== 404) return; // a network blip: keep what we have
    store.remove(`room:${code}`);
    auth = null; me = null; playing = null; error = errText(e);
    stopPolling();
    closeGame();
    ui.refresh();
  }
  if (playing === null) render();
}

function startPolling() {
  stopPolling();
  poll();
  timer = setInterval(poll, 3000);
}

function session(n) {
  const base = `/api/rooms/${code}/levels/${n}`;
  const { token } = auth;
  return {
    key: `room:${code}:${n}`,
    sheet: () => t('roomSheet', { n: n + 1, total: me.levels.length, d: t(me.levels[n].d).toLowerCase() }),
    load: () => api(`${base}?t=${token}`),
    test: (c, verifier) => api(`${base}/test`, { token, code: c, verifier }),
    next: () => api(`${base}/next`, { token }),
    solve: (c) => api(`${base}/solve`, { token, code: c }),
    retry: false,
    done: { act: 'levels', label: () => t('backToLevels') },
  };
}

Object.assign(actions, {
  async join(form) {
    draft = { code: form.code.value.trim().toUpperCase(), name: form.name.value };
    error = '';
    try {
      if (!/^[A-Z]{5}$/.test(draft.code)) throw Object.assign(new Error(), { code: 'room-not-found' });
      const r = await api(`/api/rooms/${draft.code}/join`, { name: draft.name });
      store.set(`room:${draft.code}`, r);
      ui.go(`/?room=${draft.code}`);
    } catch (e) {
      error = errText(e);
      render();
    }
  },
  async create(form) {
    const levels = Object.fromEntries(DIFFICULTIES.map((d) => [d, Number(form[d].value) || 0]));
    draft = { ...draft, codes: form.codes.value, ...levels };
    const codes = form.codes.value.split(/[\s,;]+/).filter(Boolean);
    try {
      const r = await api('/api/rooms', { levels, codes });
      store.set(`host:${r.code}`, r.hostKey);
      ui.go(`/?host=${r.code}`);
    } catch (e) {
      error = errText(e);
      render();
    }
  },
  level(el) {
    playing = Number(el.dataset.n);
    stopPolling();
    mountGame(session(playing));
    ui.refresh();
  },
  levels() {
    closeGame();
    playing = null;
    startPolling();
    render();
    ui.refresh();
  },
  board: () => ui.go(`/?host=${code}`),
});

const joinForm = () => `<form class="panel form" data-form="join">
  <h2>${t('joinTitle')}</h2>
  <label>${t('roomCode')}<input name="code" class="code-input" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" required value="${esc(draft.code ?? code)}"></label>
  <label>${t('yourName')}<input name="name" maxlength="24" autocomplete="off" required value="${esc(draft.name ?? '')}"></label>
  ${error && draft.codes === undefined ? `<p class="error">${esc(error)}</p>` : ''}
  <button class="btn btn-main">${t('join')}</button>
</form>`;

const createForm = () => `<form class="panel form" data-form="create">
  <h2>${t('createTitle')}</h2>
  <p class="hint">${t('createHint')}</p>
  <div class="counts">${DIFFICULTIES.map((d, i) =>
    `<label>${t(d)}<input name="${d}" type="number" min="0" max="20" value="${draft[d] ?? [2, 2, 1][i]}" inputmode="numeric"></label>`).join('')}</div>
  <label>${t('codesLabel')}<textarea name="codes" rows="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="E-ABC123">${esc(draft.codes ?? '')}</textarea></label>
  <p class="hint">${t('codesHint')}</p>
  ${error && draft.codes !== undefined ? `<p class="error">${esc(error)}</p>` : ''}
  <button class="btn btn-main">${t('create')}</button>
</form>`;

function levelStatus(l) {
  if (l.s === 'won') return `<small>${l.rounds} / ${l.tests}</small><span class="mark mark-yes">✓</span>`;
  if (l.s === 'lost') return `<span class="mark mark-no">✗</span>`;
  return `<small>${t(l.s === 'playing' ? 'stPlaying' : 'stNone')}</small>`;
}

function levelList() {
  return `<h1 class="page-title">${t('levelsTitle', { name: esc(me.name) })}</h1>
    ${me.status === 'ended' ? `<p class="notice">${t('roomEnded')} <button class="btn" data-act="board">${t('seeBoard')}</button></p>` : ''}
    <ol class="levels">${me.levels.map((l, i) => `<li><button class="level" data-act="level" data-n="${i}">
      <span class="level-name">${t('levelN', { n: i + 1 })}</span><span class="level-d">${t(l.d)}</span>
      <span class="level-status">${levelStatus(l)}</span></button></li>`).join('')}</ol>`;
}

function render() {
  if (playing !== null) return renderGame();
  let html, cls = 'page';
  if (!code) { html = `<div class="page-cols">${joinForm()}${createForm()}</div>`; cls = 'page page-mid'; }
  else if (!auth) html = joinForm();
  else if (!me) html = `<p class="hint">${t('loading')}</p>`;
  else if (me.status === 'lobby') html = `<p class="waiting-room">${t('waiting', { name: esc(me.name) })}</p>`;
  else html = levelList();
  if (html === drawn && main().className === cls) return;
  drawn = html;
  main().className = cls;
  main().innerHTML = html;
}

const controls = () => (playing !== null
  ? `<button class="btn" data-act="levels">${t('backToLevels')}</button>`
  : `<button class="btn" data-act="home">${t('solo')}</button>`);

export function start(params) {
  run++;
  const raw = (params.get('room') || '').toUpperCase();
  code = /^[A-Z]{5}$/.test(raw) ? raw : '';
  auth = code ? store.get(`room:${code}`, null) : null;
  me = null; playing = null; error = ''; draft = {}; drawn = '';
  if (auth) startPolling();
  render();
  return {
    controls,
    render() { drawn = ''; render(); },
    stop() { run++; stopPolling(); closeGame(); },
  };
}
