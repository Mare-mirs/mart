import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, SafeAreaView, Dimensions,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { COLORS, SPACING, RADIUS } from '../utils/theme';
import { usePlayer } from '../store/PlayerContext';
import { useLibrary } from '../store/LibraryContext';

const { width } = Dimensions.get('window');

function formatTime(ms) {
  const s = Math.floor((ms || 0) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function SongDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { songId } = route.params;
  const { songs, toggleFavorite } = useLibrary();
  const { currentSong, isPlaying, position, duration, togglePlay, seekTo, skipForward, skipBackward, playNext, playPrevious } = usePlayer();
  const [showLyrics, setShowLyrics] = useState(false);

  const song = songs.find(s => s.id === songId) || currentSong;
  if (!song) return null;

  return (
    <SafeAreaView style={styles.container}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-down" size={28} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.topLabel}>EN COURS</Text>
        <TouchableOpacity onPress={() => {}}>
          <Ionicons name="ellipsis-horizontal" size={22} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Art */}
        <View style={styles.artContainer}>
          <View style={styles.art}>
            <Text style={styles.artEmoji}>✝</Text>
          </View>
        </View>

        {/* Song info */}
        <View style={styles.infoRow}>
          <View style={styles.infoText}>
            <Text style={styles.songTitle}>{song.title}</Text>
            <Text style={styles.songArtist}>{song.artist || song.category || '—'}</Text>
          </View>
          <TouchableOpacity onPress={() => toggleFavorite(song.id)}>
            <Ionicons
              name={song.favorite ? 'heart' : 'heart-outline'}
              size={26}
              color={song.favorite ? '#FF6B6B' : 'rgba(255,255,255,0.6)'}
            />
          </TouchableOpacity>
        </View>

        {/* Slider */}
        <View style={styles.sliderContainer}>
          <Slider
            style={{ width: '100%', height: 40 }}
            minimumValue={0}
            maximumValue={duration || 1}
            value={position}
            onSlidingComplete={seekTo}
            minimumTrackTintColor="rgba(255,255,255,0.9)"
            maximumTrackTintColor="rgba(255,255,255,0.3)"
            thumbTintColor={COLORS.white}
          />
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatTime(position)}</Text>
            <Text style={styles.timeText}>{formatTime(duration)}</Text>
          </View>
        </View>

        {/* Controls */}
        <View style={styles.controls}>
          <TouchableOpacity onPress={playPrevious}>
            <Ionicons name="play-skip-back" size={32} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
          <TouchableOpacity onPress={skipBackward}>
            <Ionicons name="play-back" size={28} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.playBtn} onPress={togglePlay}>
            <Ionicons name={isPlaying ? 'pause' : 'play'} size={34} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={skipForward}>
            <Ionicons name="play-forward" size={28} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
          <TouchableOpacity onPress={playNext}>
            <Ionicons name="play-skip-forward" size={32} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
        </View>

        {/* Lyrics toggle */}
        {song.lyrics ? (
          <View style={styles.lyricsSection}>
            <TouchableOpacity
              style={styles.lyricsToggle}
              onPress={() => setShowLyrics(!showLyrics)}
            >
              <Text style={styles.lyricsToggleText}>
                {showLyrics ? 'Masquer les paroles' : 'Afficher les paroles'}
              </Text>
              <Ionicons
                name={showLyrics ? 'chevron-up' : 'chevron-down'}
                size={16}
                color="rgba(255,255,255,0.7)"
              />
            </TouchableOpacity>
            {showLyrics && (
              <View style={styles.lyricsBox}>
                <Text style={styles.lyricsText}>{song.lyrics}</Text>
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.primary },
  topBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: SPACING.md,
  },
  topLabel: { fontSize: 12, fontWeight: '500', color: 'rgba(255,255,255,0.7)', letterSpacing: 1 },
  content: { paddingHorizontal: SPACING.lg, paddingBottom: 40 },
  artContainer: { alignItems: 'center', marginVertical: 32 },
  art: {
    width: width - 80, height: width - 80,
    borderRadius: RADIUS.xl, backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  artEmoji: { fontSize: 80 },
  infoRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 24,
  },
  infoText: { flex: 1, marginRight: 12 },
  songTitle: { fontSize: 22, fontWeight: '600', color: COLORS.white },
  songArtist: { fontSize: 15, color: 'rgba(255,255,255,0.65)', marginTop: 4 },
  sliderContainer: { marginBottom: 8 },
  timeRow: {
    flexDirection: 'row', justifyContent: 'space-between', marginTop: -4,
  },
  timeText: { fontSize: 12, color: 'rgba(255,255,255,0.6)' },
  controls: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginVertical: 24,
  },
  playBtn: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: COLORS.white,
    alignItems: 'center', justifyContent: 'center',
  },
  lyricsSection: { marginTop: 8 },
  lyricsToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12,
  },
  lyricsToggleText: { fontSize: 14, color: 'rgba(255,255,255,0.75)' },
  lyricsBox: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: RADIUS.lg, padding: 16, marginTop: 8,
  },
  lyricsText: {
    fontSize: 15, color: 'rgba(255,255,255,0.9)',
    lineHeight: 26, textAlign: 'center',
  },
});
