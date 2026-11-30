// Chargement des films et des séries (Firestore, ou dev-films.json en aperçu local) et accès Firebase partagé.
import { firebaseConfig } from './firebase-config.js';

export const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/12.19.0';
export const hasFirebase = Boolean(firebaseConfig.apiKey);

let appPromise = null;
export function firebaseApp() {
  appPromise ||= import(`${FIREBASE_SDK}/firebase-app.js`).then(({ initializeApp }) => initializeApp(firebaseConfig));
  return appPromise;
}
let dbPromise = null;
export function firestore() {
  dbPromise ||= Promise.all([firebaseApp(), import(`${FIREBASE_SDK}/firebase-firestore.js`)])
    .then(([app, fs]) => ({ db: fs.getFirestore(app), fs }));
  return dbPromise;
}

// Lecture publique via l'API REST de Firestore : un seul appel, sans charger le SDK
// (le SDK ne sert qu'à l'admin, pour écrire). Les règles autorisent la lecture à tous.
function decode(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields);
  return null;
}
const decodeFields = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));

async function fetchFirestore(collection = 'films', norm = normalize) {
  const base = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/${collection}`;
  const out = [];
  let token = '';
  do {
    const res = await fetch(`${base}?pageSize=300&key=${firebaseConfig.apiKey}${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`, { cache: 'no-store' });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error?.message || `Erreur ${res.status}`);
    for (const doc of body.documents || []) out.push(norm(doc.name.split('/').pop(), decodeFields(doc.fields)));
    token = body.nextPageToken;
  } while (token);
  return out;
}

let films = null;
let pending = null;

function normalize(id, d) {
  return {
    id,
    status: d.status === 'watchlist' ? 'watchlist' : 'seen',
    title: d.title || 'Sans titre',
    originalTitle: d.originalTitle || null,
    year: d.year || null,
    rating: typeof d.rating === 'number' ? d.rating : null,
    review: d.review || null,
    mood: d.mood || null,
    director: d.director || null,
    cast: Array.isArray(d.cast) ? d.cast : [],
    genre: d.genre || null,
    countries: d.countries || [],
    runtime: d.runtime || null,
    budget: d.budget || null,
    budgetCurrency: d.budgetCurrency || 'EUR',
    venue: d.venue || null,
    watchedAt: d.watchedAt || null,
    watchedAtPrecision: d.watchedAtPrecision || 'day',
    version: d.version || null,
    tmdbId: d.tmdbId || null,
    posterPath: d.posterPath || null,
    backdropPath: d.backdropPath || null,
    addedAt: d.addedAt || (typeof d.createdAt === 'string' ? d.createdAt.slice(0, 10) : null),
  };
}

export async function getFilms({ force = false } = {}) {
  if (films && !force) return films;
  if (pending && !force) return pending;
  pending = (async () => {
    let raw;
    if (hasFirebase) {
      raw = await fetchFirestore();
    } else {
      const res = await fetch('dev-films.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('dev-films.json introuvable');
      raw = (await res.json()).map(({ id, ...d }) => normalize(id, d));
    }
    films = raw;
    pending = null;
    return films;
  })();
  return pending;
}

export const byDateDesc = (a, b) => (b.watchedAt || '').localeCompare(a.watchedAt || '') || a.title.localeCompare(b.title, 'fr');
export const seenFilms = list => list.filter(f => f.status === 'seen').sort(byDateDesc);
export const watchlist = list => list.filter(f => f.status === 'watchlist')
  .sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || '') || a.title.localeCompare(b.title, 'fr'));

// Numéro de séance : rang chronologique parmi les films vus
export function sessionNumber(list, film) {
  const chrono = seenFilms(list).filter(f => f.watchedAt).reverse();
  return chrono.findIndex(f => f.id === film.id) + 1; // 0 = date inconnue
}

// ---------- séries ----------
export const SERIES_STATUS = ['watching', 'paused', 'uptodate', 'finished', 'abandoned', 'watchlist'];
// Statuts où j'ai vu tous les épisodes sortis, et ceux où j'en suis à un épisode précis
export const ALL_SEEN = ['finished', 'uptodate'];
export const IN_PROGRESS = ['watching', 'paused', 'abandoned'];
export const SERIES_TYPES = ['comedie', 'policier', 'thriller', 'drame', 'fantastique', 'animation', 'documentaire'];
function normalizeSeries(id, d) {
  return {
    id,
    status: SERIES_STATUS.includes(d.status) ? d.status : 'watching',
    title: d.title || 'Sans titre',
    originalTitle: d.originalTitle || null,
    type: SERIES_TYPES.includes(d.type) ? d.type : null,
    years: d.years || null,
    creators: Array.isArray(d.creators) ? d.creators : [],
    genre: d.genre || null,
    countries: d.countries || [],
    cast: Array.isArray(d.cast) ? d.cast : [],
    tmdbId: d.tmdbId || null,
    tmdbVote: typeof d.tmdbVote === 'number' ? d.tmdbVote : null,
    posterPath: d.posterPath || null,
    backdropPath: d.backdropPath || null,
    rating: typeof d.rating === 'number' ? d.rating : null,
    seasonRatings: d.seasonRatings && typeof d.seasonRatings === 'object' ? d.seasonRatings : {},
    rateEpisodes: Boolean(d.rateEpisodes), // je note chaque épisode moi-même (ex. une anthologie)
    episodeRatings: d.episodeRatings && typeof d.episodeRatings === 'object' ? d.episodeRatings : {}, // { s1e3: 8.5 }
    review: d.review || null,
    mood: d.mood || null,
    platform: d.platform || null,
    startedAt: d.startedAt || null,
    endedAt: d.endedAt || null,
    progress: d.progress && d.progress.season ? d.progress : null, // dernier épisode vu { season, episode }
    episodeRuntime: d.episodeRuntime || null,
    seasons: Array.isArray(d.seasons) ? d.seasons : [], // [{ n, year, episodes: [{ n, title, vote }] }]
    addedAt: d.addedAt || (typeof d.createdAt === 'string' ? d.createdAt.slice(0, 10) : null),
  };
}

let series = null;
let pendingSeries = null;
export async function getSeries({ force = false } = {}) {
  if (series && !force) return series;
  if (pendingSeries && !force) return pendingSeries;
  pendingSeries = (async () => {
    try { series = hasFirebase ? await fetchFirestore('series', normalizeSeries) : []; }
    finally { pendingSeries = null; }
    return series;
  })();
  return pendingSeries;
}

export const episodeCount = s => s.seasons.reduce((t, x) => t + (x.episodes?.length || 0), 0);
// Épisodes vus : tous pour une série terminée, jusqu'au dernier épisode noté sinon
export function episodesSeen(s) {
  if (ALL_SEEN.includes(s.status)) return episodeCount(s);
  if (!s.progress) return 0;
  return s.seasons.reduce((t, x) => t + (x.n < s.progress.season ? x.episodes.length : x.n === s.progress.season ? Math.min(s.progress.episode, x.episodes.length) : 0), 0);
}
export const isEpisodeSeen = (s, season, episode) => ALL_SEEN.includes(s.status)
  || Boolean(s.progress && (season < s.progress.season || (season === s.progress.season && episode <= s.progress.episode)));
const STATUS_ORDER = { watching: 0, paused: 1, uptodate: 2, finished: 3, abandoned: 4, watchlist: 5 };
export const episodeKey = (season, episode) => `s${season}e${episode}`;
export const bySeriesRecent = (a, b) => (b.endedAt || b.startedAt || b.addedAt || '').localeCompare(a.endedAt || a.startedAt || a.addedAt || '') || a.title.localeCompare(b.title, 'fr');
export const sortSeries = list => [...list].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || bySeriesRecent(a, b));
