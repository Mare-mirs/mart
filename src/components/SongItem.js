import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS } from '../utils/theme';
import { useLibrary } from '../store/LibraryContext';
import { usePlayer } from '../store/PlayerContext';

const CATEGORY_ICONS = {
  messe: { icon: 'flame', bg: '#FDF0E6' },
  psaumes: { icon: 'book', bg: '#EAF3DE' },
  cantiques: { icon: 'heart', bg: '#EEEDFE' },
  noel: { icon: 'star', bg: '#FAEEDA' },
  marie: { icon: 'flower', bg: '#FBEAF0' },
  autre: { icon: 'musical-note', bg: '#E6F1FB' },
};

function formatDuration(ms) {
  if (!ms) return '--:--';
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function SongItem({ song, onPress }) {
  const { toggleFavorite } = useLibrary();
  const { currentSong, isPlaying } = usePlayer();
  const isActive = currentSong?.id === song.id;
  const catStyle = CATEGORY_ICONS[song.category] || CATEGORY_ICONS.autre;

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.thumb, { backgroundColor: catStyle.bg }]}>
        {isActive
          ? <Ionicons name={isPlaying ? 'pause' : 'play'} size={18} color={COLORS.primary} />
          : <Ionicons name={catStyle.icon + '-outline'} size={18} color={COLORS.primaryLight} />
        }
      </View>
      <View style={styles.info}>
        <Text style={[styles.title, isActive && styles.titleActive]} numberOfLines={1}>
          {song.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {[song.artist, song.category].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          onPress={() => toggleFavorite(song.id)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name={song.favorite ? 'heart' : 'heart-outline'}
            size={18}
            color={song.favorite ? COLORS.accent : COLORS.textTertiary}
          />
        </TouchableOpacity>
        <Text style={styles.duration}>{formatDuration(song.duration)}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    paddingHorizontal: SPACING.lg, paddingVertical: 10,
    borderBottomWidth: 0.5, borderBottomColor: COLORS.border,
  },
  thumb: {
    width: 42, height: 42, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center',
  },
  info: { flex: 1, minWidth: 0 },
  title: { fontSize: 14, fontWeight: '500', color: COLORS.text },
  titleActive: { color: COLORS.primary },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  duration: { fontSize: 11, color: COLORS.textTertiary, minWidth: 36, textAlign: 'right' },
});
