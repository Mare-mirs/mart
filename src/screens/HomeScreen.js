import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, ScrollView, SafeAreaView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { COLORS, SPACING, RADIUS, SHADOW, CATEGORIES, CATEGORY_STYLE } from '../utils/theme';
import { getSeason } from '../utils/liturgy';
import { useLibrary } from '../store/LibraryContext';
import { usePlayer } from '../store/PlayerContext';
import SongItem from '../components/SongItem';

export default function HomeScreen() {
  const navigation = useNavigation();
  const { songs, getSongsByCategory, searchSongs } = useLibrary();
  const { playSong } = usePlayer();
  const [activeCategory, setActiveCategory] = useState('all');
  const [query, setQuery] = useState('');
  const season = useMemo(() => getSeason(new Date()), []);

  const displayed = useMemo(() => {
    if (query.trim()) return searchSongs(query);
    return getSongsByCategory(activeCategory);
  }, [query, activeCategory, songs]);

  const recent = useMemo(
    () => songs.filter(s => s.lastPlayedAt).sort((a, b) => b.lastPlayedAt.localeCompare(a.lastPlayedAt)).slice(0, 8),
    [songs]
  );

  function handlePlay(song) {
    playSong(song, displayed);
    navigation.navigate('SongDetail', { songId: song.id });
  }
  const discover = q => navigation.navigate('Découvrir', { q, t: Date.now() });

  const header = (
    <View>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>✝ Gloria</Text>
          <Text style={styles.subtitle}>{songs.length} chant{songs.length > 1 ? 's' : ''} hors ligne</Text>
        </View>
        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('Profil')}>
          <Ionicons name="settings-outline" size={20} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <LinearGradient colors={season.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Text style={styles.heroTag}>TEMPS LITURGIQUE</Text>
        <Text style={styles.heroTitle}>{season.label}</Text>
        <Text style={styles.heroBlurb}>{season.blurb}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }}>
          {season.suggestions.map(s => (
            <TouchableOpacity key={s} style={styles.heroChip} onPress={() => discover(s)}>
              <Ionicons name="search" size={12} color={COLORS.white} />
              <Text style={styles.heroChipText}>{s}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <Text style={styles.heroCross}>✝</Text>
      </LinearGradient>

      {recent.length > 0 && !query && (
        <View style={{ marginTop: SPACING.xl }}>
          <Text style={styles.section}>Reprendre l’écoute</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {recent.map(s => {
              const cat = CATEGORY_STYLE[s.category] || CATEGORY_STYLE.autre;
              return (
                <TouchableOpacity key={s.id} style={styles.recentCard} onPress={() => handlePlay(s)}>
                  <View style={[styles.recentArt, { backgroundColor: cat.bg }]}>
                    <Ionicons name={cat.icon} size={28} color={cat.color} />
                  </View>
                  <Text style={styles.recentTitle} numberOfLines={2}>{s.title}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      <Text style={[styles.section, { marginTop: SPACING.xl }]}>Ma bibliothèque</Text>
      <View style={styles.searchBar}>
        <Ionicons name="search" size={16} color={COLORS.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Titre, artiste ou paroles…"
          placeholderTextColor={COLORS.textTertiary}
          value={query}
          onChangeText={setQuery}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={16} color={COLORS.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      {!query && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.md }}>
          {CATEGORIES.map(c => {
            const active = activeCategory === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setActiveCategory(c.id)}
              >
                <Ionicons name={c.icon} size={13} color={active ? COLORS.white : COLORS.primary} />
                <Text style={[styles.chipText, active && { color: COLORS.white }]}>{c.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={displayed}
        keyExtractor={s => s.id}
        ListHeaderComponent={header}
        renderItem={({ item }) => <SongItem song={item} onPress={() => handlePlay(item)} />}
        contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 150 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><Ionicons name="cloud-download" size={34} color={COLORS.primary} /></View>
            <Text style={styles.emptyTitle}>
              {songs.length === 0 ? 'Votre bibliothèque est vide' : 'Aucun chant ici'}
            </Text>
            <Text style={styles.emptyText}>
              Trouvez des chants catholiques en ligne et téléchargez-les pour les écouter sans connexion.
            </Text>
            <TouchableOpacity style={styles.cta} onPress={() => discover('')}>
              <Text style={styles.ctaText}>Découvrir des chants</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.lg },
  brand: { fontSize: 28, fontWeight: '800', color: COLORS.primary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  hero: { borderRadius: RADIUS.xl, padding: SPACING.xl, overflow: 'hidden', ...SHADOW },
  heroTag: { color: 'rgba(255,255,255,0.7)', fontSize: 11, letterSpacing: 2 },
  heroTitle: { color: COLORS.white, fontSize: 26, fontWeight: '800', marginTop: 6 },
  heroBlurb: { color: 'rgba(255,255,255,0.88)', fontSize: 14, marginTop: 6, lineHeight: 20, maxWidth: '85%' },
  heroChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADIUS.full, marginRight: 8,
  },
  heroChipText: { color: COLORS.white, fontSize: 12, fontWeight: '600' },
  heroCross: { position: 'absolute', right: 14, top: 4, fontSize: 70, color: 'rgba(255,255,255,0.12)' },
  section: { fontSize: 17, fontWeight: '700', color: COLORS.text, marginBottom: SPACING.md },
  recentCard: { width: 112, marginRight: 12 },
  recentArt: { width: 112, height: 112, borderRadius: RADIUS.lg, alignItems: 'center', justifyContent: 'center' },
  recentTitle: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginTop: 6 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.lg, gap: 8, marginBottom: SPACING.md, ...SHADOW,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 15, color: COLORS.text },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: RADIUS.full, backgroundColor: COLORS.surface, marginRight: 8, borderWidth: 0.5, borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  empty: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#FBE9EB', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text, marginTop: 14 },
  emptyText: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  cta: { marginTop: 18, backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: RADIUS.full },
  ctaText: { color: COLORS.white, fontWeight: '700' },
});
