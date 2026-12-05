// Stats séries : chiffres clés, statuts, plateformes, verdicts, séries les mieux notées.
import { episodeCount, episodesSeen, bySeriesRecent } from '../store.js';
import { SERIES_TIERS as TIERS, seriesTierOf as tierOf, fmtScore, SERIES_STATUS_LABEL, SERIES_TYPE_LABEL, esc, fmtHours, poster } from '../ui.js';

export const portal = 'series';
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const STATUS_INK = { watching: 'var(--amber)', paused: '#C9A66B', uptodate: '#8FB8DE', finished: '#9CC27A', abandoned: '#C7756A', watchlist: 'var(--faint)' };

const hbars = (rows, max) => `<div class="hbar">${rows.map(r => `
  <span class="lab">${r.label}</span>
  <span class="track" ${r.ink ? `style="--ink:${r.ink}"` : ''}><span class="fill" style="width:${max ? (r.value / max) * 100 : 0}%"></span></span>
  <span class="val">${r.text}</span>`).join('')}</div>`;

export function render(app, route, list) {
  const started = list.filter(s => s.status !== 'watchlist');
  if (!started.length) { app.innerHTML = '<div class="wrap"><header class="page-head"><h1>Stats séries</h1></header><p class="sub">Pas encore de série à analyser.</p></div>'; return; }
  const eps = started.reduce((t, s) => t + episodesSeen(s), 0);
  const mins = started.reduce((t, s) => t + episodesSeen(s) * (s.episodeRuntime || 0), 0);
  const rated = started.filter(s => s.rating != null);
  const statuses = Object.keys(SERIES_STATUS_LABEL).map(k => [k, list.filter(s => s.status === k).length]).filter(([, n]) => n);
  const platforms = Object.entries(started.reduce((m, s) => { if (s.platform) m[s.platform] = (m[s.platform] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const verdicts = TIERS.map(t => [t, rated.filter(s => tierOf(s.rating).k === t.k).length]).filter(([, n]) => n);
  const best = [...rated].sort((a, b) => b.rating - a.rating || bySeriesRecent(a, b)).slice(0, 6);
  const done = list.filter(s => ['finished', 'uptodate', 'abandoned'].includes(s.status));
  const byType = Object.keys(SERIES_TYPE_LABEL).map(t => { const r = rated.filter(s => s.type === t); return { t, n: r.length, avg: avg(r.map(s => s.rating)) }; }).filter(x => x.n);
  const abandonRate = done.length ? Math.round(list.filter(s => s.status === 'abandoned').length / done.length * 100) : null;

  app.innerHTML = `<div class="wrap stats">
    <header class="page-head"><h1>Stats séries</h1></header>
    <div class="tiles">
      <div class="tile"><div class="v">${started.length}</div><div class="l">séries commencées</div></div>
      <div class="tile"><div class="v">${eps}</div><div class="l">épisodes vus</div></div>
      <div class="tile"><div class="v">${mins ? fmtHours(mins).replace(/ \d+$/, '') : '—'}</div><div class="l">devant l'écran</div></div>
      <div class="tile"><div class="v">${rated.length ? fmtScore(avg(rated.map(s => s.rating))) : '—'}<small>/ 10</small></div><div class="l">note moyenne</div></div>
    </div>

    <div class="two">
      <section>
        <h2>Où j'en suis</h2>
        <p class="sub">${abandonRate != null ? `${abandonRate} % d'abandon parmi les séries finies ou arrêtées` : 'Séries par statut'}</p>
        ${hbars(statuses.map(([k, n]) => ({ label: SERIES_STATUS_LABEL[k], ink: STATUS_INK[k], value: n, text: n })), Math.max(...statuses.map(([, n]) => n)))}
      </section>
      <section>
        <h2>Mes verdicts</h2>
        <p class="sub">Ma note sur 10, par série</p>
        ${verdicts.length ? hbars(verdicts.map(([t, n]) => ({ label: t.label, ink: `var(--t${t.k})`, value: n, text: n })), Math.max(...verdicts.map(([, n]) => n))) : '<p class="sub">Aucune série notée.</p>'}
      </section>
    </div>

    ${byType.length ? `<section>
        <h2>Note moyenne par type</h2>
        <p class="sub">Pour comparer mes notes à l'intérieur d'un même genre</p>
        ${hbars(byType.map(x => ({ label: SERIES_TYPE_LABEL[x.t], value: x.avg, ink: `var(--t${tierOf(x.avg).k})`, text: `${fmtScore(x.avg)} · ${x.n}` })), 10)}
      </section>` : ''}

    <div class="two">
      <section>
        <h2>Où je les regarde</h2>
        <p class="sub">Séries par plateforme</p>
        ${platforms.length ? hbars(platforms.slice(0, 8).map(([p, n]) => ({ label: esc(p), value: n, text: n })), platforms[0][1]) : '<p class="sub">Aucune plateforme renseignée.</p>'}
      </section>
      <section>
        <h2>Mes meilleures séries</h2>
        <p class="sub">${rated.length} série${rated.length > 1 ? 's notées' : ' notée'}</p>
        <ol class="best">${best.map(s => `<li><a href="#/serie/${encodeURIComponent(s.id)}">${poster(s, { sizes: '48px' })}<span class="t">${esc(s.title)}</span><span class="score k${tierOf(s.rating).k}"><span class="s">${fmtScore(s.rating)}</span></span></a></li>`).join('')}</ol>
      </section>
    </div>
  </div>`;
}
