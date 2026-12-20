import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, SafeAreaView } from 'react-native';
import Slider from '@react-native-community/slider';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { COLORS, SPACING, RADIUS, CATEGORY_STYLE } from '../utils/theme';
import { usePlayer } from '../store/PlayerContext';
import { useLibrary } from '../store/LibraryContext';
import { EXTERNAL } from '../services/links';

function formatTime(ms) {
  const s = Math.floor((ms || 0) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function SongDetailScreen() {
  const navigation = useNavigation();
  const { songId } = useRoute().params;
  const { songs, toggleFavorite } = useLibrary();
  const {
    currentSong, isPlaying, isLoading, position, duration, shuffle, repeat,
    togglePlay, seekTo, skipForward, skipBackward, playNext, playPrevious, toggleShuffle, cycleRepeat,
  } = usePlayer();
  const [showLyrics, setShowLyrics] = useState(false);

  const song = songs.find(s => s.id === songId) || currentSong;
  if (!song) return null;
  const cat = CATEGORY_STYLE[song.category] || CATEGORY_STYLE.autre;
  const lyricsUrl = EXTERNAL.find(e => e.id === 'google').url(song.title);
  const openBrowser = () => navigation.navigate('Navigateur', { url: lyricsUrl, q: song.title });
  const inLibrary = !!songs.find(s => s.id === song.id);

  return (
    <LinearGradient colors={[cat.color, COLORS.primaryDark, '#16060A']} locations={[0, 0.55, 1]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="chevron-down" size={30} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.topLabel}>EN COURS DE LECTURE</Text>
          <TouchableOpacity onPress={openBrowser} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="search" size={22} color={COLORS.white} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {!showLyrics && (
            <View style={styles.artWrap}>
              <View style={[styles.art, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                <View style={styles.artInner}>
                  <Ionicons name={cat.icon} size={34} color={COLORS.gold} />
                  <Text style={styles.cross}>✝</Text>
                  <Text style={styles.artLabel}>{cat.label.toUpperCase()}</Text>
                </View>
              </View>
            </View>
          )}

          <View style={styles.infoRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={2}>{song.title}</Text>
              <Text style={styles.artist}>{song.artist || cat.label}</Text>
            </View>
            {inLibrary && (
              <TouchableOpacity onPress={() => toggleFavorite(song.id)}>
                <Ionicons name={song.favorite ? 'heart' : 'heart-outline'} size={28} color={song.favorite ? '#FF6B6B' : COLORS.white} />
              </TouchableOpacity>
            )}
          </View>

          <Slider
            style={{ marginTop: 18 }}
            minimumValue={0}
            maximumValue={duration || 1}
            value={position}
            onSlidingComplete={seekTo}
            minimumTrackTintColor={COLORS.gold}
            maximumTrackTintColor="rgba(255,255,255,0.25)"
            thumbTintColor={COLORS.gold}
          />
          <View style={styles.timeRow}>
            <Text style={styles.time}>{formatTime(position)}</Text>
            <Text style={styles.time}>{formatTime(duration)}</Text>
          </View>

          <View style={styles.controls}>
            <TouchableOpacity onPress={toggleShuffle}>
              <Ionicons name="shuffle" size={24} color={shuffle ? COLORS.gold : 'rgba(255,255,255,0.6)'} />
            </TouchableOpacity>
            <TouchableOpacity onPress={playPrevious}>
              <Ionicons name="play-skip-back" size={30} color={COLORS.white} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.playBtn} onPress={togglePlay} activeOpacity={0.85}>
              <Ionicons name={isLoading ? 'hourglass' : isPlaying ? 'pause' : 'play'} size={34} color={COLORS.primaryDark} style={{ marginLeft: isPlaying ? 0 : 3 }} />
            </TouchableOpacity>
            <TouchableOpacity onPress={playNext}>
              <Ionicons name="play-skip-forward" size={30} color={COLORS.white} />
            </TouchableOpacity>
            <TouchableOpacity onPress={cycleRepeat}>
              <Ionicons name={repeat === 'one' ? 'repeat' : 'repeat'} size={24} color={repeat === 'off' ? 'rgba(255,255,255,0.6)' : COLORS.gold} />
              {repeat === 'one' && <Text style={styles.repeatOne}>1</Text>}
            </TouchableOpacity>
          </View>

          <View style={styles.secondary}>
            <TouchableOpacity style={styles.pill} onPress={skipBackward}>
              <Ionicons name="play-back" size={14} color={COLORS.white} />
              <Text style={styles.pillText}>15 s</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.pill, showLyrics && { backgroundColor: COLORS.gold }]} onPress={() => setShowLyrics(v => !v)}>
              <Ionicons name="document-text" size={14} color={showLyrics ? COLORS.primaryDark : COLORS.white} />
              <Text style={[styles.pillText, showLyrics && { color: COLORS.primaryDark }]}>Paroles</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.pill} onPress={skipForward}>
              <Text style={styles.pillText}>15 s</Text>
              <Ionicons name="play-forward" size={14} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          {showLyrics && (
            <View style={styles.lyricsBox}>
              {song.lyrics ? (
                <Text style={styles.lyrics}>{song.lyrics}</Text>
              ) : (
                <View style={{ alignItems: 'center' }}>
                  <Text style={styles.lyrics}>Pas de paroles enregistrées pour ce chant.</Text>
                  <TouchableOpacity style={[styles.pill, { marginTop: 14 }]} onPress={openBrowser}>
                    <Ionicons name="logo-google" size={14} color={COLORS.white} />
                    <Text style={styles.pillText}>Chercher les paroles</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.lg, paddingTop: SPACING.md },
  topLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, letterSpacing: 2 },
  content: { paddingHorizontal: SPACING.xl, paddingBottom: 40 },
  artWrap: { alignItems: 'center', marginTop: SPACING.xl },
  art: { width: 260, height: 260, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  artInner: { alignItems: 'center' },
  cross: { fontSize: 84, color: COLORS.gold, marginTop: 4 },
  artLabel: { color: 'rgba(255,255,255,0.7)', letterSpacing: 3, fontSize: 11, marginTop: 6 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginTop: SPACING.xl, gap: 12 },
  title: { color: COLORS.white, fontSize: 22, fontWeight: '800' },
  artist: { color: 'rgba(255,255,255,0.7)', fontSize: 15, marginTop: 4 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 },
  time: { color: 'rgba(255,255,255,0.65)', fontSize: 12 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 },
  playBtn: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.gold, alignItems: 'center', justifyContent: 'center' },
  repeatOne: { position: 'absolute', right: -2, top: -4, fontSize: 10, color: COLORS.gold, fontWeight: '800' },
  secondary: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 26 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 14, paddingVertical: 9, borderRadius: RADIUS.full },
  pillText: { color: COLORS.white, fontSize: 13, fontWeight: '600' },
  lyricsBox: { marginTop: SPACING.xl, backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: RADIUS.xl, padding: SPACING.xl },
  lyrics: { color: COLORS.white, fontSize: 17, lineHeight: 28, textAlign: 'center' },
});
