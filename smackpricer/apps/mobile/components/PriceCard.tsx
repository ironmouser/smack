import { View, Text, Pressable, Image, StyleSheet } from 'react-native';
import * as Linking from 'expo-linking';

export type PriceCardSlot = 'organic' | 'local_wildcard' | 'sponsored';

export interface PriceCardProps {
  title: string;
  price: number;
  merchant: string;
  slot: PriceCardSlot;
  url?: string;
  photoUrl?: string;
  distanceMeters?: number;
  likesCount?: number;
  priceDeltaText?: string;
  onLike?: () => void;
  onReport?: () => void;
  onBlock?: () => void;
}

/** Organic Top 3, Slot 4 Local Wildcard & Slot 5 Sponsored cards. */
export function PriceCard({
  title,
  price,
  merchant,
  slot,
  url,
  photoUrl,
  distanceMeters,
  likesCount,
  priceDeltaText,
  onLike,
  onReport,
  onBlock,
}: PriceCardProps) {
  const handlePress = () => {
    if (url) {
      Linking.openURL(url).catch(() => {});
    }
  };

  const distanceMiles =
    distanceMeters != null ? `${(distanceMeters / 1609.34).toFixed(1)} mi` : null;

  return (
    <Pressable
      onPress={handlePress}
      style={[
        styles.card,
        slot === 'local_wildcard' && styles.wildcardCard,
        slot === 'sponsored' && styles.sponsoredCard,
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={styles.badge}>
          {slot === 'organic'
            ? 'EXACT MATCH'
            : slot === 'local_wildcard'
              ? 'LOCAL WILDCARD'
              : 'SPONSORED'}
        </Text>
        {distanceMiles && <Text style={styles.meta}>{distanceMiles}</Text>}
      </View>

      <View style={styles.bodyRow}>
        {photoUrl ? <Image source={{ uri: photoUrl }} style={styles.thumb} /> : null}
        <View style={styles.infoCol}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.merchant}>{merchant}</Text>
          {priceDeltaText ? <Text style={styles.delta}>{priceDeltaText}</Text> : null}
        </View>
        <Text style={styles.price}>${price.toFixed(2)}</Text>
      </View>

      {slot === 'local_wildcard' && (
        <View style={styles.ugcActions}>
          <Pressable onPress={onLike} style={styles.actionBtn}>
            <Text style={styles.actionText}>Like ({likesCount ?? 0})</Text>
          </Pressable>
          <Pressable onPress={onReport} style={styles.actionBtn}>
            <Text style={styles.reportText}>Report Photo</Text>
          </Pressable>
          <Pressable onPress={onBlock} style={styles.actionBtn}>
            <Text style={styles.reportText}>Block User</Text>
          </Pressable>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#18181B',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  wildcardCard: {
    borderColor: '#F59E0B',
    marginTop: 8,
  },
  sponsoredCard: {
    borderColor: '#3F3F46',
    opacity: 0.92,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  badge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#A1A1AA',
    letterSpacing: 0.8,
  },
  meta: {
    fontSize: 11,
    color: '#A1A1AA',
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: '#27272A',
  },
  infoCol: {
    flex: 1,
  },
  title: {
    color: '#FAFAFA',
    fontSize: 15,
    fontWeight: '600',
  },
  merchant: {
    color: '#A1A1AA',
    fontSize: 13,
    marginTop: 2,
  },
  delta: {
    color: '#22C55E',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  price: {
    color: '#22C55E',
    fontSize: 18,
    fontWeight: '800',
  },
  ugcActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#27272A',
  },
  actionBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  actionText: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '600',
  },
  reportText: {
    color: '#A1A1AA',
    fontSize: 12,
  },
});
