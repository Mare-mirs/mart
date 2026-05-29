import React from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { COLORS, SPACING, RADIUS, CATEGORIES } from '../utils/theme';
import { useLibrary } from '../store/LibraryContext';
import { usePlayer } from '../store/PlayerContext';

const CAT_COLORS = {
  messe: { bg: '#FDF0E6', accent: '#8B5E3C' },
  psaumes: { bg: '#EAF3DE', accent: '#3B6D11' },
  cantiques: { bg: '#EEEDFE', accent: '#534AB7' },
  noel: { bg: '#FAEEDA', accent: '#854F0B' },
  marie: { bg: '#FBEAF0', accent: '#993556' },
  autre: { bg: '#E6F1FB', accent: '#185FA5' },
};

export default function CategoriesScreen() {
  const navigation = useNavigation();
  const { getSongsByCategory } = useLibrary();
  const { playSong } = usePlayer();
  const cats = CATEGORIES.filter(c => c.id !== 'all');

  function playCategory(catId) {
    const songs = getSongsByCategory(catId);
    if (songs.length) {
      playSong(songs[0], songs);
      navigation.navigate('SongDetail', { songId: songs[0].id });
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>Catégories</Text>
      <FlatList
        data={cats}
        numColumns={2}
        keyExtractor={i => i.id}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: 12 }}
        renderItem={({ item }) => {
          const count = getSongsByCategory(item.id).length;
          const colors = CAT_COLORS[item.id] || CAT_COLORS.autre;
          return (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: colors.bg }]}
              onPress={() => playCategory(item.id)}
              activeOpacity={0.8}
            >
              <Ionicons name={item.icon + '-outline'} size={28} color={colors.accent} />
              <Text style={[styles.catName, { color: colors.accent }]}>{item.label}</Text>
              <Text style={[styles.catCount, { color: colors.accent }]}>
                {count} chanson{count !== 1 ? 's' : ''}
              </Text>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  heading: { fontSize: 22, fontWeight: '600', color: COLORS.primary, padding: SPACING.lg },
  grid: { paddingHorizontal: SPACING.lg, paddingBottom: 100 },
  card: {
    flex: 1, borderRadius: RADIUS.lg, padding: 18,
    gap: 6, marginBottom: 12,
  },
  catName: { fontSize: 15, fontWeight: '600', marginTop: 4 },
  catCount: { fontSize: 12, opacity: 0.75 },
});
