import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { COLORS, RADIUS } from '../utils/theme';
import { usePlayer } from '../store/PlayerContext';

export default function MiniPlayer() {
  const navigation = useNavigation();
  const { currentSong, isPlaying, togglePlay, playNext, position, duration, isLoading } = usePlayer();
  if (!currentSong) return null;
  const progress = duration > 0 ? position / duration : 0;
  const open = () => navigation.navigate('SongDetail', { songId: currentSong.id });

  return (
    <TouchableOpacity activeOpacity={0.95} onPress={open} style={styles.wrap}>
      <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.container}>
        <View style={styles.progressBg}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <View style={styles.content}>
          <View style={styles.cross}><Text style={styles.crossText}>✝</Text></View>
          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={1}>{currentSong.title}</Text>
            <Text style={styles.artist} numberOfLines={1}>
              {isLoading ? 'Chargement…' : currentSong.artist || 'Gloria'}
            </Text>
          </View>
          <TouchableOpacity onPress={togglePlay} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name={isPlaying ? 'pause-circle' : 'play-circle'} size={38} color={COLORS.white} />
          </TouchableOpacity>
          <TouchableOpacity onPress={playNext} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="play-skip-forward" size={22} color="rgba(255,255,255,0.85)" />
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 10, right: 10, bottom: 64 },
  container: { borderRadius: RADIUS.lg, overflow: 'hidden', elevation: 6 },
  progressBg: { height: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  progressFill: { height: 3, backgroundColor: COLORS.gold },
  content: { flexDirection: 'row', alignItems: 'center', padding: 10, gap: 12 },
  cross: {
    width: 40, height: 40, borderRadius: RADIUS.md, backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center', justifyContent: 'center',
  },
  crossText: { color: COLORS.gold, fontSize: 20 },
  info: { flex: 1 },
  title: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  artist: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 1 },
});
