import React, { useRef, useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, SafeAreaView, Modal,
  FlatList, ActivityIndicator, BackHandler, Alert, ScrollView,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { COLORS, SPACING, RADIUS } from '../utils/theme';
import { useLibrary } from '../store/LibraryContext';
import { EXTERNAL } from '../services/links';
import { AUDIO_RE, itemFromUrl, downloadWithFeedback } from '../services/webDownload';

const DETECT_JS = `
(function () {
  function collect() {
    var urls = {};
    document.querySelectorAll('a[href],audio[src],source[src]').forEach(function (el) {
      var u = el.href || el.src;
      if (u && /\\.(mp3|m4a|aac|ogg|wav)(\\?|#|$)/i.test(u)) {
        urls[u] = (el.textContent || el.title || el.getAttribute('aria-label') || '').trim().slice(0, 80);
      }
    });
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'audio',
      page: location.href,
      items: Object.keys(urls).map(function (u) { return { url: u, label: urls[u] }; })
    }));
  }
  collect();
  setTimeout(collect, 2500);
  setTimeout(collect, 6000);
})();
true;
`;

function toUrl(text) {
  const t = text.trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[^\s]+\.[a-z]{2,}(\/.*)?$/i.test(t)) return 'https://' + t;
  return 'https://www.google.com/search?q=' + encodeURIComponent(t);
}

export default function BrowserScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { downloadSong, downloads, findBySource } = useLibrary();
  const q = route.params?.q || '';
  const startUrl =
    route.params?.url ||
    'https://www.google.com/search?q=' + encodeURIComponent((q || 'chants catholiques') + ' mp3');

  const webRef = useRef(null);
  const pageUrl = useRef(startUrl);
  const [uri, setUri] = useState(startUrl);
  const [input, setInput] = useState(startUrl);
  const [nav, setNav] = useState({ canGoBack: false, loading: false });
  const [found, setFound] = useState([]);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (nav.canGoBack && webRef.current) { webRef.current.goBack(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [nav.canGoBack]);

  function go(url) {
    if (!url) return;
    setUri(url);
    setInput(url);
  }

  function download(url, label) {
    return downloadWithFeedback(downloadSong, itemFromUrl(url, label, pageUrl.current));
  }

  function onRequest(req) {
    if (AUDIO_RE.test(req.url)) {
      Alert.alert('Télécharger ce chant ?', decodeURIComponent(req.url.split('?')[0].split('/').pop()), [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Télécharger', onPress: () => download(req.url, '') },
      ]);
      return false;
    }
    return true;
  }

  function onMessage(e) {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'audio') {
        pageUrl.current = msg.page || pageUrl.current;
        setFound(msg.items || []);
      }
    } catch {}
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.bar}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="close" size={26} color={COLORS.white} />
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => go(toUrl(input))}
          autoCapitalize="none"
          autoCorrect={false}
          selectTextOnFocus
          returnKeyType="go"
          placeholder="Rechercher ou saisir une adresse"
          placeholderTextColor="rgba(255,255,255,0.5)"
        />
        <TouchableOpacity onPress={() => (nav.loading ? webRef.current?.stopLoading() : webRef.current?.reload())}>
          <Ionicons name={nav.loading ? 'close-circle-outline' : 'refresh'} size={24} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shortcuts} contentContainerStyle={{ paddingHorizontal: SPACING.md }}>
        {EXTERNAL.map(e => (
          <TouchableOpacity key={e.id} style={styles.short} onPress={() => go(e.url(q))}>
            <Ionicons name={e.icon} size={14} color={e.color} />
            <Text style={styles.shortText}>{e.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={{ flex: 1 }}>
        <WebView
          ref={webRef}
          source={{ uri }}
          javaScriptEnabled
          domStorageEnabled
          setSupportMultipleWindows={false}
          injectedJavaScript={DETECT_JS}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={onRequest}
          onLoadStart={() => { setFound([]); setNav(n => ({ ...n, loading: true })); }}
          onLoadEnd={() => setNav(n => ({ ...n, loading: false }))}
          onNavigationStateChange={s => {
            setNav(n => ({ ...n, canGoBack: s.canGoBack }));
            if (s.url) { setInput(s.url); pageUrl.current = s.url; }
          }}
          startInLoadingState
          renderLoading={() => <ActivityIndicator style={StyleSheet.absoluteFill} color={COLORS.primary} size="large" />}
        />

        {found.length > 0 && (
          <TouchableOpacity style={styles.pill} onPress={() => setSheet(true)} activeOpacity={0.9}>
            <Ionicons name="musical-notes" size={18} color={COLORS.primaryDark} />
            <Text style={styles.pillText}>
              {found.length} chant{found.length > 1 ? 's' : ''} à télécharger sur cette page
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Chants trouvés</Text>
              <TouchableOpacity onPress={() => setSheet(false)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={found}
              keyExtractor={i => i.url}
              renderItem={({ item }) => {
                const sid = 'web:' + item.url;
                const done = !!findBySource(sid);
                const prog = downloads[sid];
                const name = itemFromUrl(item.url, item.label).title;
                return (
                  <View style={styles.row}>
                    <Ionicons name="musical-note" size={20} color={COLORS.primaryLight} />
                    <Text style={styles.rowText} numberOfLines={2}>{name}</Text>
                    {done ? (
                      <Ionicons name="checkmark-circle" size={26} color={COLORS.success} />
                    ) : prog !== undefined ? (
                      <Text style={styles.prog}>{Math.round(prog * 100)}%</Text>
                    ) : (
                      <TouchableOpacity onPress={() => download(item.url, item.label)}>
                        <Ionicons name="cloud-download-outline" size={26} color={COLORS.primary} />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              }}
            />
            <Text style={styles.legal}>
              Téléchargez uniquement des chants dont vous avez le droit de vous servir (domaine public, licence libre, autorisation de l’auteur ou de la paroisse).
            </Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.primaryDark },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  input: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.14)', color: COLORS.white,
    borderRadius: RADIUS.full, paddingHorizontal: 16, paddingVertical: 8, fontSize: 14,
  },
  shortcuts: { flexGrow: 0, backgroundColor: COLORS.background, paddingVertical: 8 },
  short: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.surface,
    borderRadius: RADIUS.full, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8,
    borderWidth: 0.5, borderColor: COLORS.border,
  },
  shortText: { fontSize: 12, color: COLORS.text, fontWeight: '600' },
  pill: {
    position: 'absolute', left: 16, right: 16, bottom: 20, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, backgroundColor: COLORS.gold, borderRadius: RADIUS.full,
    paddingVertical: 14, elevation: 8,
  },
  pillText: { color: COLORS.primaryDark, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: COLORS.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.lg, maxHeight: '75%' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: COLORS.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: COLORS.border },
  rowText: { flex: 1, fontSize: 15, color: COLORS.text },
  prog: { color: COLORS.primary, fontWeight: '700', width: 40, textAlign: 'right' },
  legal: { fontSize: 11, color: COLORS.textTertiary, marginTop: SPACING.md, lineHeight: 16 },
});
