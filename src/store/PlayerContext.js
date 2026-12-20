import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { Audio } from 'expo-av';
import { useLibrary } from './LibraryContext';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const { updateSong } = useLibrary();
  const [currentSong, setCurrentSong] = useState(null);
  const [queue, setQueue] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // off | all | one
  const soundRef = useRef(null);
  const live = useRef({});
  live.current = { currentSong, queue, shuffle, repeat, position };

  useEffect(() => {
    Audio.setAudioModeAsync({ staysActiveInBackground: true, playsInSilentModeIOS: true });
    return () => { if (soundRef.current) soundRef.current.unloadAsync(); };
  }, []);

  async function playSong(song, songQueue = []) {
    setIsLoading(true);
    try {
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
      const uri = song.localUri || song.remoteUrl;
      if (!uri) throw new Error('Aucune source audio');
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true, progressUpdateIntervalMillis: 500 },
        onStatus
      );
      soundRef.current = sound;
      const q = songQueue.length ? songQueue : [song];
      live.current.currentSong = song;
      live.current.queue = q;
      setCurrentSong(song);
      setQueue(q);
      setIsPlaying(true);
      if (song.localUri) updateSong(song.id, { lastPlayedAt: new Date().toISOString() });
    } catch (e) {
      Alert.alert('Lecture impossible', 'Impossible de lire ce chant. Vérifiez votre connexion.');
    } finally {
      setIsLoading(false);
    }
  }

  function onStatus(status) {
    if (!status.isLoaded) return;
    setPosition(status.positionMillis || 0);
    setDuration(status.durationMillis || 0);
    setIsPlaying(status.isPlaying);
    if (status.didJustFinish) {
      if (live.current.repeat === 'one') soundRef.current?.replayAsync();
      else playNext();
    }
  }

  function pick(dir) {
    const { currentSong: cur, queue: q, shuffle: sh, repeat: rp } = live.current;
    if (!cur || !q.length) return null;
    const idx = q.findIndex(s => s.id === cur.id);
    if (sh && q.length > 1) {
      let r;
      do { r = Math.floor(Math.random() * q.length); } while (r === idx);
      return q[r];
    }
    let n = idx + dir;
    if (n >= q.length) { if (rp === 'all') n = 0; else return null; }
    if (n < 0) n = rp === 'all' ? q.length - 1 : 0;
    return q[n];
  }

  async function togglePlay() {
    if (!soundRef.current) return;
    if (isPlaying) await soundRef.current.pauseAsync();
    else await soundRef.current.playAsync();
  }
  async function seekTo(ms) { if (soundRef.current) await soundRef.current.setPositionAsync(ms); }
  async function skipForward() { await seekTo(Math.min(position + 15000, duration)); }
  async function skipBackward() { await seekTo(Math.max(position - 15000, 0)); }
  function playNext() { const n = pick(1); if (n) playSong(n, live.current.queue); else setIsPlaying(false); }
  function playPrevious() {
    if (live.current.position > 3000) { seekTo(0); return; }
    const n = pick(-1);
    if (n) playSong(n, live.current.queue);
  }
  function toggleShuffle() { setShuffle(v => !v); }
  function cycleRepeat() { setRepeat(r => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')); }

  return (
    <PlayerContext.Provider value={{
      currentSong, isPlaying, isLoading, position, duration, queue,
      shuffle, repeat, toggleShuffle, cycleRepeat,
      playSong, togglePlay, seekTo, skipForward, skipBackward, playNext, playPrevious,
    }}>
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() { return useContext(PlayerContext); }
