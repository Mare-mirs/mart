import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, ScrollView, SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { COLORS, SPACING, RADIUS, CATEGORIES } from '../utils/theme';
import { useLibrary } from '../store/LibraryContext';
import { usePlayer } from '../store/PlayerContext';
import SongItem from '../components/SongItem';

export default function HomeScreen() {
  const navigation = useNavigation();
  const { songs, getSongsByCategory, searchSongs } = useLibrary();
  const { playSong } = usePlayer();
  const [activeCategory, setActiveCategory] = useState('all');
  const [query, setQuery] = useState('');

  const displayedSongs = useMemo(() => {
    if (query.trim()) return searchSongs(query);
    return getSongsByCategory(activeCategory);
  }, [query, activeCategory, songs]);

  function handlePlay(song) {
    playSong(song, displayedSongs);
    navigation.navigate('SongDetail', { songId: song.id });
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>✝ Gloria</Text>
          <Text style={styles.subtitle}>{songs.length} chansons catholiques</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Profil')}>
          <Ionicons name="settings-outline" size={22} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={16} color={COLORS.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Chercher un cantique, psaume..."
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

      {/* Categories */}
      {!query && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.catsScroll}
          contentContainerStyle={styles.catsContent}
        >
          {CATEGORIES.map(cat => (
            <TouchableOpacity
              key={cat.id}
              style={[styles.catChip, activeCategory === cat.id && styles.catChipActive]}
              onPress={() => setActiveCategory(cat.id)}
            >
              <Text style={[styles.catLabel, activeCategory === cat.id && styles.catLabelActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Song list */}
      <FlatList
        data={displayedSongs}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <SongItem song={item} onPress={() => handlePlay(item)} />
        )}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <Text style={styles.sectionTitle}>
            {query ? `Résultats (${displayedSongs.length})` : 'Bibliothèque'}
          </Text>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="musical-notes-outline" size={48} color={COLORS.textTertiary} />
            <Text style={styles.emptyText}>
              {query ? 'Aucun résultat' : 'Aucune chanson.\nAppuyez sur + pour en ajouter.'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm,
  },
  title: { fontSize: 22, fontWeight: '600', color: COLORS.primary },
  subtitle: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.surfaceAlt,
    marginHorizontal: SPACING.lg, borderRadius: RADIUS.md,
    paddingHorizontal: 12, paddingVertical: 9,
    borderWidth: 0.5, borderColor: COLORS.border,
    marginBottom: SPACING.sm,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  catsScroll: { flexGrow: 0 },
  catsContent: { paddingHorizontal: SPACING.lg, gap: 8, paddingBottom: SPACING.sm },
  catChip: {
    paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: RADIUS.full, borderWidth: 0.5, borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  catChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catLabel: { fontSize: 13, color: COLORS.textSecondary },
  catLabelActive: { color: COLORS.white },
  sectionTitle: {
    fontSize: 13, fontWeight: '500', color: COLORS.textSecondary,
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm,
  },
  listContent: { paddingBottom: 100 },
  empty: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 14, color: COLORS.textTertiary, textAlign: 'center', lineHeight: 22 },
});
