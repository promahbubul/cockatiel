import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { COLORS } from '../constants/theme';

export const LIVE_BAR_COUNT = 32;

/** Converts recorder metering (dBFS, -160..0) to 0..1, treating -60 dB and below as silence. */
export function meteringToLevel(db: number): number {
  return Math.max(0, Math.min(1, (db + 60) / 60));
}

/** Reduces many level samples to `count` buckets (peak of each bucket) for storage/display. */
export function downsampleLevels(levels: number[], count: number): number[] {
  if (levels.length === 0) return [];
  if (levels.length <= count) return levels.map((v) => Math.round(v * 100) / 100);
  const out: number[] = [];
  const size = levels.length / count;
  for (let i = 0; i < count; i++) {
    const bucket = levels.slice(Math.floor(i * size), Math.max(Math.floor((i + 1) * size), Math.floor(i * size) + 1));
    out.push(Math.round(Math.max(...bucket) * 100) / 100);
  }
  return out;
}

/** Red recording dot that fades in and out. */
export function PulsingDot() {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.25, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[styles.dot, { opacity }]} />;
}

/**
 * Scrolling bars for the voice being recorded.
 * `levels` are real microphone levels (phones). When they're unavailable (web), a gentle
 * animation is shown instead so the user still sees that recording is live.
 */
export function LiveWaveform({ levels }: { levels: number[] }) {
  const [fallback, setFallback] = useState<number[]>([]);
  const hasRealLevels = levels.length > 0;

  useEffect(() => {
    if (hasRealLevels) return;
    let t = 0;
    const id = setInterval(() => {
      t += 1;
      const v = 0.3 + 0.25 * Math.sin(t / 2) + 0.2 * Math.sin(t / 1.3 + 1) * Math.random();
      setFallback((prev) => [...prev.slice(-(LIVE_BAR_COUNT - 1)), Math.max(0.1, Math.min(1, v))]);
    }, 120);
    return () => clearInterval(id);
  }, [hasRealLevels]);

  const shown = (hasRealLevels ? levels : fallback).slice(-LIVE_BAR_COUNT);
  const padded = [...Array(Math.max(0, LIVE_BAR_COUNT - shown.length)).fill(0), ...shown];

  return (
    <View style={styles.wave}>
      {padded.map((v, i) => (
        <View key={i} style={[styles.bar, { height: 3 + v * 21 }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.missedCall,
  },
  wave: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: 26,
    gap: 2,
    overflow: 'hidden',
  },
  bar: {
    width: 3,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
  },
});
