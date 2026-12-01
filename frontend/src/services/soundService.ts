/**
 * App sound effects and vibration.
 * Respects the user's "In-App Sounds" and "Vibrate" settings (see settings/notifications).
 * Sounds come from Mixkit (free license) — see assets/sounds/README.md.
 */
import { Platform, Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const SOURCES = {
  ringtone: require('../../assets/sounds/ringtone.mp3'),
  ringback: require('../../assets/sounds/ringback.mp3'),
  callConnected: require('../../assets/sounds/call-connected.mp3'),
  callEnded: require('../../assets/sounds/call-ended.mp3'),
  callBusy: require('../../assets/sounds/call-busy.mp3'),
  messageReceived: require('../../assets/sounds/message-received.mp3'),
  messageSent: require('../../assets/sounds/message-sent.mp3'),
  notification: require('../../assets/sounds/notification.mp3'),
  recordStart: require('../../assets/sounds/record-start.mp3'),
} as const;

export type SoundName = keyof typeof SOURCES;

/** Vibration patterns (ms). Ignored on web and when vibration is turned off. */
const RING_PATTERN = [0, 800, 1200];
const NOTIFY_PATTERN = [0, 60, 80, 60];

/** Releases a player without ever throwing (it may already be released). */
function release(player: AudioPlayer) {
  try {
    player.pause();
    player.remove();
  } catch {}
}

class SoundService {
  private soundsEnabled = true;
  private vibrationEnabled = true;
  private loop: AudioPlayer | null = null;
  private loopName: SoundName | null = null;
  /** The conversation currently on screen, so we don't play a notification for it. */
  private activeChatId: string | null = null;

  /** Called whenever the user's settings load or change. */
  configure(settings?: { sounds?: boolean; vibrate?: boolean }) {
    this.soundsEnabled = settings?.sounds !== false;
    this.vibrationEnabled = settings?.vibrate !== false;
    if (!this.soundsEnabled) this.stopLoop();
  }

  setActiveChat(chatId: string | null) {
    this.activeChatId = chatId;
  }

  getActiveChat() {
    return this.activeChatId;
  }

  /** Plays a short sound once. Never throws (e.g. browsers block audio before a user gesture). */
  async play(name: SoundName) {
    if (!this.soundsEnabled) return;
    try {
      const player = createAudioPlayer(SOURCES[name]);
      const sub = player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          sub.remove();
          release(player);
        }
      });
      player.play();
    } catch (err) {
      console.warn(`[Sound] Could not play ${name}:`, err);
    }
  }

  /** Starts a looping sound (ringtone / ringback). Only one loop plays at a time. */
  async startLoop(name: 'ringtone' | 'ringback') {
    await this.stopLoop();
    if (name === 'ringtone') this.vibrate('ring');
    if (!this.soundsEnabled) return;
    try {
      this.loopName = name;
      // Ring even when the iPhone is on silent, like a phone call
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
      // stopLoop() may have been called while the audio mode was changing
      if (this.loopName !== name) return;
      const player = createAudioPlayer(SOURCES[name]);
      player.loop = true;
      player.play();
      this.loop = player;
    } catch (err) {
      console.warn(`[Sound] Could not start ${name}:`, err);
    }
  }

  async stopLoop() {
    this.loopName = null;
    Vibration.cancel();
    const player = this.loop;
    this.loop = null;
    if (player) release(player);
  }

  vibrate(kind: 'ring' | 'notify') {
    if (!this.vibrationEnabled || Platform.OS === 'web') return;
    if (kind === 'ring') {
      Vibration.vibrate(RING_PATTERN, true);
    } else {
      Vibration.vibrate(NOTIFY_PATTERN);
    }
  }
}

export const soundService = new SoundService();
