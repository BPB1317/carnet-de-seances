// Accueil Séries : la série en cours avec sa progression, puis une rangée par statut.
import { sortSeries, bySeriesRecent, episodeCount, episodesSeen } from '../store.js';
import { seriesCard, poster, esc, fmtDate } from '../ui.js';

export const portal = 'series';
const ROW = 14;

const card = s => seriesCard(s, { seen: episodesSeen(s), total: episodeCount(s) });
const row = (title, list, { href, empty } = {}) => list.length || empty ? `
  <section class="row">
    <div class="row-head"><h2>${title}</h2>${href && list.length ? `<a href="${href}">Tout voir <span class="visually-hidden">: ${title}</span></a>` : ''}</div>
    ${list.length ? `<div class="strip">${list.slice(0, ROW).map(card).join('')}</div>` : `<p class="sub" style="color:var(--faint)">${empty}</p>`}
  </section>` : '';

function now(s) {
  const total = episodeCount(s), seen = episodesSeen(s);
  return `<section class="now">
    <a href="#/serie/${encodeURIComponent(s.id)}" aria-hidden="true" tabindex="-1">${poster(s, { sizes: '(max-width:640px) 110px, 200px', eager: true })}</a>
    <div class="now-copy">
      <div class="k">En ce moment</div>
      <h1><a href="#/serie/${encodeURIComponent(s.id)}">${esc(s.title)}</a></h1>
      <div class="meta">${[s.platform, s.startedAt && `depuis le ${fmtDate(s.startedAt)}`, s.genre].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
      ${total ? `<div class="bigprog">
        <div class="prog"><span style="width:${Math.round(seen / total * 100)}%"></span></div>
        <small><span>${s.progress ? `Saison ${s.progress.season}, épisode ${s.progress.episode}` : 'Pas encore commencée'}</span><span>${seen} / ${total} épisodes</span></small>
      </div>` : ''}
    </div>
  </section>`;
}

export function render(app, route, list) {
  const all = sortSeries(list);
  const by = st => all.filter(s => s.status === st).sort(bySeriesRecent);
  const watching = by('watching');
  const best = all.filter(s => s.status !== 'watchlist' && s.rating != null).sort((a, b) => b.rating - a.rating || bySeriesRecent(a, b));

  if (!all.length) {
    app.innerHTML = `<div class="wrap"><header class="page-head"><h1>Séries</h1></header>
      <p class="sub">Aucune série pour l'instant. Une fois connecté, touche <b>+ Ajouter une série</b> pour commencer.</p></div>`;
    return;
  }
  app.innerHTML = `<div class="wrap">
    ${watching.length ? now(watching[0]) : '<header class="page-head"><h1>Séries</h1></header>'}
    ${row('En cours', watching, { href: '#/series-liste?status=watching' })}
    ${row('À jour', by('uptodate'), { href: '#/series-liste?status=uptodate' })}
    ${row('Terminées', by('finished'), { href: '#/series-liste?status=finished' })}
    ${best.length > 3 ? row('Mes meilleures notes', best, { href: '#/series-liste?sort=rating' }) : ''}
    ${row('En pause', by('paused'), { href: '#/series-liste?status=paused' })}
    ${row('Abandonnées', by('abandoned'), { href: '#/series-liste?status=abandoned' })}
    ${row('À voir', by('watchlist'), { href: '#/series-liste?status=watchlist', empty: 'La liste est vide.' })}
  </div>`;
}
