import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS } from '../utils/theme';
import { useLibrary } from '../store/LibraryContext';

export default function ProfileScreen() {
  const { songs } = useLibrary();
  const favorites = songs.filter(s => s.favorite).length;

  const stats = [
    { label: 'Chansons', value: songs.length, icon: 'musical-notes' },
    { label: 'Favoris', value: favorites, icon: 'heart' },
    { label: 'Catégories', value: new Set(songs.map(s => s.category)).size, icon: 'grid' },
  ];

  const menuItems = [
    { icon: 'information-circle-outline', label: 'À propos de Gloria', onPress: () => Alert.alert('Gloria', 'Application de musique catholique.\nVersion 1.1.0\n\nConservez vos cantiques, psaumes et chants liturgiques.') },
    { icon: 'help-circle-outline', label: 'Aide', onPress: () => Alert.alert('Aide', 'Onglet Découvrir : cherchez, écoutez puis touchez le nuage pour télécharger. Le bouton Web ouvre un navigateur intégré : touchez un lien MP3 ou la bannière dorée pour télécharger dans Gloria.\nOnglet + : importez vos propres fichiers MP3/AAC.') },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>✝</Text>
          </View>
          <Text style={styles.appName}>Gloria</Text>
          <Text style={styles.appSub}>Musique catholique</Text>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          {stats.map(s => (
            <View key={s.label} style={styles.statCard}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Menu */}
        <View style={styles.menu}>
          {menuItems.map(item => (
            <TouchableOpacity key={item.label} style={styles.menuItem} onPress={item.onPress}>
              <Ionicons name={item.icon} size={20} color={COLORS.primary} />
              <Text style={styles.menuLabel}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textTertiary} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.lg },
  avatarSection: { alignItems: 'center', paddingVertical: 24 },
  avatar: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#FDF0E6', alignItems: 'center', justifyContent: 'center',
    marginBottom: 10,
  },
  avatarText: { fontSize: 32 },
  appName: { fontSize: 22, fontWeight: '600', color: COLORS.primary },
  appSub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statCard: {
    flex: 1, backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    borderWidth: 0.5, borderColor: COLORS.border,
    padding: 14, alignItems: 'center',
  },
  statValue: { fontSize: 24, fontWeight: '600', color: COLORS.primary },
  statLabel: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  menu: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    borderWidth: 0.5, borderColor: COLORS.border, overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 0.5, borderBottomColor: COLORS.border,
  },
  menuLabel: { flex: 1, fontSize: 15, color: COLORS.text },
});
