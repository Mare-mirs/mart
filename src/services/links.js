import { Linking, Alert } from 'react-native';

const enc = encodeURIComponent;

function withContext(q) {
  const t = (q || '').trim();
  if (!t) return 'chants catholiques';
  return /catholi|liturgi|messe|cantique|psaume|gr[ée]gorien/i.test(t) ? t : t + ' chant catholique';
}

async function open(url) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Ouverture impossible', 'Impossible d’ouvrir ce lien sur cet appareil.');
  }
}

export const EXTERNAL = [
  { id: 'youtube', label: 'YouTube', icon: 'logo-youtube', color: '#E62117',
    url: q => 'https://www.youtube.com/results?search_query=' + enc(withContext(q)) },
  { id: 'spotify', label: 'Spotify', icon: 'musical-notes', color: '#1DB954',
    url: q => 'https://open.spotify.com/search/' + enc(withContext(q)) },
  { id: 'google', label: 'Paroles', icon: 'logo-google', color: '#4285F4',
    url: q => 'https://www.google.com/search?q=' + enc((q || 'chants catholiques') + ' paroles chant catholique') },
  { id: 'telegram', label: 'Telegram', icon: 'paper-plane', color: '#229ED9',
    url: q => 'https://www.google.com/search?q=' + enc('site:t.me ' + withContext(q)) },
  { id: 'web', label: 'Le web', icon: 'globe-outline', color: '#6D1F2F',
    url: q => 'https://www.google.com/search?q=' + enc(withContext(q) + ' mp3') },
];

export function openExternal(id, query) {
  const target = EXTERNAL.find(e => e.id === id);
  if (target) open(target.url(query));
}
