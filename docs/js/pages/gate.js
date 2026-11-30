// Écran d'entrée : deux portes, Films ou Séries. Ensuite, le sélecteur en haut permet de passer de l'un à l'autre.
import { seenFilms, sortSeries } from '../store.js';
import { esc, backdropUrl } from '../ui.js';

export const portal = null;
export const overHero = () => true;

function door({ href, kicker, title, line, image }) {
  return `<a class="door" href="${href}">
    ${image ? `<div class="bg" style="background-image:url('${backdropUrl(image)}')"></div>` : '<div class="bg grain"></div>'}
    <div class="in">
      <div class="k">${kicker}</div>
      <h2>${title}</h2>
      <p>${line}</p>
      <span class="go">Entrer</span>
    </div>
  </a>`;
}

export function render(app, route, { films, series }) {
  const seen = seenFilms(films);
  const lastFilm = seen[0];
  // image : le mieux noté parmi les dernières séances
  const filmImg = seen.filter(f => f.backdropPath).slice(0, 12).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0]?.backdropPath;
  const list = series ? sortSeries(series) : [];
  const current = list.find(s => s.status === 'watching');
  const started = list.filter(s => s.status !== 'watchlist');
  const seriesImg = (current || started[0] || list[0])?.backdropPath;

  app.innerHTML = `<section class="gate" aria-label="Choisir un carnet">
    <a class="gate-brand" href="#/">Carnet <i>de</i> séances</a>
    ${door({
      href: '#/accueil', kicker: `${seen.length} film${seen.length > 1 ? 's' : ''}`, title: 'Films', image: filmImg,
      line: lastFilm ? `Dernière séance : <b>${esc(lastFilm.title)}</b>.` : 'Les films que je vois, notés au retour.',
    })}
    ${door({
      href: '#/series', kicker: series ? `${started.length} série${started.length > 1 ? 's' : ''}` : 'Séries', title: 'Séries', image: seriesImg,
      line: current ? `En cours : <b>${esc(current.title)}</b>.` : started.length ? `Dernière : <b>${esc(started[0].title)}</b>.` : 'Les saisons, les épisodes, ce que j\'en pense.',
    })}
  </section>`;
}
