// Solo play: endless puzzles identified by difficulty and seed in the URL.
import { DIFFICULTIES, actions, api, esc, randomSeed, store, ui } from './util.js';
import { t } from './i18n.js';
import { closeGame, mountGame, renderGame } from './game.js';

let difficulty, seed;

const url = (d, s) => `/?d=${d}&s=${s}`;
function dailySeed() {
  const d = new Date();
  return `D${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

Object.assign(actions, {
  difficulty: (el) => ui.go(url(el.dataset.d, randomSeed())),
  new: () => ui.go(url(difficulty, randomSeed())),
  daily: () => ui.go(url(difficulty, dailySeed())),
  classroom: () => ui.go('/?room'),
});

function controls() {
  const solved = store.get('solved', []).length;
  return `${solved ? `<span class="tally">${t('solved', { n: solved })}</span>` : ''}
    <div class="segmented">${DIFFICULTIES.map((d) =>
      `<button data-act="difficulty" data-d="${d}" aria-pressed="${d === difficulty}">${t(d)}</button>`).join('')}</div>
    <button class="btn" data-act="new">${t('newPuzzle')}</button>
    <button class="btn" data-act="daily">${t('daily')}</button>
    <button class="btn" data-act="classroom">${t('classroom')}</button>`;
}

export function start(params) {
  const d = params.get('d'), s = params.get('s');
  difficulty = DIFFICULTIES.includes(d) ? d : store.get('difficulty', 'easy');
  seed = /^[A-Z0-9]{1,16}$/.test(s || '') ? s : randomSeed();
  store.set('difficulty', difficulty);
  history.replaceState(null, '', url(difficulty, seed));

  const id = { d: difficulty, s: seed };
  mountGame({
    key: `game:${difficulty}:${seed}`,
    sheet: () => t('sheet', { d: t(id.d).toLowerCase(), s: `${id.d[0].toUpperCase()}-${esc(id.s)}` }),
    load: () => api(`/api/puzzle?d=${id.d}&s=${id.s}`),
    test: (code, verifier) => api('/api/test', { ...id, code, verifier }),
    solve: (code) => api('/api/solve', { ...id, code }),
    retry: true,
    done: { act: 'new', label: () => t('newPuzzle') },
    finished(correct) {
      if (!correct) return;
      const done = store.get('solved', []);
      if (!done.includes(`${id.d}:${id.s}`)) store.set('solved', [...done, `${id.d}:${id.s}`]);
      ui.refresh();
    },
  });
  return { controls, render: renderGame, stop: closeGame };
}
