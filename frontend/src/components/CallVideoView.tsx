import React from 'react';
import { View, StyleProp, ViewStyle } from 'react-native';
import { LOCAL_VIDEO_VIEW_ID, REMOTE_VIDEO_VIEW_ID } from '../services/callEngine.types';

interface Props {
  /** 'local' = my camera; 'remote' = the other person's camera */
  kind: 'local' | 'remote';
  /** Remote user's Agora uid (used on native only) */
  uid?: number | null;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/** Web: a container the Agora web SDK plays video tracks into (by DOM id). */
export function CallVideoView({ kind, style, children }: Props) {
  const id = kind === 'local' ? LOCAL_VIDEO_VIEW_ID : REMOTE_VIDEO_VIEW_ID;
  return (
    <View nativeID={id} {...({ id } as any)} style={style}>
      {children}
    </View>
  );
}
