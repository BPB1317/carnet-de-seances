// Fiche série : image de fond, affiche, ma note, statut et progression, grille des épisodes (notes publiques TMDB)
// avec ma note par saison, avis, casting.
import { episodeCount, episodesSeen, isEpisodeSeen } from '../store.js';
import { TIERS, tierOf, fmtScore, bigScore, poster, moodTag, statusTag, esc, fmtDate, countryName, tmdbImg, backdropUrl, initials, inkOf, score, bindTooltip } from '../ui.js';

export const portal = 'series';
const find = (list, id) => list.find(s => s.id === id);
export const overHero = (route, list) => Boolean(find(list, route.arg));
const GRID_MAX_SEASONS = 8; // au-delà, la frise (une ligne par saison) est plus lisible

const avg = l => l.length ? l.reduce((t, x) => t + x, 0) / l.length : null;
const seasonAvg = se => avg(se.episodes.map(e => e.vote).filter(v => v != null));
const legend = () => `<div class="legend">${TIERS.map(t => `<span class="k${t.k}"><i></i>${t.label}</span>`).join('')}</div>`;
const mine = (s, n) => (typeof s.seasonRatings[n] === 'number' ? s.seasonRatings[n] : null);

function cellClass(s, se, ep) {
  const t = tierOf(ep.vote);
  const last = s.status !== 'finished' && s.progress && s.progress.season === se.n && s.progress.episode === ep.n;
  return `${t ? 'k' + t.k : 'na'}${isEpisodeSeen(s, se.n, ep.n) || s.status === 'watchlist' ? '' : ' unseen'}${last ? ' here' : ''}`;
}
const cellData = (se, ep) => `data-se="${se.n}" data-ep="${ep.n}"`;

function grid(s) {
  const max = Math.max(...s.seasons.map(x => x.episodes.length));
  let html = `<div class="ep-grid" style="grid-template-columns:auto repeat(${s.seasons.length},auto)" role="table" aria-label="Notes TMDB par épisode">
    <span role="columnheader"></span>${s.seasons.map(se => `<span class="h" role="columnheader">S${se.n}</span>`).join('')}`;
  for (let i = 0; i < max; i++) {
    html += `<span class="r" role="rowheader">É${i + 1}</span>`;
    for (const se of s.seasons) {
      const ep = se.episodes[i];
      html += ep ? `<span class="cell ${cellClass(s, se, ep)}" tabindex="0" role="cell" ${cellData(se, ep)}>${ep.vote != null ? fmtScore(ep.vote) : '–'}</span>` : '<span role="cell"></span>';
    }
  }
  html += `<span class="avg l" role="rowheader">TMDB</span>${s.seasons.map(se => { const a = seasonAvg(se); return `<span class="avg" role="cell">${a != null ? fmtScore(a) : ''}</span>`; }).join('')}`;
  if (s.seasons.some(se => mine(s, se.n) != null)) {
    html += `<span class="avg l" role="rowheader">Moi</span>${s.seasons.map(se => { const r = mine(s, se.n), t = tierOf(r); return `<span class="avg mine" role="cell">${r != null ? `<b class="k${t.k}">${fmtScore(r)}</b>` : ''}</span>`; }).join('')}`;
  }
  return html + '</div>';
}

function frise(s) {
  return `<div class="ep-rows">${s.seasons.map(se => {
    const a = seasonAvg(se), r = mine(s, se.n);
    return `<div class="ep-row">
      <div class="lab"><b>Saison ${se.n}</b><span>${[se.year, `${se.episodes.length} ép.`, a != null && `TMDB ${fmtScore(a)}`].filter(Boolean).join(' · ')}</span>
        ${r != null ? `<span class="me">Moi ${score({ rating: r, status: 'finished' }, { verdict: false })}</span>` : ''}</div>
      <div class="dots">${se.episodes.map(ep => `<span class="cell sm ${cellClass(s, se, ep)}" tabindex="0" ${cellData(se, ep)}>${ep.vote != null ? fmtScore(ep.vote) : ''}</span>`).join('')}</div>
    </div>`;
  }).join('')}</div>`;
}

function castList(s) {
  if (!s.cast.length) return '';
  const sorted = [...s.cast].sort((a, b) => Number(b.favorite) - Number(a.favorite));
  return `<div class="cast"><h3>Casting</h3><ul>${sorted.map(c => {
    const img = tmdbImg('w185', c.profilePath);
    return `<li class="${c.favorite ? 'fav' : ''}">
      <span class="face" ${img ? `style="background-image:url('${img}')"` : ''} aria-hidden="true">${img ? '' : esc(initials(c.name))}</span>
      <span class="nm">${esc(c.name)}</span>${c.favorite ? '<span class="fv">Favori</span>' : ''}
    </li>`;
  }).join('')}</ul></div>`;
}

