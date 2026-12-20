import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  SafeAreaView, ActivityIndicator, ScrollView, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Image, Linking } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOW } from '../utils/theme';
import YouTubeModal from '../components/YouTubeModal';
import { EXTERNAL, openExternal } from '../services/links';
import { useLibrary } from '../store/LibraryContext';
import { usePlayer } from '../store/PlayerContext';
import {
  fetchCatalog, searchArchive, getArchiveTracks, searchJamendo, searchYouTube,
  JAMENDO_ENABLED, YOUTUBE_ENABLED,
} from '../services/sources';

const SOURCES = [
  { id: 'youtube', label: 'YouTube', icon: 'logo-youtube' },
  { id: 'archive', label: 'Archive.org', icon: 'archive' },
  { id: 'gloria', label: 'Gloria', icon: 'albums' },
  ...(JAMENDO_ENABLED ? [{ id: 'jamendo', label: 'Jamendo', icon: 'headset' }] : []),
];

const SUGGESTIONS = [
  'Chant grégorien', 'Ave Maria', 'Magnificat', 'Kyrie', 'Alléluia',
  'Psaume', 'Cantique de Noël', 'Salve Regina', 'Te Deum',
];

function formatDuration(ms) {
  if (!ms) return '';
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function TrackRow({ track, queue }) {
  const navigation = useNavigation();
  const { downloads, downloadSong, findBySource } = useLibrary();
  const { playSong } = usePlayer();
  const local = findBySource(track.sourceId);
  const progress = downloads[track.sourceId];
  const isDownloading = progress !== undefined;

  function play() {
    const song = local || { ...track, id: track.sourceId };
    const list = queue.map(t => findBySource(t.sourceId) || { ...t, id: t.sourceId });
    playSong(song, list);
    navigation.navigate('SongDetail', { songId: song.id });
  }

  async function download() {
    try {
      await downloadSong(track);
    } catch (e) {
      Alert.alert('Téléchargement', e.message || 'Échec du téléchargement.');
    }
  }

  return (
    <View style={styles.trackRow}>
      <TouchableOpacity style={styles.trackMain} onPress={play} activeOpacity={0.7}>
        <View style={styles.playBubble}>
          <Ionicons name="play" size={16} color={COLORS.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.trackTitle} numberOfLines={2}>{track.title}</Text>
          <Text style={styles.trackMeta} numberOfLines={1}>
            {[track.artist, formatDuration(track.duration)].filter(Boolean).join(' · ') || track.category}
          </Text>
        </View>
      </TouchableOpacity>
      {local ? (
        <Ionicons name="checkmark-circle" size={26} color="#3B8A4F" />
      ) : isDownloading ? (
        <View style={styles.progressWrap}>
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={styles.progressText}>{Math.round(progress * 100)}%</Text>
        </View>
      ) : (
        <TouchableOpacity onPress={download} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="cloud-download-outline" size={26} color={COLORS.primary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

function ArchiveAlbum({ item }) {
  const [open, setOpen] = useState(false);
  const [tracks, setTracks] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && tracks === null) {
      setLoading(true);
      setError('');
      try {
        setTracks(await getArchiveTracks(item));
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
  }

  return (
    <View style={styles.card}>
      <TouchableOpacity style={styles.albumHeader} onPress={toggle} activeOpacity={0.7}>
        <View style={styles.albumIcon}>
          <Ionicons name="albums-outline" size={20} color={COLORS.primaryLight} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.trackTitle} numberOfLines={2}>{item.title}</Text>
          {!!item.artist && <Text style={styles.trackMeta} numberOfLines={1}>{item.artist}</Text>}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={COLORS.textTertiary} />
      </TouchableOpacity>
      {open && (
        <View style={styles.tracksBox}>
          {loading && <ActivityIndicator style={{ margin: SPACING.md }} color={COLORS.primary} />}
          {!!error && <Text style={styles.errorSmall}>{error}</Text>}
          {tracks && tracks.length === 0 && (
            <Text style={styles.errorSmall}>Aucune piste MP3 dans cet enregistrement.</Text>
          )}
          {tracks && tracks.map(t => <TrackRow key={t.sourceId} track={t} queue={tracks} />)}
        </View>
      )}
    </View>
  );
}

function YouTubeRow({ item, onOpen }) {
  return (
    <TouchableOpacity style={[styles.card, styles.ytRow]} onPress={() => onOpen(item)} activeOpacity={0.8}>
      <View>
        <Image source={{ uri: item.thumb }} style={styles.ytThumb} />
        <View style={styles.ytPlay}><Ionicons name="play" size={14} color={COLORS.white} /></View>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.trackTitle} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.trackMeta} numberOfLines={1}>{item.artist}</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function DiscoverScreen() {
  const route = useRoute();
  const [source, setSource] = useState(YOUTUBE_ENABLED ? 'youtube' : 'archive');
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [video, setVideo] = useState(null);

  useEffect(() => {
    const q = route.params?.q;
    if (q !== undefined) {
      setQuery(q);
      setSubmitted(q);
    }
  }, [route.params?.t]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (source === 'youtube' && !YOUTUBE_ENABLED) { setResults([]); setError(''); return; }
      setLoading(true);
      setError('');
      try {
        let data = [];
        if (source === 'gloria') data = await fetchCatalog(submitted);
        else if (source === 'archive') data = await searchArchive(submitted);
        else if (source === 'youtube') data = await searchYouTube(submitted);
        else data = await searchJamendo(submitted);
        if (!cancelled) setResults(data);
      } catch (e) {
        if (!cancelled) { setResults([]); setError(e.message || 'Une erreur est survenue.'); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [source, submitted]);

  function submit(text) {
    const q = typeof text === 'string' ? text : query;
    setQuery(q);
    setSubmitted(q);
  }

  const needsKey = source === 'youtube' && !YOUTUBE_ENABLED;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Découvrir</Text>
        <Text style={styles.subtitle}>Les chants catholiques du monde entier</Text>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={16} color={COLORS.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Ave Maria, Kyrie, psaume, Noël…"
          placeholderTextColor={COLORS.textTertiary}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => submit()}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => submit('')}>
            <Ionicons name="close-circle" size={16} color={COLORS.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.label}>Chercher aussi sur</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={{ paddingHorizontal: SPACING.lg }}>
        {EXTERNAL.map(e => (
          <TouchableOpacity key={e.id} style={styles.extBtn} onPress={() => openExternal(e.id, query)}>
            <View style={[styles.extIcon, { backgroundColor: e.color }]}>
              <Ionicons name={e.icon} size={16} color={COLORS.white} />
            </View>
            <Text style={styles.extText}>{e.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.segment}>
        {SOURCES.map(s => (
          <TouchableOpacity
            key={s.id}
            style={[styles.segBtn, source === s.id && styles.segBtnActive]}
            onPress={() => setSource(s.id)}
          >
            <Ionicons name={s.icon} size={13} color={source === s.id ? COLORS.white : COLORS.textSecondary} />
            <Text style={[styles.segText, source === s.id && styles.segTextActive]}>{s.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.hint}>
        {source === 'youtube' && 'Lecture en streaming (lecteur officiel YouTube).'}
        {source === 'archive' && 'Téléchargement possible : chants libres de droits.'}
        {source === 'gloria' && 'Votre catalogue personnel, téléchargeable hors ligne.'}
        {source === 'jamendo' && 'Musique chrétienne sous licence libre, téléchargeable.'}
      </Text>

      {needsKey ? (
        <View style={styles.empty}>
          <Ionicons name="logo-youtube" size={44} color="#E62117" />
          <Text style={styles.emptyTitle}>Activer YouTube dans Gloria</Text>
          <Text style={styles.emptyText}>
            Ajoutez une clé gratuite « YouTube Data API v3 » dans le fichier src/config.js pour chercher
            et lire les chants directement ici. En attendant, ouvrez la recherche dans YouTube :
          </Text>
          <TouchableOpacity style={styles.retry} onPress={() => openExternal('youtube', query)}>
            <Text style={styles.retryText}>Ouvrir YouTube</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color={COLORS.primary} />
      ) : error ? (
        <View style={styles.empty}>
          <Ionicons name="cloud-offline-outline" size={44} color={COLORS.textTertiary} />
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity style={styles.retry} onPress={() => submit()}>
            <Text style={styles.retryText}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="musical-notes-outline" size={44} color={COLORS.textTertiary} />
          <Text style={styles.emptyText}>
            {source === 'gloria'
              ? 'Le catalogue Gloria est vide ou ne contient aucun résultat.'
              : 'Aucun résultat. Essayez un autre mot.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item, i) => item.sourceId || item.identifier || String(i)}
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 150 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) =>
            source === 'archive' ? (
              <ArchiveAlbum item={item} />
            ) : source === 'youtube' ? (
              <YouTubeRow item={item} onOpen={setVideo} />
            ) : (
              <View style={styles.card}>
                <TrackRow track={item} queue={results} />
              </View>
            )
          }
        />
      )}

      <YouTubeModal video={video} onClose={() => setVideo(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, color: COLORS.textSecondary, marginHorizontal: SPACING.lg, marginTop: SPACING.md, marginBottom: 6, letterSpacing: 1 },
  extBtn: { alignItems: 'center', marginRight: 14 },
  extIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  extText: { fontSize: 11, color: COLORS.textSecondary, marginTop: 4 },
  hint: { fontSize: 12, color: COLORS.textTertiary, marginHorizontal: SPACING.lg, marginTop: SPACING.sm },
  ytRow: { flexDirection: 'row', alignItems: 'center', padding: SPACING.sm, gap: 12 },
  ytThumb: { width: 112, height: 63, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceAlt },
  ytPlay: { position: 'absolute', right: 6, bottom: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text, marginTop: 12 },
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.lg, paddingBottom: SPACING.sm },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.primary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    marginHorizontal: SPACING.lg, marginTop: SPACING.sm, paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.lg, gap: 8, ...SHADOW,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 15, color: COLORS.text },
  segment: {
    flexDirection: 'row', marginHorizontal: SPACING.lg, marginTop: SPACING.md,
    backgroundColor: COLORS.surfaceAlt, borderRadius: RADIUS.md, padding: 3,
  },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: RADIUS.sm, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 4 },
  segBtnActive: { backgroundColor: COLORS.primary },
  segText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  segTextActive: { color: COLORS.white },
  chipsScroll: { flexGrow: 0 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface, borderWidth: 0.5, borderColor: COLORS.border, marginRight: 8,
  },
  chipText: { fontSize: 13, color: COLORS.primary },
  card: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, marginBottom: SPACING.md,
    overflow: 'hidden', ...SHADOW,
  },
  albumHeader: { flexDirection: 'row', alignItems: 'center', padding: SPACING.md, gap: 12 },
  albumIcon: {
    width: 40, height: 40, borderRadius: RADIUS.md, backgroundColor: '#FDF0E6',
    alignItems: 'center', justifyContent: 'center',
  },
  tracksBox: { borderTopWidth: 0.5, borderTopColor: COLORS.border, backgroundColor: COLORS.surfaceAlt },
  trackRow: { flexDirection: 'row', alignItems: 'center', padding: SPACING.md, gap: 12 },
  trackMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  playBubble: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#FDF0E6',
    alignItems: 'center', justifyContent: 'center',
  },
  trackTitle: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  trackMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  progressWrap: { alignItems: 'center', width: 40 },
  progressText: { fontSize: 10, color: COLORS.primary, marginTop: 2 },
  errorSmall: { padding: SPACING.md, fontSize: 13, color: COLORS.textSecondary },
  empty: { alignItems: 'center', paddingHorizontal: 32, marginTop: 60 },
  emptyText: { marginTop: 12, textAlign: 'center', color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },
  retry: { marginTop: 16, backgroundColor: COLORS.primary, paddingHorizontal: 22, paddingVertical: 10, borderRadius: RADIUS.full },
  retryText: { color: COLORS.white, fontWeight: '600' },
});
