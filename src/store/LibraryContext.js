import React, { createContext, useContext, useState, useEffect } from 'react';
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LibraryContext = createContext(null);

const SONGS_KEY = 'gloria_songs';
const SONGS_DIR = FileSystem.documentDirectory + 'songs/';

export function LibraryProvider({ children }) {
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);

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
      if (stored) setSongs(JSON.parse(stored));
    } catch (e) {
      console.error('Erreur chargement chansons:', e);
    } finally {
      setLoading(false);
    }
  }

  async function saveSongs(newSongs) {
    await AsyncStorage.setItem(SONGS_KEY, JSON.stringify(newSongs));
    setSongs(newSongs);
  }

  // Add a song (after file has been copied locally)
  async function addSong(songData) {
    const newSong = {
      id: Date.now().toString(),
      title: songData.title || 'Sans titre',
      artist: songData.artist || '',
      category: songData.category || 'autre',
      lyrics: songData.lyrics || '',
      localUri: songData.localUri,
      duration: songData.duration || 0,
      favorite: false,
      addedAt: new Date().toISOString(),
    };
    const updated = [newSong, ...songs];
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
    const updated = songs.map(s => s.id === id ? { ...s, ...changes } : s);
    await saveSongs(updated);
  }

  async function deleteSong(id) {
    const song = songs.find(s => s.id === id);
    if (song?.localUri) {
      try { await FileSystem.deleteAsync(song.localUri, { idempotent: true }); } catch {}
    }
    const updated = songs.filter(s => s.id !== id);
    await saveSongs(updated);
  }

  async function toggleFavorite(id) {
    const updated = songs.map(s => s.id === id ? { ...s, favorite: !s.favorite } : s);
    await saveSongs(updated);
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
      songs, loading,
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
