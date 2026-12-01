import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Play, Pause } from 'lucide-react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { COLORS } from '../constants/theme';

interface VoiceNotePlayerProps {
  audioUrl: string;
  isOutgoing: boolean;
  /** Loudness samples 0..1 recorded with the note; older notes don't have one */
  waveform?: number[];
  /** Known length before playback starts */
  durationMs?: number;
}

const BAR_COUNT = 28;
// Shape used for voice notes recorded before waveforms were saved
const FALLBACK_SHAPE = [14, 22, 10, 26, 18, 30, 16, 24, 12, 20, 28, 14, 18, 10];

/** Resamples the stored waveform to BAR_COUNT bar heights (px). */
function barHeights(waveform?: number[]): number[] {
  if (!waveform || waveform.length === 0) return FALLBACK_SHAPE;
  return Array.from({ length: BAR_COUNT }, (_, i) => {
    const v = waveform[Math.min(waveform.length - 1, Math.floor((i / BAR_COUNT) * waveform.length))] ?? 0;
    return Math.round(4 + v * 26);
  });
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({ audioUrl, isOutgoing, waveform, durationMs: knownDurationMs }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const playerRef = useRef<AudioPlayer | null>(null);

  useEffect(() => {
    return () => {
      const player = playerRef.current;
      playerRef.current = null;
      if (player) {
        try {
          player.pause();
          player.remove();
        } catch {}
      }
    };
  }, []);

  const handlePlayPause = async () => {
    try {
      const existing = playerRef.current;
      if (existing) {
        if (isPlaying) {
          existing.pause();
          setIsPlaying(false);
        } else {
          existing.play();
          setIsPlaying(true);
        }
        return;
      }

      setIsLoading(true);
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });

      const player = createAudioPlayer({ uri: audioUrl }, { updateInterval: 200 });
      player.addListener('playbackStatusUpdate', (status) => {
        if (!status.isLoaded) return;
        setIsLoading(false);
        setPositionMs(Math.round(status.currentTime * 1000));
        if (status.duration > 0) setDurationMs(Math.round(status.duration * 1000));
        setIsPlaying(status.playing);
        if (status.didJustFinish) {
          setIsPlaying(false);
          setPositionMs(0);
          player.pause();
          player.seekTo(0).catch(() => {});
        }
      });
      player.setPlaybackRate(playbackRate);
      player.play();

      playerRef.current = player;
      setIsPlaying(true);
    } catch (err) {
      console.error('Error playing voice note:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const togglePlaybackRate = () => {
    const nextRate: 1 | 1.5 | 2 = playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    setPlaybackRate(nextRate);
    if (playerRef.current) {
      try {
        playerRef.current.setPlaybackRate(nextRate);
      } catch (err) {
        console.error('Error changing playback rate:', err);
      }
    }
  };

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const progress = durationMs > 0 ? positionMs / durationMs : 0;
  const waveformHeights = barHeights(waveform);
  const totalMs = durationMs || knownDurationMs || 0;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.playButton,
          isOutgoing ? styles.playButtonOutgoing : styles.playButtonIncoming,
        ]}
        onPress={handlePlayPause}
        activeOpacity={0.8}
        disabled={isLoading}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color={isOutgoing ? COLORS.primary : '#FFFFFF'} />
        ) : isPlaying ? (
          <Pause size={18} color={isOutgoing ? COLORS.primary : '#FFFFFF'} />
        ) : (
          <Play size={18} color={isOutgoing ? COLORS.primary : '#FFFFFF'} style={{ marginLeft: 2 }} />
        )}
      </TouchableOpacity>

      {/* Waveform Graphic */}
      <View style={styles.waveformWrapper}>
        <View style={styles.waveformContainer}>
          {waveformHeights.map((h, i) => {
            const barFraction = (i + 1) / waveformHeights.length;
            const isPlayed = progress >= barFraction;
            return (
              <View
                key={i}
                style={[
                  styles.waveformBar,
                  { height: h },
                  isOutgoing
                    ? isPlayed
                      ? styles.barOutgoingPlayed
                      : styles.barOutgoingUnplayed
                    : isPlayed
                    ? styles.barIncomingPlayed
                    : styles.barIncomingUnplayed,
                ]}
              />
            );
          })}
        </View>

        <View style={styles.metaRow}>
          <Text
            style={[
              styles.durationText,
              isOutgoing ? styles.durationOutgoing : styles.durationIncoming,
            ]}
          >
            {isPlaying || positionMs > 0 ? formatTime(positionMs) : totalMs > 0 ? formatTime(totalMs) : '0:00'}
          </Text>

          {/* Speed Toggle Pill */}
          <TouchableOpacity
            style={[
              styles.speedBadge,
              isOutgoing ? styles.speedBadgeOutgoing : styles.speedBadgeIncoming,
              playbackRate !== 1 && (isOutgoing ? styles.speedBadgeOutgoingActive : styles.speedBadgeIncomingActive),
            ]}
            onPress={togglePlaybackRate}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Text
              style={[
                styles.speedText,
                isOutgoing ? styles.speedTextOutgoing : styles.speedTextIncoming,
              ]}
            >
              {playbackRate}x
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    minWidth: 200,
  },
  playButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  playButtonOutgoing: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  playButtonIncoming: {
    backgroundColor: COLORS.primary, // Cockatiel Cheek Coral
  },
  waveformWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    gap: 3,
  },
  waveformBar: {
    width: 3,
    borderRadius: 2,
  },
  barOutgoingPlayed: {
    backgroundColor: '#FFFFFF',
  },
  barOutgoingUnplayed: {
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  barIncomingPlayed: {
    backgroundColor: COLORS.primary,
  },
  barIncomingUnplayed: {
    // COLORS.border was nearly invisible on the light-gray incoming bubble
    backgroundColor: COLORS.offline,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  durationText: {
    fontSize: 11,
    fontWeight: '700',
  },
  durationOutgoing: {
    color: '#FEF3C7', // Canary Gold Light
  },
  durationIncoming: {
    color: COLORS.textSecondary,
  },
  speedBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  speedBadgeOutgoing: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  speedBadgeIncoming: {
    backgroundColor: '#F3F4F6',
    borderColor: COLORS.border,
  },
  speedBadgeOutgoingActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  speedBadgeIncomingActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  speedText: {
    fontSize: 10,
    fontWeight: '800',
  },
  speedTextOutgoing: {
    color: '#FFFFFF',
  },
  speedTextIncoming: {
    color: COLORS.text,
  },
});
