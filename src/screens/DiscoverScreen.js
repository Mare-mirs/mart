import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, SafeAreaView,
  ActivityIndicator, ScrollView, Alert, Image, Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { COLORS, SPACING, RADIUS, SHADOW } from '../utils/theme';
import { useLibrary } from '../store/LibraryContext';
import { usePlayer } from '../store/PlayerContext';
import YouTubeModal from '../components/YouTubeModal';
import { fetchCatalog, searchArchiveTracks, searchAll, searchJamendo, searchYouTube, JAMENDO_ENABLED, YOUTUBE_ENABLED } from '../services/sources';
import { itemFromUrl, downloadWithFeedback, AUDIO_RE } from '../services/webDownload';

const SOURCES = [
  { id: 'all', label: 'Tout', icon: 'sparkles' },
  { id: 'archive', label: 'Chant grégorien', icon: 'musical-notes' },
  { id: 'gloria', label: 'Gloria', icon: 'albums' },
  ...(JAMENDO_ENABLED ? [{ id: 'jamendo', label: 'Jamendo', icon: 'headset' }] : []),
  ...(YOUTUBE_ENABLED ? [{ id: 'youtube', label: 'YouTube', icon: 'logo-youtube' }] : []),
];

const SOURCE_NAME = { gloria: 'Gloria', archive: 'Archive.org', jamendo: 'Jamendo', youtube: 'YouTube', web: 'Web' };

const SUGGESTIONS = [
  'Chant grégorien', 'Ave Maria', 'Magnificat', 'Kyrie', 'Alléluia',
  'Psaume', 'Noël', 'Salve Regina', 'Te Deum',
];

