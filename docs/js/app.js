// Routeur (#/..., compatible GitHub Pages) et amorçage. Deux portails : Films et Séries, plus l'écran d'entrée.
import { getFilms, getSeries } from './store.js';
import { esc, hideTooltip } from './ui.js';
import * as gate from './pages/gate.js';
import * as home from './pages/home.js';
import * as films from './pages/films.js';
import * as film from './pages/film.js';
import * as stats from './pages/stats.js';
import * as seriesHome from './pages/series-home.js';
import * as seriesList from './pages/series-list.js';
import * as serie from './pages/serie.js';
import * as seriesStats from './pages/series-stats.js';

const PAGES = {
  '': gate,
  accueil: home, films, film, stats,
  series: seriesHome, 'series-liste': seriesList, serie, 'series-stats': seriesStats,
};
// En-tête de chaque portail : mot du logo et navigation
const PORTALS = {
  films: { word: 'séances', title: 'Carnet de séances', nav: [['#/accueil', 'Accueil', ['accueil']], ['#/films', 'Films', ['films', 'film']], ['#/stats', 'Stats', ['stats']]] },
  series: { word: 'séries', title: 'Carnet de séries', nav: [['#/series', 'Accueil', ['series']], ['#/series-liste', 'Séries', ['series-liste', 'serie']], ['#/series-stats', 'Stats', ['series-stats']]] },
};
const app = document.getElementById('app');
const nav = document.getElementById('nav');
let cleanup = null;
let lastPath = null;

export function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, q] = h.split('?');
  const [name, ...rest] = path.split('/');
  return { path, name: name || '', arg: rest.length ? decodeURIComponent(rest.join('/')) : null, query: new URLSearchParams(q || '') };
}

function renderHead(page, route) {
  const portal = page?.portal || null;
  document.body.dataset.portal = portal || 'gate';
  if (!portal) return;
  const p = PORTALS[portal];
  document.getElementById('logo-word').textContent = p.word;
  document.title = p.title;
  document.querySelectorAll('[data-portal-link]').forEach(a => {
    if (a.dataset.portalLink === portal) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  nav.innerHTML = p.nav.map(([href, label, names]) => `<a href="${href}"${names.includes(route.name) ? ' aria-current="page"' : ''}>${label}</a>`).join('');
}

// Données dont la page a besoin : films, séries, ou les deux (écran d'entrée)
async function load(page, force) {
  if (page.portal === 'films') return getFilms({ force });
  if (page.portal === 'series') return getSeries({ force });
  const [f, s] = await Promise.all([getFilms({ force }), getSeries({ force }).catch(() => null)]);
  return { films: f, series: s };
}

export async function render({ force = false } = {}) {
  const route = parseRoute();
  const page = PAGES[route.name];
  // Un simple changement de filtres (même chemin) est géré par la page elle-même
  const samePath = route.path === lastPath;
  if (samePath && !force && page?.onQueryChange) { page.onQueryChange(route); return; }
  lastPath = route.path;

  if (cleanup) { cleanup(); cleanup = null; }
  hideTooltip();
  renderHead(page, route);

  if (!page) { document.body.classList.remove('over-hero'); app.innerHTML = '<p class="empty">Page introuvable. <a href="#/">Retour à l\'accueil</a></p>'; return; }
  try {
    const data = await load(page, force);
    document.body.classList.toggle('over-hero', Boolean(page.overHero?.(route, data)));
    cleanup = page.render(app, route, data) || null;
    if (!force && !samePath) { scrollTo(0, 0); }
  } catch (e) {
    console.error(e);
    app.innerHTML = `<p class="empty">Impossible de charger le carnet.<br>${esc(e.message)}</p>`;
  }
}

// Permet aux autres modules (admin) de rafraîchir la page après une modification
window.addEventListener('films:changed', () => render({ force: true }));
window.addEventListener('hashchange', () => render());
render();

// Connexion : le module admin (Firebase Auth) n'est chargé que si on clique, ou si on s'est déjà connecté sur cet appareil
const loginBtn = document.getElementById('login-btn');
let adminLoaded = null;
const loadAdmin = () => (adminLoaded ||= import('./admin.js').then(m => m.init(loginBtn)));
loginBtn.addEventListener('click', () => loadAdmin().then(api => api?.toggle()));
try { if (localStorage.getItem('carnet:admin') === '1') loadAdmin(); } catch {}
