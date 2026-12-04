// The teacher's screen: the room code, who has joined, and the live leaderboard.
import { actions, api, esc, main, store } from './util.js';
import { errText, t } from './i18n.js';

let code = '', key = null, board = null, error = '', confirming = false, timer = null, run = 0, drawn = '';

// The QR code opens the join page with the room code already filled in.
const joinUrl = () => `${location.origin}/?room=${code}`;
let qrCache = ['', ''];
function qrSvg() {
  const url = joinUrl();
  if (qrCache[0] !== url) {
    const qr = window.qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    let path = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) path += `M${x + 2} ${y + 2}h1v1h-1z`;
    qrCache = [url, `<svg class="qr" viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges" aria-hidden="true"><rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#000"/></svg>`];
  }
  return qrCache[1];
}

async function poll() {
  const mine = run;
  try {
    const r = await api(`/api/rooms/${code}`);
    if (mine !== run) return;
    board = r; error = '';
  } catch (e) {
    if (mine !== run) return;
    if (e.status === 404) { board = null; error = errText(e); }
  }
  render();
}

async function command(what, extra = {}) {
  const mine = run;
  try {
    const r = await api(`/api/rooms/${code}/${what}`, { hostKey: key, ...extra });
    if (mine !== run) return;
    board = r; error = '';
  } catch (e) {
    if (mine !== run) return;
    error = errText(e);
  }
  confirming = false;
  render();
}

Object.assign(actions, {
  startRoom: () => command('start'),
  endRoom() { confirming = true; render(); },
  endCancel() { confirming = false; render(); },
  endConfirm: () => command('end'),
  kick: (el) => command('kick', { playerId: el.dataset.id }),
  qr() {
    document.getElementById('qr-body').innerHTML = `${qrSvg()}<p class="room-code">${code}</p><p class="room-join">${esc(joinUrl())}</p>`;
    document.getElementById('qr-close').textContent = t('closeAnswer');
    document.getElementById('qr').showModal();
  },
});

function hostButtons() {
  if (!key || board.status === 'ended') return '';
  if (board.status === 'lobby') return `<button class="btn btn-main btn-big" data-act="startRoom">${t('startRoom')}</button>`;
  return confirming
    ? `<button class="btn btn-danger" data-act="endConfirm">${t('confirmEnd')}</button><button class="btn" data-act="endCancel">${t('cancel')}</button>`
    : `<button class="btn" data-act="endRoom">${t('endRoom')}</button>`;
}

const kickButton = (p) => (key ? `<button class="kick" data-act="kick" data-id="${p.id}" aria-label="${esc(t('remove', { name: p.name }))}" title="${esc(t('remove', { name: p.name }))}">×</button>` : '');

function lobby() {
  if (!board.players.length) return `<p class="waiting-room">${t('noPlayers')}</p>`;
  return `<ul class="chips">${board.players.map((p) => `<li class="chip">${esc(p.name)}${kickButton(p)}</li>`).join('')}</ul>
    ${key ? `<p class="hint">${t('lobbyHint')}</p>` : ''}`;
}

function cell(l) {
  if (l.s === 'won') return `<span class="mark-yes">✓</span><small>${l.rounds} / ${l.tests}</small>`;
  if (l.s === 'lost') return `<span class="mark-no">✗</span>`;
  if (l.s === 'playing') return `<small class="playing">${l.rounds} / ${l.tests}</small>`;
  return '';
}

function table() {
  if (!board.players.length) return `<p class="waiting-room">${t('noPlayers')}</p>`;
  let rank = 0;
  const rows = board.players.map((p, i) => {
    const prev = board.players[i - 1];
    if (!prev || prev.solved !== p.solved || prev.rounds !== p.rounds || prev.tests !== p.tests) rank = i + 1;
    return `<tr>
      <td class="rank">${rank}</td>
      <td class="name">${esc(p.name)}</td>
      ${p.levels.map((l) => `<td class="cell">${cell(l)}</td>`).join('')}
      <td class="total">${p.solved}</td><td>${p.rounds}</td><td>${p.tests}</td>
      ${key ? `<td>${kickButton(p)}</td>` : ''}
    </tr>`;
  }).join('');
  return `<div class="board-wrap"><table class="board">
    <thead><tr><th></th><th class="name">${t('student')}</th>
      ${board.levels.map((d, i) => `<th>${i + 1}<small>${t(d)}</small></th>`).join('')}
      <th>${t('solvedCol')}</th><th>${t('roundsCol')}</th><th>${t('testsCol')}</th>${key ? '<th></th>' : ''}</tr></thead>
    <tbody>${rows}</tbody></table></div>
    <p class="hint">${t('legend')}</p>`;
}

function render() {
  let html;
  if (!board) {
    html = `<p class="${error ? 'error' : 'hint'}">${error ? esc(error) : t('loading')}</p>`;
  } else {
    const status = { lobby: 'statusLobby', running: 'statusRunning', ended: 'statusEnded' }[board.status];
    html = `<section class="panel room-head">
        <div><p class="room-join">${t('joinAt', { host: esc(location.host) })}</p><p class="room-code">${board.code}</p></div>
        ${board.status === 'ended' ? '' : `<button class="qr-button" data-act="qr" aria-label="${t('qrBig')}" title="${t('qrBig')}">${qrSvg()}<span>${t('qrHint')}</span></button>`}
        <div class="room-controls"><span class="room-status room-${board.status}">${t(status)}</span>${hostButtons()}</div>
      </section>
      ${error ? `<p class="error">${esc(error)}</p>` : ''}
      ${board.status === 'lobby' ? lobby() : table()}`;
  }
  if (html === drawn) return;
  drawn = html;
  main().className = 'page page-wide';
  main().innerHTML = html;
}

export function start(params) {
  run++;
  code = (params.get('host') || '').toUpperCase();
  key = store.get(`host:${code}`, null);
  board = null; error = ''; confirming = false; drawn = '';
  if (/^[A-Z]{5}$/.test(code)) {
    poll();
    timer = setInterval(poll, 2000);
  } else {
    error = errText({ code: 'room-not-found' });
  }
  render();
  return {
    controls: () => `<button class="btn" data-act="home">${t('solo')}</button>`,
    render() { drawn = ''; render(); },
    stop() { run++; clearInterval(timer); },
  };
}
