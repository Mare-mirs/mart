import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { COLORS, RADIUS } from '../utils/theme';
import { usePlayer } from '../store/PlayerContext';

export default function MiniPlayer() {
  const navigation = useNavigation();
  const { currentSong, isPlaying, togglePlay, position, duration } = usePlayer();
  if (!currentSong) return null;

  const progress = duration > 0 ? position / duration : 0;

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={() => navigation.navigate('SongDetail', { songId: currentSong.id })}
      activeOpacity={0.95}
    >
      {/* Progress bar */}
      <View style={styles.progressBg}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <View style={styles.content}>
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>{currentSong.title}</Text>
          <Text style={styles.artist} numberOfLines={1}>{currentSong.artist || currentSong.category}</Text>
        </View>
        <View style={styles.controls}>
          <TouchableOpacity onPress={togglePlay} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={26}
              color={COLORS.white}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('SongDetail', { songId: currentSong.id })}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="chevron-up" size={20} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.primary,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  progressBg: { height: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
  progressFill: { height: '100%', backgroundColor: 'rgba(255,255,255,0.85)' },
  content: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 10, gap: 12,
  },
  info: { flex: 1, minWidth: 0 },
  title: { fontSize: 14, fontWeight: '500', color: COLORS.white },
  artist: { fontSize: 12, color: 'rgba(255,255,255,0.65)', marginTop: 1 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
