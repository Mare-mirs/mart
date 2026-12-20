import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, SHADOW, CATEGORY_STYLE } from '../utils/theme';
import { useLibrary } from '../store/LibraryContext';
import { usePlayer } from '../store/PlayerContext';

function formatDuration(ms) {
  if (!ms) return '';
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function SongItem({ song, onPress }) {
  const { toggleFavorite } = useLibrary();
  const { currentSong, isPlaying } = usePlayer();
  const isActive = currentSong?.id === song.id;
  const cat = CATEGORY_STYLE[song.category] || CATEGORY_STYLE.autre;

  return (
    <TouchableOpacity style={[styles.container, isActive && styles.active]} onPress={onPress} activeOpacity={0.8}>
      <View style={[styles.thumb, { backgroundColor: isActive ? COLORS.primary : cat.bg }]}>
        <Ionicons
          name={isActive ? (isPlaying ? 'pause' : 'play') : cat.icon}
          size={20}
          color={isActive ? COLORS.white : cat.color}
        />
      </View>
      <View style={styles.info}>
        <Text style={[styles.title, isActive && { color: COLORS.primary }]} numberOfLines={1}>{song.title}</Text>
        <View style={styles.metaRow}>
          <Ionicons name="arrow-down-circle" size={12} color={COLORS.success} />
          <Text style={styles.meta} numberOfLines={1}>
            {[song.artist, cat.label, formatDuration(song.duration)].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
      <TouchableOpacity onPress={() => toggleFavorite(song.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
        <Ionicons
          name={song.favorite ? 'heart' : 'heart-outline'}
          size={22}
          color={song.favorite ? COLORS.accent : COLORS.textTertiary}
        />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg, padding: SPACING.md, marginBottom: SPACING.sm, gap: 12, ...SHADOW,
  },
  active: { borderWidth: 1, borderColor: COLORS.primaryLight },
  thumb: { width: 48, height: 48, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  title: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  meta: { fontSize: 12, color: COLORS.textSecondary, flexShrink: 1 },
});
