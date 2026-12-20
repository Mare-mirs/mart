import React, { useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Linking, SafeAreaView, Dimensions } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS } from '../utils/theme';
import { usePlayer } from '../store/PlayerContext';

export default function YouTubeModal({ video, onClose }) {
  const [playing, setPlaying] = useState(true);
  const { currentSong, isPlaying, togglePlay } = usePlayer();
  const width = Dimensions.get('window').width;

  // Évite de jouer deux sons en même temps : on met la bibliothèque en pause.
  React.useEffect(() => {
    if (video && currentSong && isPlaying) togglePlay();
  }, [video]);

  return (
    <Modal visible={!!video} animationType="slide" onRequestClose={onClose} transparent={false}>
      <SafeAreaView style={styles.container}>
        <View style={styles.top}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="chevron-down" size={28} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.topLabel}>YOUTUBE</Text>
          <View style={{ width: 28 }} />
        </View>
        {video && (
          <>
            <YoutubePlayer
              height={Math.round((width * 9) / 16)}
              width={width}
              play={playing}
              videoId={video.videoId}
              onChangeState={s => { if (s === 'ended') setPlaying(false); }}
            />
            <View style={styles.info}>
              <Text style={styles.title}>{video.title}</Text>
              <Text style={styles.artist}>{video.artist}</Text>
              <TouchableOpacity
                style={styles.btn}
                onPress={() => Linking.openURL('https://www.youtube.com/watch?v=' + video.videoId)}
              >
                <Ionicons name="logo-youtube" size={18} color={COLORS.white} />
                <Text style={styles.btnText}>Ouvrir dans YouTube</Text>
              </TouchableOpacity>
              <Text style={styles.note}>
                La vidéo est lue via le lecteur officiel de YouTube. Elle se met en pause si vous quittez l’application.
              </Text>
            </View>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.primaryDark },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.lg },
  topLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12, letterSpacing: 2 },
  info: { padding: SPACING.xl },
  title: { color: COLORS.white, fontSize: 18, fontWeight: '700' },
  artist: { color: 'rgba(255,255,255,0.7)', fontSize: 14, marginTop: 4 },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#E62117', borderRadius: RADIUS.full, paddingVertical: 12, marginTop: SPACING.xl,
  },
  btnText: { color: COLORS.white, fontWeight: '600' },
  note: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: SPACING.lg, lineHeight: 17 },
});
