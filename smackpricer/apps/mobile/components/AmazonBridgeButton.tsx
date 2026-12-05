import { Pressable, Text, StyleSheet } from 'react-native';
import * as Linking from 'expo-linking';

export interface AmazonBridgeButtonProps {
  query: string;
}

/** Phase 1A compliant external Amazon search link button (never WebView, never link-shortened). */
export function AmazonBridgeButton({ query }: AmazonBridgeButtonProps) {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const handlePress = () => {
    const tag = process.env.EXPO_PUBLIC_AMAZON_TAG ?? '';
    const encodedQuery = encodeURIComponent(trimmed);
    const url = tag
      ? `https://www.amazon.com/s?k=${encodedQuery}&tag=${encodeURIComponent(tag)}`
      : `https://www.amazon.com/s?k=${encodedQuery}`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <Pressable onPress={handlePress} style={styles.btn} accessibilityRole="link">
      <Text style={styles.btnText}>Check Price on Amazon →</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    backgroundColor: '#27272A',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginVertical: 8,
  },
  btnText: {
    color: '#FBBF24',
    fontSize: 14,
    fontWeight: '700',
  },
});
