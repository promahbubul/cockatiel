/**
 * Web calling engine (agora-rtc-sdk-ng).
 * Android / iOS use agoraService.native.ts instead (Metro resolves it automatically).
 */
import { AGORA_APP_ID } from '../config/agora';
import { api } from './api';
import {
  CallCallbacks,
  CallEngine,
  LOCAL_VIDEO_VIEW_ID,
  REMOTE_VIDEO_VIEW_ID,
  sanitizeChannel,
} from './callEngine.types';

let AgoraRTC: any = null;
try {
  const pkg = require('agora-rtc-sdk-ng');
  AgoraRTC = pkg.default || pkg;
  AgoraRTC?.setLogLevel?.(2);
  if (AgoraRTC) {
    // Browsers block audio until the user interacts with the page
    AgoraRTC.onAudioAutoplayFailed = () => {
      if (typeof window !== 'undefined') {
        const unlockAudio = () => AgoraRTC?.resumeAudio?.();
        window.addEventListener('click', unlockAudio, { once: true });
        window.addEventListener('touchstart', unlockAudio, { once: true });
      }
    };
  }
} catch (err) {
  console.warn('[AgoraService] Could not load agora-rtc-sdk-ng:', err);
}

function checkMediaSupport(): string | null {
  if (typeof window === 'undefined') return null;
  const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (!window.isSecureContext && !isLocal) {
    return 'Browsers block camera & microphone on plain HTTP. Use http://localhost or HTTPS.';
  }
  if (!navigator?.mediaDevices?.getUserMedia) {
    return 'Camera & microphone are not available in this browser.';
  }
  return null;
}

function playInView(track: any, viewId: string) {
  if (typeof document === 'undefined' || !track) return;
  const tryPlay = () => {
    const el = document.getElementById(viewId);
    if (el) {
      track.play(el);
      return true;
    }
    return false;
  };
  // The React view may mount slightly after the track is ready
  if (!tryPlay()) {
    setTimeout(tryPlay, 250);
    setTimeout(tryPlay, 750);
  }
}

class WebAgoraService implements CallEngine {
  readonly canSwitchCamera = false;
  readonly canToggleSpeaker = false;

  private client: any = null;
  private localAudioTrack: any = null;
  private localVideoTrack: any = null;
  /** Bumped by leave(); a join that finishes after the call screen closed must not start the call. */
  private session = 0;

  private async join(channelName: string, isVideo: boolean, callbacks: CallCallbacks): Promise<boolean> {
    if (!AgoraRTC) {
      callbacks.onError?.('Calling is not available in this browser.');
      return false;
    }

    const supportError = checkMediaSupport();
    if (supportError) {
      callbacks.onError?.(supportError);
    }

    try {
      await this.leave();
      const mySession = this.session;

      this.client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      const client = this.client;
      const channel = sanitizeChannel(channelName);
      const uid = Math.floor(Math.random() * 900000) + 100000;

      client.on('user-published', async (user: any, mediaType: string) => {
        try {
          await client.subscribe(user, mediaType);
          if (mediaType === 'audio') {
            user.audioTrack?.play();
            if (!isVideo) callbacks.onRemoteUser?.(user.uid);
          }
          if (mediaType === 'video') {
            playInView(user.videoTrack, REMOTE_VIDEO_VIEW_ID);
            callbacks.onRemoteUser?.(user.uid);
          }
        } catch (subErr) {
          console.warn('[AgoraService] Subscribe error:', subErr);
        }
      });

      client.on('user-unpublished', (user: any, mediaType: string) => {
        if (mediaType === 'audio') user.audioTrack?.stop();
        if (mediaType === 'video') user.videoTrack?.stop();
      });

      client.on('user-left', () => callbacks.onRemoteUser?.(null));

      const tokenRes = await api.calls.getAgoraToken(channel, uid);
      if (mySession !== this.session) return false; // call screen closed while connecting
      await client.join(tokenRes.appId || AGORA_APP_ID, channel, tokenRes.token, uid);
      if (mySession !== this.session) {
        await client.leave().catch(() => {});
        return false;
      }

      try {
        if (isVideo) {
          const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks(
            { AEC: true, ANS: true, AGC: true },
            { encoderConfig: '720p_1' }
          );
          if (mySession !== this.session) {
            audioTrack.close();
            videoTrack.close();
            return false;
          }
          this.localAudioTrack = audioTrack;
          this.localVideoTrack = videoTrack;
          playInView(videoTrack, LOCAL_VIDEO_VIEW_ID);
          await client.publish([audioTrack, videoTrack]);
        } else {
          const audioTrack = await AgoraRTC.createMicrophoneAudioTrack({ AEC: true, ANS: true, AGC: true });
          if (mySession !== this.session) {
            audioTrack.close();
            return false;
          }
          this.localAudioTrack = audioTrack;
          await client.publish([audioTrack]);
        }
      } catch (trackErr: any) {
        console.error('[AgoraService] Failed to access media devices:', trackErr);
        callbacks.onError?.(trackErr.message || 'Camera or microphone access denied');
      }
      return true;
    } catch (err: any) {
      console.error('[AgoraService] Join error:', err);
      callbacks.onError?.(err.message || 'Call connection failed');
      return false;
    }
  }

  initAudioCall(channelName: string, callbacks: CallCallbacks = {}) {
    return this.join(channelName, false, callbacks);
  }

  initVideoCall(channelName: string, callbacks: CallCallbacks = {}) {
    return this.join(channelName, true, callbacks);
  }

  setMuted(muted: boolean) {
    this.localAudioTrack?.setEnabled(!muted);
  }

  setVideoDisabled(disabled: boolean) {
    this.localVideoTrack?.setEnabled(!disabled);
  }

  setSpeakerphone() {
    // Browsers choose the audio output device themselves
  }

  switchCamera() {
    // Not supported on web
  }

  async leave() {
    this.session++;
    try {
      for (const track of [this.localAudioTrack, this.localVideoTrack]) {
        track?.stop();
        track?.close();
      }
      this.localAudioTrack = null;
      this.localVideoTrack = null;
      if (this.client) {
        await this.client.leave();
        this.client = null;
      }
    } catch (err) {
      console.error('[AgoraService] Leave error:', err);
    }
  }
}

export const agoraService: CallEngine = new WebAgoraService();
