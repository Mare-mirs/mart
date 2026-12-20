import { Alert, Platform, ToastAndroid } from 'react-native';
import { guessCategory } from './sources';

export const AUDIO_RE = /\.(mp3|m4a|aac|ogg|wav)(\?|#|$)/i;

export function itemFromUrl(url, label = '', referer = '') {
  let name = label && label.length > 2 ? label : '';
  if (!name) {
    const file = decodeURIComponent((url.split('?')[0].split('#')[0].split('/').pop() || 'chant'));
    name = file.replace(/\.(mp3|m4a|aac|ogg|wav)$/i, '').replace(/[_+\-]+/g, ' ').trim() || 'Chant';
  }
  return {
    sourceId: 'web:' + url,
    source: 'web',
    title: name,
    artist: '',
    category: guessCategory(name),
    lyrics: '',
    remoteUrl: url,
    headers: referer ? { Referer: referer } : {},
    duration: 0,
  };
}

export function notify(msg) {
  if (Platform.OS === 'android') ToastAndroid.show(msg, ToastAndroid.SHORT);
  else Alert.alert('Gloria', msg);
}

export async function downloadWithFeedback(downloadSong, item) {
  try {
    await downloadSong(item);
    notify('✓ « ' + item.title + ' » ajouté à votre bibliothèque');
  } catch (e) {
    Alert.alert('Téléchargement impossible', e.message || 'Le fichier n’a pas pu être téléchargé.');
  }
}
