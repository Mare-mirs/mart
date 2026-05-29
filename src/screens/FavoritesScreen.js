import React from 'react';
import { View, Text, StyleSheet, FlatList, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { COLORS, SPACING } from '../utils/theme';
import { useLibrary } from '../store/LibraryContext';
import { usePlayer } from '../store/PlayerContext';
import SongItem from '../components/SongItem';

export default function FavoritesScreen() {
  const navigation = useNavigation();
  const { getSongsByCategory } = useLibrary();
  const { playSong } = usePlayer();
  const favorites = getSongsByCategory('favorites');

  function handlePlay(song) {
    playSong(song, favorites);
    navigation.navigate('SongDetail', { songId: song.id });
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>Favoris</Text>
      <FlatList
        data={favorites}
        keyExtractor={i => i.id}
        renderItem={({ item }) => <SongItem song={item} onPress={() => handlePlay(item)} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="heart-outline" size={48} color={COLORS.textTertiary} />
            <Text style={styles.emptyText}>
              Aucun favori pour l'instant.{'\n'}Appuyez sur ♡ pour en ajouter.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  heading: { fontSize: 22, fontWeight: '600', color: COLORS.primary, padding: SPACING.lg },
  list: { paddingBottom: 100 },
  empty: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 14, color: COLORS.textTertiary, textAlign: 'center', lineHeight: 22 },
});
