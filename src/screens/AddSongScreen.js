import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, SafeAreaView, Alert, ActivityIndicator,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, CATEGORIES } from '../utils/theme';
import { useLibrary } from '../store/LibraryContext';

export default function AddSongScreen() {
  const { addSong, importAudioFile } = useLibrary();
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [category, setCategory] = useState('autre');
  const [lyrics, setLyrics] = useState('');
  const [pickedFile, setPickedFile] = useState(null);
  const [saving, setSaving] = useState(false);

  async function pickAudio() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        const file = result.assets[0];
        setPickedFile(file);
        if (!title) {
          // Auto-fill title from filename (remove extension)
          const name = file.name.replace(/\.[^.]+$/, '');
          setTitle(name);
        }
      }
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de sélectionner le fichier.');
    }
  }

  async function getDuration(uri) {
    try {
      const { sound } = await Audio.Sound.createAsync({ uri });
      const status = await sound.getStatusAsync();
      await sound.unloadAsync();
      return status.durationMillis || 0;
    } catch {
      return 0;
    }
  }

  async function handleSave() {
    if (!title.trim()) { Alert.alert('Attention', 'Veuillez entrer un titre.'); return; }
    if (!pickedFile) { Alert.alert('Attention', 'Veuillez sélectionner un fichier audio.'); return; }

    setSaving(true);
    try {
      const localUri = await importAudioFile(pickedFile.uri, pickedFile.name);
      const duration = await getDuration(localUri);
      await addSong({ title: title.trim(), artist: artist.trim(), category, lyrics, localUri, duration });
      // Reset form
      setTitle(''); setArtist(''); setCategory('autre'); setLyrics(''); setPickedFile(null);
      Alert.alert('✓ Ajoutée', `"${title}" a été ajoutée à votre bibliothèque.`);
    } catch (e) {
      Alert.alert('Erreur', 'Impossible d\'ajouter la chanson : ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Ajouter une chanson</Text>

        {/* File picker */}
        <TouchableOpacity style={styles.filePicker} onPress={pickAudio}>
          <Ionicons
            name={pickedFile ? 'musical-note' : 'cloud-upload-outline'}
            size={28}
            color={pickedFile ? COLORS.primary : COLORS.textTertiary}
          />
          <Text style={[styles.filePickerText, pickedFile && styles.filePickerActive]}>
            {pickedFile ? pickedFile.name : 'Sélectionner un fichier audio (MP3, AAC...)'}
          </Text>
        </TouchableOpacity>

        {/* Title */}
        <View style={styles.field}>
          <Text style={styles.label}>Titre *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="ex: Ave Maria"
            placeholderTextColor={COLORS.textTertiary}
          />
        </View>

        {/* Artist */}
        <View style={styles.field}>
          <Text style={styles.label}>Artiste / Chœur</Text>
          <TextInput
            style={styles.input}
            value={artist}
            onChangeText={setArtist}
            placeholder="ex: Schola Gregoriana"
            placeholderTextColor={COLORS.textTertiary}
          />
        </View>

        {/* Category */}
        <View style={styles.field}>
          <Text style={styles.label}>Catégorie</Text>
          <View style={styles.catGrid}>
            {CATEGORIES.filter(c => c.id !== 'all').map(cat => (
              <TouchableOpacity
                key={cat.id}
                style={[styles.catOption, category === cat.id && styles.catOptionActive]}
                onPress={() => setCategory(cat.id)}
              >
                <Text style={[styles.catOptionText, category === cat.id && styles.catOptionTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Lyrics */}
        <View style={styles.field}>
          <Text style={styles.label}>Paroles (optionnel)</Text>
          <TextInput
            style={[styles.input, styles.lyricsInput]}
            value={lyrics}
            onChangeText={setLyrics}
            placeholder={"Entrez les paroles de la chanson ici...\n\nEx:\nSeigneur prends pitié\nChrist prends pitié..."}
            placeholderTextColor={COLORS.textTertiary}
            multiline
            textAlignVertical="top"
          />
        </View>

        {/* Save button */}
        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator color={COLORS.white} />
            : <Text style={styles.saveBtnText}>Ajouter à la bibliothèque</Text>
          }
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.lg, paddingBottom: 60 },
  heading: { fontSize: 22, fontWeight: '600', color: COLORS.primary, marginBottom: 20 },
  filePicker: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: COLORS.border, borderStyle: 'dashed',
    padding: 20, marginBottom: SPACING.lg,
  },
  filePickerText: { flex: 1, fontSize: 14, color: COLORS.textTertiary, lineHeight: 20 },
  filePickerActive: { color: COLORS.primary, fontWeight: '500' },
  field: { marginBottom: SPACING.lg },
  label: { fontSize: 13, fontWeight: '500', color: COLORS.textSecondary, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    borderWidth: 0.5, borderColor: COLORS.border,
    paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 15, color: COLORS.text,
  },
  lyricsInput: { height: 160, paddingTop: 12 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catOption: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: RADIUS.full, borderWidth: 0.5, borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  catOptionActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catOptionText: { fontSize: 13, color: COLORS.textSecondary },
  catOptionTextActive: { color: COLORS.white },
  saveBtn: {
    backgroundColor: COLORS.primary, borderRadius: RADIUS.lg,
    paddingVertical: 15, alignItems: 'center', marginTop: 8,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { fontSize: 16, fontWeight: '600', color: COLORS.white },
});