function formatDuration(ms) {
  if (!ms) return '';
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function TrackRow({ track, queue }) {
  const navigation = useNavigation();
  const { downloads, downloadSong, findBySource } = useLibrary();
  const { playSong, currentSong, isPlaying } = usePlayer();
  const local = findBySource(track.sourceId);
  const progress = downloads[track.sourceId];
  const isDownloading = progress !== undefined;
  const active = currentSong?.id === (local ? local.id : track.sourceId);

  function play() {
    const song = local || { ...track, id: track.sourceId };
    const list = queue.map(t => findBySource(t.sourceId) || { ...t, id: t.sourceId });
    playSong(song, list);
    navigation.navigate('SongDetail', { songId: song.id });
  }

  return (
    <View style={styles.card}>
      <View style={styles.trackRow}>
        <TouchableOpacity style={styles.trackMain} onPress={play} activeOpacity={0.7}>
          <View style={[styles.playBubble, active && { backgroundColor: COLORS.primary }]}>
            <Ionicons name={active && isPlaying ? 'pause' : 'play'} size={16} color={active ? COLORS.white : COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.trackTitle, active && { color: COLORS.primary }]} numberOfLines={2}>{track.title}</Text>
            <Text style={styles.trackMeta} numberOfLines={1}>
              {[track.artist || track.album, SOURCE_NAME[track.source], formatDuration(track.duration)].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </TouchableOpacity>
        {local ? (
          <Ionicons name="checkmark-circle" size={28} color={COLORS.success} />
        ) : isDownloading ? (
          <View style={styles.progressWrap}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.progressText}>{Math.round(progress * 100)}%</Text>
          </View>
        ) : (
          <TouchableOpacity onPress={() => downloadWithFeedback(downloadSong, track)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="cloud-download-outline" size={28} color={COLORS.primary} />
          </TouchableOpacity>
        )}
      </View>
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
        <Text style={styles.trackMeta} numberOfLines={1}>{item.artist} · streaming</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function DiscoverScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { downloadSong, findBySource } = useLibrary();
  const [source, setSource] = useState('all');
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [video, setVideo] = useState(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [bulk, setBulk] = useState(false);

  useEffect(() => {
    const q = route.params?.q;
    if (q !== undefined) { setQuery(q); setSubmitted(q); }
  }, [route.params?.t]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        let data = [];
        if (source === 'all') data = await searchAll(submitted);
        else if (source === 'archive') data = await searchArchiveTracks(submitted);
        else if (source === 'gloria') data = await fetchCatalog(submitted);
        else if (source === 'jamendo') data = await searchJamendo(submitted);
        else if (source === 'youtube') data = await searchYouTube(submitted);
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

  const openWeb = () => navigation.navigate('Navigateur', { q: query });

  async function downloadAll() {
    const todo = results.filter(t => t.remoteUrl && !findBySource(t.sourceId)).slice(0, 25);
    if (!todo.length) return;
    setBulk(true);
    let ok = 0;
    for (const t of todo) {
      try { await downloadSong(t); ok++; } catch {}
    }
    setBulk(false);
    Alert.alert('Téléchargement terminé', `${ok} chant${ok > 1 ? 's' : ''} ajouté${ok > 1 ? 's' : ''} à votre bibliothèque.`);
  }

  function downloadLink() {
    const url = linkText.trim();
    if (!/^https?:\/\//i.test(url)) {
      Alert.alert('Lien invalide', 'Collez un lien complet commençant par http:// ou https://');
      return;
    }
    if (!AUDIO_RE.test(url)) {
      Alert.alert('Ce n’est pas un fichier audio', 'Le lien doit se terminer par .mp3, .m4a, .aac… Pour une page web, utilisez le bouton Web.');
      return;
    }
    setLinkOpen(false);
    setLinkText('');
    downloadWithFeedback(downloadSong, itemFromUrl(url));
  }

  const pending = results.filter(t => t.remoteUrl && !findBySource(t.sourceId)).length;
  const isYT = source === 'youtube';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Découvrir</Text>
          <Text style={styles.subtitle}>Cherchez, écoutez, téléchargez</Text>
        </View>
        <TouchableOpacity style={styles.headBtn} onPress={() => setLinkOpen(true)}>
          <Ionicons name="link" size={18} color={COLORS.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.headBtn, styles.webBtn]} onPress={openWeb}>
          <Ionicons name="globe-outline" size={18} color={COLORS.white} />
          <Text style={styles.webText}>Web</Text>
        </TouchableOpacity>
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

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rowScroll} contentContainerStyle={{ paddingHorizontal: SPACING.lg }}>
        {SOURCES.map(s => (
          <TouchableOpacity key={s.id} style={[styles.tab, source === s.id && styles.tabActive]} onPress={() => setSource(s.id)}>
            <Ionicons name={s.icon} size={13} color={source === s.id ? COLORS.white : COLORS.primary} />
            <Text style={[styles.tabText, source === s.id && { color: COLORS.white }]}>{s.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rowScroll} contentContainerStyle={{ paddingHorizontal: SPACING.lg }}>
        {SUGGESTIONS.map(s => (
          <TouchableOpacity key={s} style={styles.chip} onPress={() => submit(s)}>
            <Text style={styles.chipText}>{s}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <View style={{ alignItems: 'center', marginTop: 40 }}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Recherche en cours…</Text>
        </View>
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
          <Text style={styles.emptyText}>Aucun résultat dans cette source.</Text>
          <TouchableOpacity style={styles.retry} onPress={openWeb}>
            <Text style={styles.retryText}>Chercher sur le web</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item, i) => item.sourceId || String(i)}
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 150 }}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            !isYT && pending > 1 ? (
              <TouchableOpacity style={styles.bulk} onPress={downloadAll} disabled={bulk}>
                {bulk ? <ActivityIndicator color={COLORS.white} size="small" /> : <Ionicons name="download" size={16} color={COLORS.white} />}
                <Text style={styles.bulkText}>{bulk ? 'Téléchargement en cours…' : `Tout télécharger (${Math.min(pending, 25)})`}</Text>
              </TouchableOpacity>
            ) : null
          }
          ListFooterComponent={
            <TouchableOpacity style={styles.moreWeb} onPress={openWeb}>
              <Ionicons name="globe-outline" size={18} color={COLORS.primary} />
              <Text style={styles.moreWebText}>Pas trouvé ? Chercher sur le web</Text>
            </TouchableOpacity>
          }
          renderItem={({ item }) =>
            isYT ? <YouTubeRow item={item} onOpen={setVideo} /> : <TrackRow track={item} queue={results} />
          }
        />
      )}

      <YouTubeModal video={video} onClose={() => setVideo(null)} />

      <Modal visible={linkOpen} transparent animationType="fade" onRequestClose={() => setLinkOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Télécharger depuis un lien</Text>
            <Text style={styles.dialogText}>Collez l’adresse d’un fichier audio (.mp3, .m4a…).</Text>
            <TextInput
              style={styles.dialogInput}
              placeholder="https://…/chant.mp3"
              placeholderTextColor={COLORS.textTertiary}
              value={linkText}
              onChangeText={setLinkText}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.dialogBtns}>
              <TouchableOpacity onPress={() => setLinkOpen(false)}><Text style={styles.cancel}>Annuler</Text></TouchableOpacity>
              <TouchableOpacity style={styles.retry} onPress={downloadLink}><Text style={styles.retryText}>Télécharger</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: SPACING.lg, paddingTop: SPACING.lg, paddingBottom: SPACING.sm },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.primary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  headBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  webBtn: { width: 'auto', flexDirection: 'row', gap: 6, paddingHorizontal: 16, backgroundColor: COLORS.primary },
  webText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, marginHorizontal: SPACING.lg,
    marginTop: SPACING.sm, paddingHorizontal: SPACING.md, borderRadius: RADIUS.lg, gap: 8, ...SHADOW,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 15, color: COLORS.text },
  rowScroll: { flexGrow: 0, marginTop: SPACING.md },
  tab: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: RADIUS.full, backgroundColor: COLORS.surface, marginRight: 8, borderWidth: 0.5, borderColor: COLORS.border,
  },
  tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceAlt, marginRight: 8 },
  chipText: { fontSize: 12, color: COLORS.textSecondary },
  loadingText: { marginTop: 12, color: COLORS.textSecondary, fontSize: 13 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, marginBottom: SPACING.sm, overflow: 'hidden', ...SHADOW },
  trackRow: { flexDirection: 'row', alignItems: 'center', padding: SPACING.md, gap: 12 },
  trackMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  playBubble: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FBE9EB', alignItems: 'center', justifyContent: 'center' },
  trackTitle: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  trackMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  progressWrap: { alignItems: 'center', width: 40 },
  progressText: { fontSize: 10, color: COLORS.primary, marginTop: 2 },
  ytRow: { flexDirection: 'row', alignItems: 'center', padding: SPACING.sm, gap: 12 },
  ytThumb: { width: 112, height: 63, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceAlt },
  ytPlay: { position: 'absolute', right: 6, bottom: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  bulk: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full, paddingVertical: 12, marginBottom: SPACING.md,
  },
  bulkText: { color: COLORS.white, fontWeight: '700' },
  moreWeb: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 18 },
  moreWebText: { color: COLORS.primary, fontWeight: '600' },
  empty: { alignItems: 'center', paddingHorizontal: 32, marginTop: 60 },
  emptyText: { marginTop: 12, textAlign: 'center', color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },
  retry: { marginTop: 16, backgroundColor: COLORS.primary, paddingHorizontal: 22, paddingVertical: 10, borderRadius: RADIUS.full },
  retryText: { color: COLORS.white, fontWeight: '600' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: SPACING.xl },
  dialog: { backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: SPACING.xl },
  dialogTitle: { fontSize: 18, fontWeight: '800', color: COLORS.primary },
  dialogText: { fontSize: 13, color: COLORS.textSecondary, marginTop: 6 },
  dialogInput: { marginTop: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: COLORS.text },
  dialogBtns: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 18, marginTop: SPACING.lg },
  cancel: { color: COLORS.textSecondary, fontWeight: '600' },
});
