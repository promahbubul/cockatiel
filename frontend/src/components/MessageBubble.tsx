import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Linking } from 'react-native';
import { Check, CheckCheck, Clock, AlertCircle, PhoneCall, PhoneMissed, Video, VideoOff } from 'lucide-react-native';
import { Message } from '../types';
import { COLORS } from '../constants/theme';
import { Avatar } from './Avatar';
import { VoiceNotePlayer } from './VoiceNotePlayer';

interface MessageBubbleProps {
  message: Message;
  showAvatar?: boolean;
  onImagePress?: (uri: string) => void;
  onLongPress?: (message: Message) => void;
}

/** WhatsApp-style status for my messages, drawn on the orange bubble. */
function StatusTicks({ status }: { status: NonNullable<Message['status']> }) {
  const dim = 'rgba(255, 255, 255, 0.75)';
  switch (status) {
    case 'sending':
      return <Clock size={12} color={dim} style={styles.checkIcon} />;
    case 'failed':
      return <AlertCircle size={13} color={COLORS.white} style={styles.checkIcon} />;
    case 'sent':
      return <Check size={14} color={dim} style={styles.checkIcon} />;
    case 'delivered':
      return <CheckCheck size={14} color={dim} style={styles.checkIcon} />;
    case 'read':
      // Slightly heavier stroke so the blue stands out on the orange bubble
      return <CheckCheck size={15} strokeWidth={2.75} color={COLORS.readReceipt} style={styles.checkIcon} />;
  }
}

/**
 * Call events are stored as plain messages: "📞 Audio call • 00:06", "📹 Missed video call".
 * Note the `u` flag: the emoji are two UTF-16 units, and without it only half was removed,
 * which rendered as a broken "�" character.
 */
