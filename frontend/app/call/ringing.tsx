import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Animated, Easing } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Phone, PhoneOff, Video } from 'lucide-react-native';
import { socketService } from '../../src/services/socket';
import { api } from '../../src/services/api';
import { soundService } from '../../src/services/soundService';
import { COLORS } from '../../src/constants/theme';
import { isRealPhoto, initialsOf } from '../../src/utils/avatar';

/** A soft ring that grows and fades out, repeating; `delay` staggers multiple rings. */
function PulseRing({ delay }: { delay: number }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: 2000,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [delay, progress]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pulseRing,
        {
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }],
        },
      ]}
    />
  );
}

export default function RingingScreen() {
  const router = useRouter();
  const {
    name,
    avatar,
    type,
    isIncoming,
    toUserId,
    fromUserId,
    roomName: paramRoomName,
    chatId: paramChatId,
  } = useLocalSearchParams();

  const callerName = (name as string) || 'User';
  const callerAvatar = (avatar as string) || '';
  const isVideo = type === 'video';
  const incoming = isIncoming === 'true';
  const targetUserId = (incoming ? fromUserId : toUserId) as string;
  const roomName = (paramRoomName as string) || `room_${Date.now()}`;
  const chatId = (paramChatId as string) || '';

  const sendMissedCallMessage = async () => {
    if (chatId && !incoming) {
      const missedText = isVideo ? '📹 Missed video call' : '📞 Missed audio call';
      try {
        await api.messages.send({
          chatId,
          content: missedText,
        });
      } catch (e) {
        console.warn('Failed to log missed call message:', e);
      }
    }
  };

  const logMissedCall = () => {
    if (!targetUserId) return;
    api.calls
      .logCall({
        otherUserId: targetUserId,
        isCaller: !incoming,
        callType: isVideo ? 'video' : 'audio',
        status: 'missed',
        roomName,
      })
      .catch(() => {});
  };

  // Outgoing calls show "Calling…" until the other device confirms it is ringing (like WhatsApp)
  const [callStatus, setCallStatus] = useState<string>(incoming ? 'Incoming' : 'Calling…');

  const safeExit = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  useEffect(() => {
    // Ringtone for the person being called, ringback tone for the caller
    // Callee hears the ringtone right away; the caller's ringback starts only once the other phone rings
    if (incoming) soundService.startLoop('ringtone');

    let isRinging = false;
    const unsubRinging = socketService.onCallRinging((payload) => {
      if (incoming || payload?.roomName !== roomName || isRinging) return;
      isRinging = true;
      setCallStatus('Ringing…');
      soundService.startLoop('ringback');
    });

    // Auto-timeout if no answer after 22 seconds
    let noAnswerTimer: any;
    if (!incoming) {
      noAnswerTimer = setTimeout(() => {
        setCallStatus('No Answer');
        soundService.stopLoop().then(() => soundService.play('callEnded'));
        // Stop the other phone from ringing
        if (targetUserId) socketService.endCall({ toUserId: targetUserId, roomName });
        logMissedCall();
        sendMissedCallMessage();
        setTimeout(() => {
          safeExit();
        }, 1500);
      }, 22000);
    }

    // Listen if other party accepts
    // Events for other calls (e.g. an older room) are ignored
    const unsubAccept = socketService.onCallAccepted((payload) => {
      if (payload?.roomName !== roomName) return;
      clearTimeout(noAnswerTimer);
      soundService.stopLoop();
      setCallStatus('Connecting…');
      setTimeout(() => {
        if (isVideo) {
          router.replace({
            pathname: '/call/video',
            params: {
              name: callerName,
              avatar: callerAvatar,
              toUserId: targetUserId,
              roomName,
              isCaller: 'true',
              chatId,
            },
          });
        } else {
          router.replace({
            pathname: '/call/audio',
            params: {
              name: callerName,
              avatar: callerAvatar,
              toUserId: targetUserId,
              roomName,
              isCaller: 'true',
              chatId,
            },
          });
        }
      }, 500);
    });

    // Listen if call rejected
    const unsubReject = socketService.onCallRejected((payload) => {
      if (payload?.roomName !== roomName) return;
      clearTimeout(noAnswerTimer);
      soundService.stopLoop().then(() => soundService.play('callBusy'));
      setCallStatus(payload?.reason === 'busy' ? 'Busy' : 'Declined');
      if (!incoming) {
        logMissedCall();
        sendMissedCallMessage();
      }
      setTimeout(() => {
        safeExit();
      }, 1200);
    });

    // Listen if caller cancelled / ended before answer
    const unsubEnd = socketService.onCallEnded((payload) => {
      if (payload?.roomName !== roomName) return;
      clearTimeout(noAnswerTimer);
      soundService.stopLoop().then(() => soundService.play('callEnded'));
      setCallStatus('Call ended');
      setTimeout(() => {
        safeExit();
      }, 800);
    });

    return () => {
      clearTimeout(noAnswerTimer);
      soundService.stopLoop();
      unsubRinging?.();
      unsubAccept?.();
      unsubReject?.();
      unsubEnd?.();
    };
  }, [callerName, callerAvatar, isVideo, targetUserId, roomName, incoming, chatId]);

  const handleAccept = () => {
    soundService.stopLoop();
    if (targetUserId) {
      socketService.acceptCall({ toUserId: targetUserId, roomName });
    }

    if (isVideo) {
      router.replace({
        pathname: '/call/video',
        params: {
          name: callerName,
          avatar: callerAvatar,
          toUserId: targetUserId,
          roomName,
          isCaller: 'false',
          chatId,
        },
      });
    } else {
      router.replace({
        pathname: '/call/audio',
        params: {
          name: callerName,
          avatar: callerAvatar,
          toUserId: targetUserId,
          roomName,
          isCaller: 'false',
          chatId,
        },
      });
    }
  };

  const handleDecline = () => {
    soundService.stopLoop().then(() => soundService.play('callEnded'));
    if (incoming) {
      if (targetUserId) {
        socketService.rejectCall({ toUserId: targetUserId, roomName, reason: 'declined' });
        logMissedCall();
      }
    } else {
      if (targetUserId) {
        socketService.endCall({ toUserId: targetUserId, roomName });
        logMissedCall();
        sendMissedCallMessage();
      }
    }
    safeExit();
  };

  const callTypeLabel = isVideo ? 'Video call' : 'Audio call';

  return (
    <SafeAreaView style={styles.container}>
      {/* Caller */}
      <View style={styles.topSection}>
        <Text style={styles.statusText}>
          {callTypeLabel} · {callStatus}
        </Text>
        <Text style={styles.nameText} numberOfLines={1}>
          {callerName}
        </Text>
      </View>

      {/* Avatar with pulsing rings */}
      <View style={styles.centerSection}>
        <PulseRing delay={0} />
        <PulseRing delay={1000} />
        {isRealPhoto(callerAvatar) ? (
          <Image source={{ uri: callerAvatar }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.initialsAvatar]}>
            <Text style={styles.initialsText}>{initialsOf(callerName)}</Text>
          </View>
        )}
      </View>

      {/* Actions */}
      <View style={styles.bottomSection}>
        {incoming ? (
          <View style={styles.actionsRow}>
            <View style={styles.actionItem}>
              <TouchableOpacity style={[styles.actionBtn, styles.declineBtn]} onPress={handleDecline} activeOpacity={0.8}>
                <PhoneOff size={28} color={COLORS.white} />
              </TouchableOpacity>
              <Text style={styles.actionLabel}>Decline</Text>
            </View>

            <View style={styles.actionItem}>
              <TouchableOpacity style={[styles.actionBtn, styles.acceptBtn]} onPress={handleAccept} activeOpacity={0.8}>
                {isVideo ? <Video size={28} color={COLORS.white} /> : <Phone size={28} color={COLORS.white} />}
              </TouchableOpacity>
              <Text style={styles.actionLabel}>Accept</Text>
            </View>
          </View>
        ) : (
          <View style={styles.actionItem}>
            <TouchableOpacity style={[styles.actionBtn, styles.declineBtn]} onPress={handleDecline} activeOpacity={0.8}>
              <PhoneOff size={28} color={COLORS.white} />
            </TouchableOpacity>
            <Text style={styles.actionLabel}>Cancel</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const AVATAR_SIZE = 132;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.callBackground,
    justifyContent: 'space-between',
    paddingVertical: 36,
    paddingHorizontal: 24,
  },
  topSection: {
    alignItems: 'center',
    marginTop: 32,
  },
  statusText: {
    fontSize: 14,
    color: COLORS.textMuted,
    fontWeight: '500',
    marginBottom: 8,
  },
  nameText: {
    fontSize: 30,
    fontWeight: '700',
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  centerSection: {
    alignItems: 'center',
    justifyContent: 'center',
    height: AVATAR_SIZE * 1.8,
  },
  // Outline only: a filled translucent orange turns muddy brown on the dark background
  pulseRing: {
    position: 'absolute',
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
  },
  initialsAvatar: {
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialsText: {
    fontSize: 44,
    fontWeight: '700',
    color: COLORS.white,
  },
  bottomSection: {
    marginBottom: 24,
    alignItems: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    paddingHorizontal: 40,
  },
  actionItem: {
    alignItems: 'center',
    gap: 10,
  },
  actionBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  declineBtn: {
    backgroundColor: COLORS.missedCall,
  },
  acceptBtn: {
    backgroundColor: COLORS.online,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
});
