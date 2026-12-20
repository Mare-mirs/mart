import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LibraryContext = createContext(null);

const SONGS_KEY = 'gloria_songs';
const SONGS_DIR = FileSystem.documentDirectory + 'songs/';

export function LibraryProvider({ children }) {
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloads, setDownloads] = useState({});
  const songsRef = useRef([]);

  useEffect(() => {
    initStorage();
  }, []);

  async function initStorage() {
    // Ensure songs directory exists
    const dirInfo = await FileSystem.getInfoAsync(SONGS_DIR);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(SONGS_DIR, { intermediates: true });
    }
    await loadSongs();
  }

  async function loadSongs() {
    try {
      const stored = await AsyncStorage.getItem(SONGS_KEY);
      if (stored) { const list = JSON.parse(stored); songsRef.current = list; setSongs(list); }
    } catch (e) {
      console.error('Erreur chargement chansons:', e);
    } finally {
      setLoading(false);
    }
  }

  async function saveSongs(newSongs) {
    songsRef.current = newSongs;
    await AsyncStorage.setItem(SONGS_KEY, JSON.stringify(newSongs));
    setSongs(newSongs);
  }

  // Add a song (after file has been copied locally)
  async function addSong(songData) {
    const newSong = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
      title: songData.title || 'Sans titre',
      artist: songData.artist || '',
      category: songData.category || 'autre',
      lyrics: songData.lyrics || '',
      localUri: songData.localUri,
      duration: songData.duration || 0,
      sourceId: songData.sourceId || null,
      source: songData.source || 'local',
      favorite: false,
      addedAt: new Date().toISOString(),
    };
    const updated = [newSong, ...songsRef.current];
    await saveSongs(updated);
    return newSong;
  }

  // Import audio file from device
  async function importAudioFile(fileUri, fileName) {
    const dest = SONGS_DIR + Date.now() + '_' + fileName;
    await FileSystem.copyAsync({ from: fileUri, to: dest });
    return dest;
  }

  async function updateSong(id, changes) {
    const updated = songsRef.current.map(s => s.id === id ? { ...s, ...changes } : s);
    await saveSongs(updated);
  }

  async function deleteSong(id) {
    const song = songsRef.current.find(s => s.id === id);
    if (song?.localUri) {
      try { await FileSystem.deleteAsync(song.localUri, { idempotent: true }); } catch {}
    }
    const updated = songsRef.current.filter(s => s.id !== id);
    await saveSongs(updated);
  }

  async function toggleFavorite(id) {
    const updated = songsRef.current.map(s => s.id === id ? { ...s, favorite: !s.favorite } : s);
    await saveSongs(updated);
  }


  function findBySource(sourceId) {
    return songsRef.current.find(s => s.sourceId === sourceId);
  }

  // Télécharge une chanson depuis internet et la range dans la bibliothèque (lecture hors ligne)
  async function downloadSong(item) {
    const sid = item.sourceId;
    if (findBySource(sid)) return findBySource(sid);
    if (downloads[sid] !== undefined) return null;
    setDownloads(d => ({ ...d, [sid]: 0 }));
    const safe = (item.title || 'chant').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 40);
    const ext = ((item.remoteUrl.match(/\.(mp3|m4a|aac|ogg|wav)(\?|#|$)/i) || [])[1] || 'mp3').toLowerCase();
    const dest = SONGS_DIR + Date.now() + '_' + safe + '.' + ext;
    try {
      const dl = FileSystem.createDownloadResumable(item.remoteUrl, dest, { headers: item.headers || {} }, p => {
        if (p.totalBytesExpectedToWrite > 0) {
          setDownloads(d => ({ ...d, [sid]: p.totalBytesWritten / p.totalBytesExpectedToWrite }));
        }
      });
      const res = await dl.downloadAsync();
      if (!res || res.status >= 400) throw new Error('Téléchargement impossible (' + (res?.status || '?') + ')');
      return await addSong({
        title: item.title, artist: item.artist, category: item.category,
        lyrics: item.lyrics, duration: item.duration,
        localUri: res.uri, sourceId: sid, source: item.source,
      });
    } catch (e) {
      try { await FileSystem.deleteAsync(dest, { idempotent: true }); } catch {}
      throw e;
    } finally {
      setDownloads(d => { const n = { ...d }; delete n[sid]; return n; });
    }
  }

  function getSongsByCategory(category) {
    if (category === 'all') return songs;
    if (category === 'favorites') return songs.filter(s => s.favorite);
    return songs.filter(s => s.category === category);
  }

  function searchSongs(query) {
    const q = query.toLowerCase();
    return songs.filter(s =>
      s.title.toLowerCase().includes(q) ||
      s.artist.toLowerCase().includes(q) ||
      s.lyrics.toLowerCase().includes(q)
    );
  }

  return (
    <LibraryContext.Provider value={{
      songs, loading, downloads, downloadSong, findBySource,
      addSong, importAudioFile, updateSong, deleteSong,
      toggleFavorite, getSongsByCategory, searchSongs,
    }}>
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  return useContext(LibraryContext);
}
