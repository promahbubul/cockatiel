/**
 * Shared contract for the calling engine.
 * - agoraService.ts         → web (agora-rtc-sdk-ng)
 * - agoraService.native.ts  → Android / iOS (react-native-agora, needs a development build)
 * Metro picks the right file per platform automatically.
 */
export interface CallCallbacks {
  /** Called with the remote user's Agora uid when they join, and with null when they leave. */
  onRemoteUser?: (uid: number | null) => void;
  onError?: (message: string) => void;
}

export interface CallEngine {
  /** Whether this platform can switch cameras / route audio to the loudspeaker. */
  readonly canSwitchCamera: boolean;
  readonly canToggleSpeaker: boolean;

  initAudioCall(channelName: string, callbacks?: CallCallbacks): Promise<boolean>;
  initVideoCall(channelName: string, callbacks?: CallCallbacks): Promise<boolean>;
  setMuted(muted: boolean): void;
  setVideoDisabled(disabled: boolean): void;
  setSpeakerphone(on: boolean): void;
  switchCamera(): void;
  leave(): Promise<void>;
}

/** DOM / native view ids used by the web engine to attach video tracks. */
export const LOCAL_VIDEO_VIEW_ID = 'agora-local-video';
export const REMOTE_VIDEO_VIEW_ID = 'agora-remote-video';

export function sanitizeChannel(channel: string): string {
  return (channel || 'cockatiel_call').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64);
}
