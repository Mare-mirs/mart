import { CATALOG_URL, JAMENDO_CLIENT_ID, YOUTUBE_API_KEY } from '../config';

async function getJson(url, ms = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error('Erreur serveur (' + res.status + ')');
    return await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Connexion trop lente. Réessayez.');
    if (String(e.message).includes('Network request failed')) {
      throw new Error('Pas de connexion internet.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export function guessCategory(text = '') {
  const t = text.toLowerCase();
  if (/(no[eë]l|nativit|christmas|adeste|minuit)/.test(t)) return 'noel';
  if (/(ave maria|marie|magnificat|salve regina|regina|rosaire|mary)/.test(t)) return 'marie';
  if (/(psaum|psalm)/.test(t)) return 'psaumes';
  if (/(kyrie|gloria|sanctus|agnus|credo|messe|mass|alléluia|alleluia|offertoire|communion)/.test(t)) return 'messe';
  if (/(cantique|hymn|hymne|chant)/.test(t)) return 'cantiques';
  return 'autre';
}

function clean(q) {
  return (q || '').replace(/["():\[\]{}\\\/^~*?!+\-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseLength(v) {
  if (!v) return 0;
  const s = String(v);
  if (s.includes(':')) {
    return s.split(':').reduce((acc, p) => acc * 60 + parseFloat(p || 0), 0) * 1000;
  }
  return Math.round(parseFloat(s) * 1000) || 0;
}

// 1) Catalogue personnel (JSON sur GitHub)
export async function fetchCatalog(query = '') {
  const data = await getJson(CATALOG_URL + '?t=' + Date.now());
  const q = query.toLowerCase();
  return (Array.isArray(data) ? data : [])
    .filter(x => x && x.url && x.title)
    .filter(x =>
      !q ||
      x.title.toLowerCase().includes(q) ||
      (x.artist || '').toLowerCase().includes(q) ||
      (x.lyrics || '').toLowerCase().includes(q)
    )
    .map(x => ({
      sourceId: 'gloria:' + (x.id || x.url),
      source: 'gloria',
      title: x.title,
      artist: x.artist || '',
      category: x.category || guessCategory(x.title),
      lyrics: x.lyrics || '',
      remoteUrl: x.url,
      duration: 0,
    }));
}

// 2) Internet Archive : chants grégoriens, hymnes, enregistrements du domaine public / libres
const ARCHIVE_BASE =
  '(catholic OR catholique OR gregorian OR grégorien OR liturgie OR liturgy OR hymn OR cantique OR messe OR psalm OR psaume)';

export async function searchArchive(query = '') {
  const q = clean(query);
  const full = q
    ? `(${q}) AND ${ARCHIVE_BASE} AND mediatype:audio`
    : `${ARCHIVE_BASE} AND mediatype:audio`;
  const url =
    'https://archive.org/advancedsearch.php?q=' + encodeURIComponent(full) +
    '&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator' +
    '&sort%5B%5D=downloads+desc&rows=30&page=1&output=json';
  const data = await getJson(url);
  const docs = data?.response?.docs || [];
  return docs.map(d => ({
    identifier: d.identifier,
    title: Array.isArray(d.title) ? d.title[0] : d.title || d.identifier,
    artist: Array.isArray(d.creator) ? d.creator.join(', ') : d.creator || '',
  }));
}

export async function getArchiveTracks(item) {
  const data = await getJson('https://archive.org/metadata/' + encodeURIComponent(item.identifier), 20000);
  const files = (data.files || []).filter(f => /\.mp3$/i.test(f.name || ''));
  const seen = new Set();
  const tracks = [];
  for (const f of files) {
    const key = (f.title || f.name).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const path = f.name.split('/').map(encodeURIComponent).join('/');
    const title = f.title || f.name.replace(/^.*\//, '').replace(/\.mp3$/i, '').replace(/_/g, ' ');
    tracks.push({
      sourceId: 'ia:' + item.identifier + '/' + f.name,
      source: 'archive',
      title,
      artist: f.creator || item.artist || '',
      category: guessCategory(title + ' ' + item.title),
      lyrics: '',
      remoteUrl: `https://archive.org/download/${encodeURIComponent(item.identifier)}/${path}`,
      duration: parseLength(f.length),
    });
    if (tracks.length >= 60) break;
  }
  return tracks;
}

// 3) Jamendo : musique chrétienne sous licence Creative Commons (clé gratuite requise)
export const JAMENDO_ENABLED = !!JAMENDO_CLIENT_ID;

export async function searchJamendo(query = '') {
  if (!JAMENDO_CLIENT_ID) return [];
  const url =
    'https://api.jamendo.com/v3.0/tracks/?client_id=' + JAMENDO_CLIENT_ID +
    '&format=json&limit=30&tags=christian&audiodlformat=mp32&order=popularity_total' +
    (clean(query) ? '&search=' + encodeURIComponent(clean(query)) : '');
  const data = await getJson(url);
  return (data.results || []).map(t => ({
    sourceId: 'jamendo:' + t.id,
    source: 'jamendo',
    title: t.name,
    artist: t.artist_name || '',
    category: guessCategory(t.name),
    lyrics: '',
    remoteUrl: t.audiodownload_allowed && t.audiodownload ? t.audiodownload : t.audio,
    duration: (t.duration || 0) * 1000,
  }));
}

// 4) YouTube : lecture en streaming via le lecteur officiel intégré (pas de téléchargement)
export const YOUTUBE_ENABLED = !!YOUTUBE_API_KEY;

function decodeHtml(t = '') {
  return t
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

export async function searchYouTube(query = '') {
  if (!YOUTUBE_API_KEY) return [];
  const q = clean(query);
  const term = !q ? 'chants catholiques' : /catholi|liturgi|messe|cantique|psaume|gr.gorien/i.test(q) ? q : q + ' chant catholique';
  const url =
    'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=25' +
    '&videoEmbeddable=true&videoCategoryId=10&safeSearch=strict' +
    '&q=' + encodeURIComponent(term) + '&key=' + YOUTUBE_API_KEY;
  const data = await getJson(url);
  if (data.error) throw new Error('YouTube : ' + (data.error.message || 'erreur'));
  return (data.items || []).map(it => ({
    sourceId: 'yt:' + it.id.videoId,
    source: 'youtube',
    videoId: it.id.videoId,
    title: decodeHtml(it.snippet.title),
    artist: decodeHtml(it.snippet.channelTitle),
    thumb: it.snippet.thumbnails?.medium?.url || it.snippet.thumbnails?.default?.url,
  }));
}

// Recherche à plat (comme Spotify) : on récupère directement les pistes des meilleurs résultats.
export async function searchArchiveTracks(query = '') {
  const albums = (await searchArchive(query)).slice(0, 8);
  const settled = await Promise.allSettled(albums.map(a => getArchiveTracks(a)));
  const out = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') {
      r.value.slice(0, 12).forEach(t => out.push({ ...t, album: albums[i].title }));
    }
  });
  return out;
}

export async function searchAll(query = '') {
  const [cat, jam, arc] = await Promise.allSettled([
    fetchCatalog(query), searchJamendo(query), searchArchiveTracks(query),
  ]);
  const list = [cat, jam, arc].flatMap(r => (r.status === 'fulfilled' ? r.value : []));
  if (list.length === 0) {
    const failed = [cat, jam, arc].find(r => r.status === 'rejected');
    if (failed && [cat, arc].every(r => r.status === 'rejected')) throw failed.reason;
  }
  return list;
}
