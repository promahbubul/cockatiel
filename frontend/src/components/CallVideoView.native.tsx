import React from 'react';
import { View, StyleProp, ViewStyle, StyleSheet } from 'react-native';

let RtcSurfaceView: any = null;
try {
  RtcSurfaceView = require('react-native-agora').RtcSurfaceView;
} catch {
  RtcSurfaceView = null; // Expo Go: the native module is missing
}

interface Props {
  kind: 'local' | 'remote';
  uid?: number | null;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/** Native: renders the local preview (uid 0) or the remote user's video once they have joined. */
export function CallVideoView({ kind, uid, style, children }: Props) {
  const canvasUid = kind === 'local' ? 0 : uid;
  const showVideo = RtcSurfaceView && canvasUid !== null && canvasUid !== undefined;

  return (
    <View style={style}>
      {showVideo && (
        <RtcSurfaceView
          style={StyleSheet.absoluteFill}
          canvas={{ uid: canvasUid }}
          zOrderMediaOverlay={kind === 'local'}
        />
      )}
      {children}
    </View>
  );
}
