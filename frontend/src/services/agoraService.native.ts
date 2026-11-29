/**
 * Android / iOS calling engine (react-native-agora).
 * This uses a native module, so it only works in a development build
 * (`npx expo run:android` / `npx expo run:ios` or EAS), not in Expo Go.
 */
import { PermissionsAndroid, Permission, Platform } from 'react-native';
import { AGORA_APP_ID } from '../config/agora';
import { api } from './api';
import { CallCallbacks, CallEngine, sanitizeChannel } from './callEngine.types';

let Agora: typeof import('react-native-agora') | null = null;
try {
  Agora = require('react-native-agora');
} catch {
  Agora = null;
}

const DEV_BUILD_REQUIRED =
  'Calls need the Cockatiel development build. Expo Go does not include the calling module.';

async function requestPermissions(isVideo: boolean): Promise<boolean> {
  if (Platform.OS !== 'android') return true; // iOS asks automatically using the Info.plist texts
  const wanted: Permission[] = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
  if (isVideo) wanted.push(PermissionsAndroid.PERMISSIONS.CAMERA);
  const result = await PermissionsAndroid.requestMultiple(wanted);
  return wanted.every((p) => result[p] === PermissionsAndroid.RESULTS.GRANTED);
}

class NativeAgoraService implements CallEngine {
  readonly canSwitchCamera = true;
  readonly canToggleSpeaker = true;

  private engine: import('react-native-agora').IRtcEngine | null = null;
  private handler: import('react-native-agora').IRtcEngineEventHandler | null = null;
  /** Bumped by leave(); a join that finishes after the call screen closed must not start the call. */
  private session = 0;

  private async join(channelName: string, isVideo: boolean, callbacks: CallCallbacks): Promise<boolean> {
    if (!Agora) {
      callbacks.onError?.(DEV_BUILD_REQUIRED);
      return false;
    }

    try {
      await this.leave();
      const mySession = this.session;

      if (!(await requestPermissions(isVideo))) {
        callbacks.onError?.(isVideo ? 'Camera and microphone permission are required.' : 'Microphone permission is required.');
        return false;
      }

      const channel = sanitizeChannel(channelName);
      const uid = Math.floor(Math.random() * 900000) + 100000;
      const tokenRes = await api.calls.getAgoraToken(channel, uid);
      if (mySession !== this.session) return false; // call screen closed while connecting

      let engine: import('react-native-agora').IRtcEngine;
      try {
        engine = Agora.createAgoraRtcEngine();
      } catch {
        callbacks.onError?.(DEV_BUILD_REQUIRED);
        return false;
      }

      engine.initialize({
        appId: tokenRes.appId || AGORA_APP_ID,
        channelProfile: Agora.ChannelProfileType.ChannelProfileCommunication,
      });

      this.handler = {
        onUserJoined: (_connection, remoteUid) => callbacks.onRemoteUser?.(remoteUid),
        onUserOffline: () => callbacks.onRemoteUser?.(null),
        onError: (err, msg) => console.warn('[AgoraService] Engine error:', err, msg),
      };
      engine.registerEventHandler(this.handler);

      engine.enableAudio();
      if (isVideo) {
        engine.enableVideo();
        engine.startPreview();
      }
      // Video calls default to the loudspeaker, voice calls to the earpiece
      engine.setDefaultAudioRouteToSpeakerphone(isVideo);

      const code = engine.joinChannel(tokenRes.token, channel, uid, {
        clientRoleType: Agora.ClientRoleType.ClientRoleBroadcaster,
        publishMicrophoneTrack: true,
        publishCameraTrack: isVideo,
        autoSubscribeAudio: true,
        autoSubscribeVideo: isVideo,
      });
      if (code < 0) {
        callbacks.onError?.(`Could not join the call (error ${code}).`);
      }

      this.engine = engine;
      return code >= 0;
    } catch (err: any) {
      console.error('[AgoraService] Join error:', err);
      callbacks.onError?.(err?.message || 'Call connection failed');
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
    this.engine?.muteLocalAudioStream(muted);
  }

  setVideoDisabled(disabled: boolean) {
    this.engine?.muteLocalVideoStream(disabled);
    this.engine?.enableLocalVideo(!disabled);
  }

  setSpeakerphone(on: boolean) {
    this.engine?.setEnableSpeakerphone(on);
  }

  switchCamera() {
    this.engine?.switchCamera();
  }

  async leave() {
    this.session++;
    const engine = this.engine;
    if (!engine) return;
    this.engine = null;
    try {
      engine.leaveChannel();
      if (this.handler) engine.unregisterEventHandler(this.handler);
      engine.release();
    } catch (err) {
      console.error('[AgoraService] Leave error:', err);
    }
    this.handler = null;
  }
}

export const agoraService: CallEngine = new NativeAgoraService();
