import { KEYS, actions, shape, ui, withShapes } from './util.js';
import { getLang, t, toggleLang } from './i18n.js';
import * as solo from './solo.js';
import * as room from './room.js';
import * as host from './host.js';

let view = null;

function renderControls() {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.getElementById('wordmark-shapes').innerHTML = KEYS.map(shape).join('');
  document.getElementById('controls').innerHTML = `${view.controls()}
    <button class="btn btn-plain" data-act="help">${t('how')}</button>
    <button class="btn btn-plain" data-act="lang" lang="${lang === 'en' ? 'pt' : 'en'}">${lang === 'en' ? 'Português' : 'English'}</button>`;
  document.getElementById('help-body').innerHTML = withShapes(t('help'));
  document.getElementById('help-close').textContent = t('close');
}

// ?host=CODE is the teacher's screen, ?room[=CODE] the student's, anything else solo play.
function route() {
  view?.stop();
  const params = new URLSearchParams(location.search);
  view = (params.has('host') ? host : params.has('room') ? room : solo).start(params);
  renderControls();
}

ui.go = (url) => { history.pushState(null, '', url); route(); };
ui.refresh = renderControls;

Object.assign(actions, {
  home: () => ui.go('/'),
  help: () => document.getElementById('help').showModal(),
  lang() { toggleLang(); renderControls(); view.render(); },
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled) actions[el.dataset.act]?.(el);
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  actions[form.dataset.form]?.(form);
});
document.querySelector('.wordmark').addEventListener('click', (e) => { e.preventDefault(); ui.go('/'); });
window.addEventListener('popstate', route);

route();
