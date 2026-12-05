// Fiche série : image de fond, affiche, ma note, statut et progression, grille des épisodes (notes publiques TMDB,
// ou mes propres notes pour une série que je note épisode par épisode) avec ma note par saison, avis, casting.
import { episodeCount, episodesSeen, isEpisodeSeen, episodeKey, IN_PROGRESS, ALL_SEEN } from '../store.js';
import { TIERS, SERIES_TIERS, tierOf, seriesTierOf, fmtScore, bigScore, poster, moodTag, statusTag, esc, fmtDate, countryName, tmdbImg, backdropUrl, initials, inkOf, score, bindTooltip, SERIES_TYPE_LABEL } from '../ui.js';

export const portal = 'series';
const find = (list, id) => list.find(s => s.id === id);
export const overHero = (route, list) => Boolean(find(list, route.arg));
const GRID_MAX_SEASONS = 8; // au-delà, la frise (une ligne par saison) est plus lisible

const avg = l => l.length ? l.reduce((t, x) => t + x, 0) / l.length : null;
// Les notes TMDB gardent l'échelle générale ; mes notes suivent l'échelle des séries
const legend = mode => `<div class="legend">${(mode === 'mine' ? SERIES_TIERS : TIERS).map(t => `<span class="k${t.k}"><i></i>${t.label}</span>`).join('')}</div>`;
const tierFor = mode => (mode === 'mine' ? seriesTierOf : tierOf);
const mineSeason = (s, n) => (typeof s.seasonRatings[n] === 'number' ? s.seasonRatings[n] : null);
const mineEp = (s, se, ep) => (typeof s.episodeRatings[episodeKey(se, ep)] === 'number' ? s.episodeRatings[episodeKey(se, ep)] : null);
// Valeur affichée dans une case : note TMDB, ou ma note en mode « Mes notes »
const value = (s, mode, se, ep) => (mode === 'mine' ? mineEp(s, se.n, ep.n) : ep.vote);
const seasonAvg = (s, mode, se) => avg(se.episodes.map(ep => value(s, mode, se, ep)).filter(v => v != null));

function cellClass(s, mode, se, ep) {
  const t = tierFor(mode)(value(s, mode, se, ep));
  const last = !ALL_SEEN.includes(s.status) && s.progress && s.progress.season === se.n && s.progress.episode === ep.n;
  const unseen = mode === 'tmdb' && s.status !== 'watchlist' && !isEpisodeSeen(s, se.n, ep.n);
  return `${t ? 'k' + t.k : 'na'}${unseen ? ' unseen' : ''}${last ? ' here' : ''}`;
}
const cellText = (s, mode, se, ep) => { const v = value(s, mode, se, ep); return v != null ? fmtScore(v) : mode === 'mine' ? '+' : '–'; };
const cellAttrs = (se, ep) => `tabindex="0" data-se="${se.n}" data-ep="${ep.n}"`;

function grid(s, mode) {
  const max = Math.max(...s.seasons.map(x => x.episodes.length));
  let html = `<div class="ep-grid" style="grid-template-columns:auto repeat(${s.seasons.length},auto)" role="table" aria-label="${mode === 'mine' ? 'Mes notes' : 'Notes TMDB'} par épisode">
    <span role="columnheader"></span>${s.seasons.map(se => `<span class="h" role="columnheader">S${se.n}</span>`).join('')}`;
  for (let i = 0; i < max; i++) {
    html += `<span class="r" role="rowheader">É${i + 1}</span>`;
    for (const se of s.seasons) {
      const ep = se.episodes[i];
      html += ep ? `<span class="cell ${cellClass(s, mode, se, ep)}" role="cell" ${cellAttrs(se, ep)}>${cellText(s, mode, se, ep)}</span>` : '<span role="cell"></span>';
    }
  }
  html += `<span class="avg l" role="rowheader">${mode === 'mine' ? 'Moy.' : 'TMDB'}</span>${s.seasons.map(se => { const a = seasonAvg(s, mode, se); return `<span class="avg" role="cell">${a != null ? fmtScore(a) : ''}</span>`; }).join('')}`;
  if (s.seasons.some(se => mineSeason(s, se.n) != null)) {
    html += `<span class="avg l" role="rowheader">Saison</span>${s.seasons.map(se => { const r = mineSeason(s, se.n), t = seriesTierOf(r); return `<span class="avg mine" role="cell">${r != null ? `<b class="k${t.k}">${fmtScore(r)}</b>` : ''}</span>`; }).join('')}`;
  }
  return html + '</div>';
}

