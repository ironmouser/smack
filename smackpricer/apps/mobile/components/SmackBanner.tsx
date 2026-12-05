import { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet } from 'react-native';

export interface SmackBannerProps {
  smackText: string | null;
  isLive: boolean;
}

/** Beat 1 Pre-Smack -> Beat 3 crossfade + reveal banner. */
export function SmackBanner({ smackText, isLive }: SmackBannerProps) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!smackText) return;
    opacity.setValue(0.35);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [smackText, isLive, opacity]);

  if (!smackText) return null;

  return (
    <Animated.View style={[styles.banner, isLive && styles.liveBanner, { opacity }]}>
      <Text style={styles.label}>{isLive ? 'TALKING SMACK' : 'WARMING UP...'}</Text>
      <Text style={styles.text}>{smackText}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#27272A',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#71717A',
  },
  liveBanner: {
    borderLeftColor: '#EF4444',
    backgroundColor: '#1F1215',
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    color: '#F87171',
    letterSpacing: 0.9,
    marginBottom: 4,
  },
  text: {
    color: '#FAFAFA',
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
  },
});