function parseCallLog(text?: string) {
  const match = text?.match(/^(📞|📹)\s*(.*)$/u);
  if (!match) return null;
  const video = match[1] === '📹';
  const missed = /missed/i.test(match[2]);
  const duration = match[2].match(/(\d+):(\d{2})/);
  const kind = video ? 'video' : 'audio';
  const label = video ? 'Video call' : 'Audio call';

  return {
    video,
    missed,
    // The caller didn't "miss" anything: for them it's a call nobody answered
    title: (isOutgoing: boolean) => (missed && !isOutgoing ? `Missed ${kind} call` : label),
    subtitle: (isOutgoing: boolean) => {
      if (missed) return isOutgoing ? 'No answer' : '';
      if (!duration) return '';
      const mins = parseInt(duration[1], 10);
      const secs = parseInt(duration[2], 10);
      if (mins === 0) return `${secs} sec`;
      return secs === 0 ? `${mins} min` : `${mins} min ${secs} sec`;
    },
  };
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  showAvatar = true,
  onImagePress,
  onLongPress,
}) => {
  const isOutgoing = message.isOutgoing;
  const callLog = parseCallLog(message.text);

  return (
    <View
      style={[
        styles.row,
        isOutgoing ? styles.outgoingRow : styles.incomingRow,
      ]}
    >
      {!isOutgoing && (
        <View style={styles.avatarContainer}>
          {showAvatar ? (
            <Avatar uri={message.senderAvatar} size={32} />
          ) : (
            <View style={{ width: 32 }} />
          )}
        </View>
      )}

      <View style={styles.bubbleContainer}>
        <TouchableOpacity
          activeOpacity={0.92}
          delayLongPress={280}
          onLongPress={() => onLongPress?.(message)}
          style={[
            styles.bubble,
            isOutgoing ? styles.outgoingBubble : styles.incomingBubble,
            message.imageUrl ? styles.mediaBubble : null,
          ]}
        >
          {/* Quoted Reply Block */}
          {Boolean(message.replyTo) && (
            <View
              style={[
                styles.quotedContainer,
                isOutgoing ? styles.quotedOutgoing : styles.quotedIncoming,
              ]}
            >
              <View
                style={[
                  styles.quotedAccentBar,
                  isOutgoing ? { backgroundColor: '#FBBF24' } : { backgroundColor: COLORS.primary },
                ]}
              />
              <View style={styles.quotedContent}>
                <Text
                  style={[
                    styles.quotedSender,
                    isOutgoing ? { color: '#FEF3C7' } : { color: COLORS.primary },
                  ]}
                  numberOfLines={1}
                >
                  {message.replyTo?.senderName}
                </Text>
                <Text
                  style={[
                    styles.quotedText,
                    isOutgoing ? { color: '#FFF2EB' } : { color: COLORS.textSecondary },
                  ]}
                  numberOfLines={2}
                >
                  {message.replyTo?.text || (message.replyTo?.mediaType ? `[${message.replyTo.mediaType}]` : 'Original message')}
                </Text>
              </View>
            </View>
          )}

          {Boolean(message.imageUrl) && (
            <TouchableOpacity
              style={styles.imageWrapper}
              onPress={() => onImagePress?.(message.imageUrl!)}
              activeOpacity={0.85}
            >
              <Image source={{ uri: message.imageUrl }} style={styles.mediaImage} />
            </TouchableOpacity>
          )}

          {Boolean(message.audioUrl) && (
            <VoiceNotePlayer
              audioUrl={message.audioUrl!}
              isOutgoing={isOutgoing}
              waveform={message.waveform}
              durationMs={message.audioDuration ? message.audioDuration * 1000 : undefined}
            />
          )}

          {Boolean(message.caption) && (
            <Text
              style={[
                styles.messageText,
                isOutgoing ? styles.outgoingText : styles.incomingText,
                styles.captionText,
              ]}
            >
              {message.caption}
            </Text>
          )}

          {Boolean(message.text) && (
            callLog ? (
              <View style={styles.callLogCard}>
                <View
                  style={[
                    styles.callIconBox,
                    isOutgoing
                      ? styles.callIconBoxOutgoing
                      : callLog.missed
                      ? styles.callIconBoxMissed
                      : styles.callIconBoxIncoming,
                  ]}
                >
                  {callLog.missed ? (
                    callLog.video ? (
                      <VideoOff size={18} color={isOutgoing ? COLORS.white : COLORS.missedCall} />
                    ) : (
                      <PhoneMissed size={18} color={isOutgoing ? COLORS.white : COLORS.missedCall} />
                    )
                  ) : callLog.video ? (
                    <Video size={18} color={isOutgoing ? COLORS.white : COLORS.online} />
                  ) : (
                    <PhoneCall size={18} color={isOutgoing ? COLORS.white : COLORS.online} />
                  )}
                </View>
                <View style={styles.callLogDetails}>
                  <Text
                    style={[
                      styles.callLogTitle,
                      isOutgoing ? styles.outgoingText : styles.incomingText,
                      !isOutgoing && callLog.missed && { color: COLORS.missedCall },
                    ]}
                  >
                    {callLog.title(isOutgoing)}
                  </Text>
                  {callLog.subtitle(isOutgoing) ? (
                    <Text style={[styles.callLogSubtitle, isOutgoing ? styles.callLogSubtitleOutgoing : styles.callLogSubtitleIncoming]}>
                      {callLog.subtitle(isOutgoing)}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : Boolean(message.mediaUrl && message.text?.startsWith('📄')) ? (
              <TouchableOpacity
                onPress={() => Linking.openURL(message.mediaUrl!)}
                style={styles.documentCard}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.messageText,
                    isOutgoing ? styles.outgoingText : styles.incomingText,
                    styles.documentText,
                  ]}
                >
                  {message.text}
                </Text>
                <Text
                  style={[
                    styles.tapToOpenText,
                    isOutgoing ? { color: '#FED7AA' } : { color: COLORS.primary },
                  ]}
                >
                  Tap to view document ↗
                </Text>
              </TouchableOpacity>
            ) : (
              <Text
                style={[
                  styles.messageText,
                  isOutgoing ? styles.outgoingText : styles.incomingText,
                ]}
              >
                {message.text}
              </Text>
            )
          )}

          {/* Timestamp and status row */}
          <View style={[styles.metaRow, isOutgoing ? styles.metaRowOutgoing : styles.metaRowIncoming]}>
            <Text
              style={[
                styles.timestamp,
                isOutgoing ? styles.timestampOutgoing : styles.timestampIncoming,
              ]}
            >
              {message.timestamp}
            </Text>
            {isOutgoing && <StatusTicks status={message.status ?? (message.isRead ? 'read' : 'sent')} />}
          </View>

          {/* Reactions badge */}
          {Boolean(message.reactions && message.reactions.length > 0) && (
            <View
              style={[
                styles.reactionBadge,
                isOutgoing ? styles.reactionBadgeOutgoing : styles.reactionBadgeIncoming,
              ]}
            >
              {message.reactions!.map((r, idx) => (
                <Text key={idx} style={styles.reactionEmoji}>
                  {r.emoji}
                </Text>
              ))}
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginVertical: 5,
    paddingHorizontal: 16,
    alignItems: 'flex-end',
  },
  incomingRow: {
    justifyContent: 'flex-start',
  },
  outgoingRow: {
    justifyContent: 'flex-end',
  },
  avatarContainer: {
    marginRight: 8,
    marginBottom: 4,
  },
  bubbleContainer: {
    maxWidth: '78%',
    position: 'relative',
  },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  // Feather-arch incoming bubble: soft warm cream with delicate outline
  incomingBubble: {
    backgroundColor: COLORS.incomingBubble,
    borderWidth: 1,
    borderColor: COLORS.incomingBubbleBorder,
    borderTopLeftRadius: 4,
  },
  outgoingBubble: {
    backgroundColor: COLORS.outgoingBubble,
    borderTopRightRadius: 4,
  },
  mediaBubble: {
    paddingHorizontal: 6,
    paddingTop: 6,
    paddingBottom: 8,
  },
  imageWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 6,
  },
  mediaImage: {
    width: 240,
    height: 160,
    resizeMode: 'cover',
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  captionText: {
    paddingHorizontal: 4,
  },
  incomingText: {
    color: COLORS.text,
  },
  outgoingText: {
    color: '#FFFFFF',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  metaRowIncoming: {
    justifyContent: 'flex-start',
  },
  metaRowOutgoing: {
    justifyContent: 'flex-end',
  },
  timestamp: {
    fontSize: 11,
  },
  timestampIncoming: {
    color: COLORS.textSecondary,
  },
  timestampOutgoing: {
    color: '#FFE2D5',
  },
  checkIcon: {
    marginLeft: 4,
  },
  reactionBadge: {
    position: 'absolute',
    bottom: -10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E8E5DD',
  },
  reactionBadgeIncoming: {
    right: -8,
  },
  reactionBadgeOutgoing: {
    left: -8,
  },
  reactionEmoji: {
    fontSize: 12,
  },
  documentCard: {
    paddingVertical: 2,
  },
  documentText: {
    fontWeight: '700',
  },
  tapToOpenText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  quotedContainer: {
    flexDirection: 'row',
    borderRadius: 8,
    marginBottom: 6,
    overflow: 'hidden',
    paddingVertical: 4,
    paddingRight: 8,
  },
  quotedOutgoing: {
    backgroundColor: 'rgba(0, 0, 0, 0.12)',
  },
  quotedIncoming: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  quotedAccentBar: {
    width: 3.5,
    borderRadius: 2,
    marginRight: 8,
  },
  quotedContent: {
    flex: 1,
    justifyContent: 'center',
  },
  quotedSender: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 1,
  },
  quotedText: {
    fontSize: 12,
    lineHeight: 16,
  },
  callLogCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
    gap: 10,
    minWidth: 160,
  },
  callIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  callIconBoxMissed: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
  },
  callIconBoxOutgoing: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  callIconBoxIncoming: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
  callLogDetails: {
    flex: 1,
  },
  callLogTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  callLogSubtitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  callLogSubtitleOutgoing: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  callLogSubtitleIncoming: {
    color: COLORS.textSecondary,
  },
});
