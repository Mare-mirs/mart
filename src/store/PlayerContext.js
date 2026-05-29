import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Audio } from 'expo-av';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const [currentSong, setCurrentSong] = useState(null);
  const [queue, setQueue] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const soundRef = useRef(null);

  useEffect(() => {
    Audio.setAudioModeAsync({
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
    });
    return () => {
      if (soundRef.current) soundRef.current.unloadAsync();
    };
  }, []);

  async function playSong(song, songQueue = []) {
    setIsLoading(true);
    try {
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
      const { sound } = await Audio.Sound.createAsync(
        { uri: song.localUri },
        { shouldPlay: true, progressUpdateIntervalMillis: 500 },
        onPlaybackStatusUpdate
      );
      soundRef.current = sound;
      setCurrentSong(song);
      setQueue(songQueue.length ? songQueue : [song]);
      setIsPlaying(true);
    } catch (e) {
      console.error('Erreur lecture:', e);
    } finally {
      setIsLoading(false);
    }
  }

  function onPlaybackStatusUpdate(status) {
    if (!status.isLoaded) return;
    setPosition(status.positionMillis || 0);
    setDuration(status.durationMillis || 0);
    setIsPlaying(status.isPlaying);
    if (status.didJustFinish) playNext();
  }

  async function togglePlay() {
    if (!soundRef.current) return;
    if (isPlaying) {
      await soundRef.current.pauseAsync();
    } else {
      await soundRef.current.playAsync();
    }
  }

  async function seekTo(millis) {
    if (soundRef.current) {
      await soundRef.current.setPositionAsync(millis);
    }
  }

  async function skipForward() {
    await seekTo(Math.min(position + 15000, duration));
  }

  async function skipBackward() {
    await seekTo(Math.max(position - 15000, 0));
  }

  async function playNext() {
    if (!currentSong || queue.length === 0) return;
    const idx = queue.findIndex(s => s.id === currentSong.id);
    if (idx < queue.length - 1) playSong(queue[idx + 1], queue);
  }

  async function playPrevious() {
    if (!currentSong || queue.length === 0) return;
    const idx = queue.findIndex(s => s.id === currentSong.id);
    if (idx > 0) playSong(queue[idx - 1], queue);
  }

  return (
    <PlayerContext.Provider value={{
      currentSong, isPlaying, isLoading,
      position, duration, queue,
      playSong, togglePlay, seekTo,
      skipForward, skipBackward,
      playNext, playPrevious,
    }}>
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  return useContext(PlayerContext);
}