function frise(s, mode) {
  return `<div class="ep-rows">${s.seasons.map(se => {
    const a = seasonAvg(s, mode, se), r = mineSeason(s, se.n);
    return `<div class="ep-row">
      <div class="lab"><b>Saison ${se.n}</b><span>${[se.year, `${se.episodes.length} ép.`, a != null && `${mode === 'mine' ? 'moy.' : 'TMDB'} ${fmtScore(a)}`].filter(Boolean).join(' · ')}</span>
        ${r != null ? `<span class="me">Ma note ${score({ rating: r, status: 'finished', seasons: [] }, { verdict: false })}</span>` : ''}</div>
      <div class="dots">${se.episodes.map(ep => `<span class="cell sm ${cellClass(s, mode, se, ep)}" ${cellAttrs(se, ep)}>${value(s, mode, se, ep) != null ? fmtScore(value(s, mode, se, ep)) : ''}</span>`).join('')}</div>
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

function episodesSection(s, mode) {
  const sub = mode === 'mine'
    ? 'Mes notes<span data-admin-text> · touche une case pour noter l\'épisode</span>'
    : `Notes publiques TMDB${IN_PROGRESS.includes(s.status) ? ' · en grisé : pas encore vus' : ''}`;
  return `<div class="ep-head"><h2>Épisode par épisode</h2>
      ${s.rateEpisodes ? `<div class="seg-mini" role="group" aria-label="Notes affichées"><button type="button" data-mode="mine" aria-pressed="${mode === 'mine'}">Mes notes</button><button type="button" data-mode="tmdb" aria-pressed="${mode === 'tmdb'}">TMDB</button></div>` : ''}
    </div>
    <p class="sub ep-sub">${sub}</p>
    ${legend(mode)}
    <div class="ep-wrap${mode === 'mine' ? ' ep-mine' : ''}" data-series="${esc(s.id)}">${s.seasons.length > GRID_MAX_SEASONS ? frise(s, mode) : grid(s, mode)}</div>`;
}

export function render(app, route, list) {
  const s = find(list, route.arg);
  if (!s) { app.innerHTML = '<p class="empty" style="padding-top:120px">Cette série n\'est pas (ou plus) dans le carnet. <a href="#/series-liste">Toutes les séries</a></p>'; return; }
  document.title = `${s.title} · Carnet de séries`;
  const total = episodeCount(s), seen = episodesSeen(s);
  const inProgress = IN_PROGRESS.includes(s.status);
  // Une série notée épisode par épisode s'ouvre sur mes notes
  let mode = s.rateEpisodes ? 'mine' : 'tmdb';
  const reviewHtml = s.review ? esc(s.review).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('') : '';
  const facts = [
    ['Type', SERIES_TYPE_LABEL[s.type]],
    ['Plateforme', s.platform],
    ['Épisodes vus', total && s.status !== 'watchlist' ? `${seen} / ${total}${inProgress && s.progress ? ` (S${s.progress.season} É${s.progress.episode})` : ''}` : null],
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
          <div class="meta">${[s.years, s.creators[0], s.seasons.length && `${s.seasons.length} saison${s.seasons.length > 1 ? 's' : ''} · ${total} épisodes`, SERIES_TYPE_LABEL[s.type] || s.genre].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
          ${s.rating != null ? bigScore(s, 'ma note') : s.status === 'watchlist' ? '<div class="rating"><span class="tbd wl-tag">à voir</span></div>' : '<div class="rating"><span class="tbd">à noter</span></div>'}
          ${total && inProgress ? `<div class="bigprog"><div class="prog"><span style="width:${Math.round(seen / total * 100)}%"></span></div><small><span>${s.progress ? `Saison ${s.progress.season}, épisode ${s.progress.episode}` : 'Pas encore commencée'}</span><span>${seen} / ${total}</span></small></div>` : ''}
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
      ${s.seasons.length ? `<section class="episodes">${episodesSection(s, mode)}</section>` : ''}
      ${castList(s)}
    </article>`;

  const root = app.querySelector('.episodes');
  if (root) {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-mode]');
      if (!b || b.dataset.mode === mode) return;
      mode = b.dataset.mode;
      root.innerHTML = episodesSection(s, mode);
    });
    bindTooltip(root, '[data-ep]', el => {
      const se = s.seasons.find(x => x.n === +el.dataset.se), ep = se.episodes.find(x => x.n === +el.dataset.ep);
      const mine = mineEp(s, se.n, ep.n);
      return `<b>S${se.n} É${ep.n}</b>${ep.title ? ` · ${esc(ep.title)}` : ''}<br>`
        + `TMDB : ${ep.vote != null ? `${fmtScore(ep.vote)} · ${tierOf(ep.vote).label}` : 'pas assez de votes'}`
        + (s.rateEpisodes ? `<br>Moi : ${mine != null ? `${fmtScore(mine)} · ${seriesTierOf(mine).label}` : 'pas encore noté'}` : '');
    });
  }
  return () => { document.title = 'Carnet de séances'; };
}