export function render(app, route, list) {
  const s = find(list, route.arg);
  if (!s) { app.innerHTML = '<p class="empty" style="padding-top:120px">Cette série n\'est pas (ou plus) dans le carnet. <a href="#/series-liste">Toutes les séries</a></p>'; return; }
  document.title = `${s.title} · Carnet de séries`;
  const total = episodeCount(s), seen = episodesSeen(s);
  const reviewHtml = s.review ? esc(s.review).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('') : '';
  const facts = [
    ['Plateforme', s.platform],
    ['Épisodes vus', total && s.status !== 'watchlist' ? `${seen} / ${total}${s.status !== 'finished' && s.progress ? ` (S${s.progress.season} É${s.progress.episode})` : ''}` : null],
    ['Commencée', s.startedAt && fmtDate(s.startedAt)],
    [s.status === 'abandoned' ? 'Arrêtée' : 'Finie', s.endedAt && fmtDate(s.endedAt)],
    ['Création', s.creators.join(', ')],
    ['Genre', s.genre],
    ['Pays', s.countries.map(countryName).join(', ')],
    ['Note TMDB', s.tmdbVote != null ? `${fmtScore(s.tmdbVote)} / 10` : null],
  ].filter(([, v]) => v);

  app.innerHTML = `
    <section class="hero f-back" aria-hidden="true">
      <div class="layer grain on" ${s.backdropPath ? `style="background-image:url('${backdropUrl(s.backdropPath)}')"` : ''}></div>
    </section>
    <article class="wrap" style="--ink:${inkOf(s)}">
      <div class="f-top">
        ${poster(s, { sizes: '(max-width:760px) 116px, 220px', eager: true })}
        <div class="f-title">
          <div class="tags">${statusTag(s.status)}${moodTag(s)}</div>
          <h1>${esc(s.title)}</h1>
          ${s.originalTitle ? `<p class="orig">${esc(s.originalTitle)}</p>` : ''}
          <div class="meta">${[s.years, s.creators[0], s.seasons.length && `${s.seasons.length} saison${s.seasons.length > 1 ? 's' : ''} · ${total} épisodes`, s.genre].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
          ${s.rating != null ? bigScore(s, 'ma note') : s.status === 'watchlist' ? '<div class="rating"><span class="tbd wl-tag">à voir</span></div>' : '<div class="rating"><span class="tbd">à noter</span></div>'}
          ${total && (s.status === 'watching' || s.status === 'abandoned') ? `<div class="bigprog"><div class="prog"><span style="width:${Math.round(seen / total * 100)}%"></span></div><small><span>${s.progress ? `Saison ${s.progress.season}, épisode ${s.progress.episode}` : 'Pas encore commencée'}</span><span>${seen} / ${total}</span></small></div>` : ''}
          <div class="admin-actions" data-admin>
            <button type="button" class="btn" data-edit-series="${esc(s.id)}">Modifier</button>
            <button type="button" class="btn danger" data-delete-series="${esc(s.id)}">Supprimer</button>
          </div>
        </div>
      </div>
      <div class="f-body">
        <div>
          ${s.review ? `<blockquote class="review">${reviewHtml}<footer>Mon avis${s.endedAt ? ' · ' + esc(fmtDate(s.endedAt)) : ''}</footer></blockquote>`
            : `<p class="review none">${s.status === 'watchlist' ? `Dans ma liste « à voir »${s.addedAt ? ' depuis le ' + esc(fmtDate(s.addedAt)) : ''}.` : 'Pas encore d\'avis sur cette série.'}</p>`}
        </div>
        <aside class="side"><dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></aside>
      </div>
      ${s.seasons.length ? `<section class="episodes">
        <div class="ep-head"><h2>Épisode par épisode</h2><p class="sub">Notes publiques TMDB${s.status === 'watching' || s.status === 'abandoned' ? ' · en grisé : pas encore vus' : ''}</p></div>
        ${legend()}
        <div class="ep-wrap">${s.seasons.length > GRID_MAX_SEASONS ? frise(s) : grid(s)}</div>
      </section>` : ''}
      ${castList(s)}
    </article>`;

  const root = app.querySelector('.episodes');
  if (root) bindTooltip(root, '[data-ep]', el => {
    const se = s.seasons.find(x => x.n === +el.dataset.se), ep = se.episodes.find(x => x.n === +el.dataset.ep);
    return `<b>S${se.n} É${ep.n}</b>${ep.title ? ` · ${esc(ep.title)}` : ''}<br>${ep.vote != null ? `${fmtScore(ep.vote)} / 10 · ${tierOf(ep.vote).label}` : 'Pas assez de votes'}`;
  });
  return () => { document.title = 'Carnet de séances'; };
}
