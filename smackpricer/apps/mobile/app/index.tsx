import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { apiRequest, fetchMyProfile, updateMyProfile } from '../lib/api';
import { useProgressiveSearch } from '../hooks/useProgressiveSearch';
import { useSmackPass } from '../hooks/useSmackPass';
import type { SmackTier } from '../constants/smackTemplates';
import { SmackSlider } from '../components/SmackSlider';
import { SmackBanner } from '../components/SmackBanner';
import { ClapBackDrawer } from '../components/ClapBackDrawer';
import { PriceCard } from '../components/PriceCard';
import { AmazonBridgeButton } from '../components/AmazonBridgeButton';

/** Main Search & "3 + 1 + 1" Price Comparison screen. */
export default function HomeScreen() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [tier, setTier] = useState<SmackTier>('Spicy');
  const [inputQuery, setInputQuery] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const { hasSmackPass, maxClapBackTurns } = useSmackPass(userId);
  const {
    query,
    beat,
    offers,
    localWildcard,
    sponsoredDeal,
    smackText,
    isLiveSmack,
    clapBackOpen,
    isLoadingPrices,
    error,
    search,
    closeClapBack,
  } = useProgressiveSearch(tier);

  useEffect(() => {
    fetchMyProfile()
      .then((profile) => {
        setUserId(profile.id);
        if (profile.smack_level) setTier(profile.smack_level);
      })
      .catch(() => {});

    Location.getForegroundPermissionsAsync().then(({ status }) => {
      if (status === 'granted') {
        Location.getLastKnownPositionAsync().then((pos) => {
          if (pos) {
            setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          }
        });
      }
    });
  }, []);

  const handleTierChange = (nextTier: SmackTier) => {
    setTier(nextTier);
    updateMyProfile({ smack_level: nextTier }).catch(() => {});
  };

  const handleInteract = async (
    action: 'like' | 'report' | 'block',
    dealId: string,
    targetUserId?: string,
  ) => {
    await apiRequest('/api/deals/interact', {
      body: {
        action,
        deal_id: dealId,
        target_user_id: targetUserId,
      },
    }).catch(() => {});

    if (action === 'report') {
      Alert.alert('Reported', 'Thanks. We review flagged deals within 24 hours.');
    } else if (action === 'block') {
      Alert.alert('Blocked', 'You will no longer see deals from this user.');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.topNav}>
        <Text style={styles.brand}>SmackPricer</Text>
        <View style={styles.navActions}>
          <Pressable onPress={() => router.push('/upload')} style={styles.navPill}>
            <Text style={styles.navText}>+ Snap Deal</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/smack-pass')} style={styles.passPill}>
            <Text style={styles.passText}>{hasSmackPass ? 'PASS' : 'Smack Pass'}</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/settings')} style={styles.navPill}>
            <Text style={styles.navText}>Settings</Text>
          </Pressable>
        </View>
      </View>

      <SmackSlider value={tier} onChange={handleTierChange} />

      <View style={styles.searchBar}>
        <TextInput
          value={inputQuery}
          onChangeText={setInputQuery}
          onSubmitEditing={() => search(inputQuery, coords)}
          placeholder="Search product or SKU..."
          placeholderTextColor="#71717A"
          style={styles.searchInput}
          returnKeyType="search"
        />
        <Pressable onPress={() => search(inputQuery, coords)} style={styles.searchBtn}>
          <Text style={styles.searchBtnText}>Smack It</Text>
        </Pressable>
      </View>

      <SmackBanner smackText={smackText} isLive={isLiveSmack} />

      <ClapBackDrawer
        visible={clapBackOpen}
        query={query}
        topPrice={offers[0] ? `$${offers[0].total_price.toFixed(2)}` : null}
        openingSmack={smackText ?? ''}
        tier={tier}
        userId={userId}
        maxTurns={maxClapBackTurns}
        onAutoClose={closeClapBack}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {/* Beat 1 Skeletons */}
      {beat === 1 && isLoadingPrices && (
        <View>
          {[1, 2, 3].map((slot) => (
            <View key={slot} style={styles.skeletonCard} />
          ))}
        </View>
      )}

      {/* Slots 1-3: Sacred Organic Top 3 */}
      {offers.map((offer, idx) => (
        <PriceCard
          key={`${offer.merchant}-${idx}`}
          slot="organic"
          title={offer.title}
          merchant={offer.merchant}
          price={offer.total_price}
          url={offer.affiliate_url}
        />
      ))}

      {/* Phase 1A Compliant Amazon Search Bridge */}
      {beat >= 2 && query ? <AmazonBridgeButton query={query} /> : null}

      {/* Slot 4: Local Wildcard */}
      {localWildcard ? (
        <PriceCard
          slot="local_wildcard"
          title={localWildcard.product_name}
          merchant={localWildcard.store_name}
          price={Number(localWildcard.sale_price)}
          photoUrl={localWildcard.photo_url}
          distanceMeters={localWildcard.distance_meters}
          likesCount={localWildcard.likes_count}
          onLike={() => handleInteract('like', localWildcard.id)}
          onReport={() => handleInteract('report', localWildcard.id)}
          onBlock={() => handleInteract('block', localWildcard.id, localWildcard.user_id)}
        />
      ) : null}

      {/* Slot 5: Phase 3 Sponsored Placement */}
      {sponsoredDeal ? (
        <PriceCard
          slot="sponsored"
          title={sponsoredDeal.product_title}
          merchant={sponsoredDeal.advertiser_name}
          price={Number(sponsoredDeal.price)}
          url={sponsoredDeal.destination_url}
        />
      ) : null}

      <Text style={styles.disclosure}>
        As an Amazon Associate and affiliate partner, SmackPricer earns from qualifying purchases.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#09090B' },
  content: { padding: 16, paddingTop: 56, paddingBottom: 40 },
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  brand: { color: '#FAFAFA', fontSize: 22, fontWeight: '900' },
  navActions: { flexDirection: 'row', gap: 6 },
  navPill: {
    backgroundColor: '#18181B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  navText: { color: '#D4D4D8', fontSize: 12, fontWeight: '600' },
  passPill: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  passText: { color: '#18181B', fontSize: 12, fontWeight: '800' },
  searchBar: { flexDirection: 'row', gap: 8, marginVertical: 10 },
  searchInput: {
    flex: 1,
    backgroundColor: '#18181B',
    color: '#FAFAFA',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  searchBtn: {
    backgroundColor: '#EF4444',
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  skeletonCard: {
    height: 76,
    borderRadius: 14,
    backgroundColor: '#18181B',
    marginBottom: 10,
    opacity: 0.6,
  },
  error: { color: '#F87171', marginBottom: 10, fontSize: 13 },
  disclosure: {
    color: '#71717A',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 20,
    lineHeight: 16,
  },
});
