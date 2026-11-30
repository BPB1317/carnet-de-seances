// Toutes les séries : grille, filtres (statut, humeur, plateforme), tri, recherche. L'état vit dans l'URL.
import { sortSeries, bySeriesRecent, episodeCount, episodesSeen } from '../store.js';
import { MOODS, SERIES_TYPE_LABEL, seriesCard, esc } from '../ui.js';

export const portal = 'series';
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const TAB_LABEL = { watching: 'En cours', paused: 'En pause', uptodate: 'À jour', finished: 'Terminées', abandoned: 'Abandonnées', watchlist: 'À voir' };
const DEFAULTS = { status: '', q: '', type: '', mood: '', platform: '', sort: 'status' };
let ctx = null;

const readState = query => Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, query.get(k) ?? v]));
function writeState(state) {
  const qs = new URLSearchParams(Object.entries(state).filter(([k, v]) => v && v !== DEFAULTS[k])).toString();
  history.replaceState(null, '', '#/series-liste' + (qs ? '?' + qs : ''));
}

function apply(list, s) {
  let out = sortSeries(list);
  if (s.status) out = out.filter(x => x.status === s.status);
  const moods = s.mood ? s.mood.split(',') : [];
  if (moods.length) out = out.filter(x => moods.includes(x.mood));
  if (s.platform) out = out.filter(x => x.platform === s.platform);
  if (s.type) out = out.filter(x => x.type === s.type);
  if (s.q) {
    const q = fold(s.q.trim());
    out = out.filter(x => fold([x.title, x.originalTitle, ...x.creators, ...x.cast.map(c => c.name)].join(' ')).includes(q));
  }
  const byTitle = (a, b) => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
  if (s.sort === 'rating') out.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || byTitle(a, b));
  else if (s.sort === 'recent') out.sort(bySeriesRecent);
  else if (s.sort === 'title') out.sort(byTitle);
  return out;
}

const option = (value, label, current) => `<option value="${esc(value)}"${String(value) === String(current) ? ' selected' : ''}>${esc(label)}</option>`;

function controls(list, s) {
  const count = st => list.filter(x => !st || x.status === st).length;
  const platforms = Object.entries(list.reduce((m, x) => { if (x.platform) m[x.platform] = (m[x.platform] || 0) + 1; return m; }, {}))
    .sort((a, b) => b[1] - a[1]).map(([p]) => p);
  const moods = s.mood ? s.mood.split(',') : [];
  const types = Object.keys(SERIES_TYPE_LABEL).filter(t => list.some(x => x.type === t));
  return `
    <div class="tabs" role="group" aria-label="Statut">
      ${[['', 'Toutes'], ...Object.entries(TAB_LABEL)].filter(([k]) => !k || count(k)).map(([k, l]) => `<button type="button" data-status="${k}" aria-pressed="${s.status === k}">${l} <span class="mood-tag">${count(k)}</span></button>`).join('')}
    </div>
    <div class="toolbar">
      <label class="search"><span class="visually-hidden">Rechercher</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2"/></svg>
        <input type="search" name="q" value="${esc(s.q)}" placeholder="Titre, créateur, acteur…" autocomplete="off" enterkeyhint="search">
      </label>
      ${types.length > 1 ? `<label class="field"><span class="visually-hidden">Type</span><select name="type">${option('', 'Tous les types', s.type)}${types.map(t => option(t, SERIES_TYPE_LABEL[t], s.type)).join('')}</select></label>` : ''}
      ${platforms.length > 1 ? `<label class="field"><span class="visually-hidden">Plateforme</span><select name="platform">${option('', 'Toutes les plateformes', s.platform)}${platforms.map(p => option(p, p, s.platform)).join('')}</select></label>` : ''}
      <label class="field"><span class="visually-hidden">Trier par</span>
        <select name="sort">${option('status', 'Par statut', s.sort)}${option('recent', 'Plus récentes', s.sort)}${option('rating', 'Mieux notées', s.sort)}${option('title', 'Titre A–Z', s.sort)}</select>
      </label>
    </div>
    <div class="chips" role="group" aria-label="Humeur">
      ${MOODS.map(m => `<button type="button" class="chip" data-mood="${m.id}" style="--ink:${m.color}" aria-pressed="${moods.includes(m.id)}"><span class="dot"></span>${m.label}</button>`).join('')}
    </div>`;
}

function renderGrid() {
  const { app, list, state } = ctx;
  const out = apply(list, state);
  const filtered = state.q || state.mood || state.platform || state.type;
  app.querySelector('.result-count').innerHTML = `${out.length} série${out.length > 1 ? 's' : ''}${filtered ? ' · <button type="button" class="reset">Effacer les filtres</button>' : ''}`;
  app.querySelector('.grid').innerHTML = out.length
    ? out.map(x => seriesCard(x, { seen: episodesSeen(x), total: episodeCount(x), sizes: '(max-width:640px) 31vw, 180px' })).join('')
    : '<p class="empty" style="grid-column:1/-1">Aucune série ne correspond.</p>';
}
const renderControls = () => { ctx.app.querySelector('.controls').innerHTML = controls(ctx.list, ctx.state); };
function update(patch, { rebuild = false } = {}) {
  Object.assign(ctx.state, patch);
  writeState(ctx.state);
  if (rebuild) renderControls();
  renderGrid();
}

export function render(app, route, list) {
  ctx = { app, list, state: readState(route.query) };
  app.innerHTML = `<div class="wrap">
    <header class="page-head"><h1>Toutes les séries</h1></header>
    <div class="controls"></div>
    <p class="result-count" aria-live="polite"></p>
    <div class="grid"></div>
  </div>`;
  renderControls();
  renderGrid();
  const root = app.querySelector('.wrap');
  let typing;
  root.addEventListener('input', e => {
    if (e.target.name !== 'q') return;
    clearTimeout(typing);
    typing = setTimeout(() => update({ q: e.target.value }), 120);
  });
  root.addEventListener('change', e => {
    const { name, value } = e.target;
    if (name && name !== 'q' && name in DEFAULTS) update({ [name]: value });
  });
  root.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.status != null) update({ status: t.dataset.status }, { rebuild: true });
    else if (t.dataset.mood) {
      const set = new Set(ctx.state.mood ? ctx.state.mood.split(',') : []);
      set.has(t.dataset.mood) ? set.delete(t.dataset.mood) : set.add(t.dataset.mood);
      t.setAttribute('aria-pressed', String(set.has(t.dataset.mood)));
      update({ mood: [...set].join(',') });
    } else if (t.classList.contains('reset')) update({ q: '', mood: '', platform: '', type: '' }, { rebuild: true });
  });
}

export function onQueryChange(route) {
  ctx.state = readState(route.query);
  renderControls();
  renderGrid();
}
