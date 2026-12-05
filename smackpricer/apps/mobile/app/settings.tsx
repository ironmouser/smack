import { useState, useEffect } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { fetchMyProfile, updateMyProfile } from '../lib/api';
import { SmackSlider } from '../components/SmackSlider';
import type { SmackTier } from '../constants/smackTemplates';

/** Smack Slider default, Info/Amazon disclosure, EULA & Blocked Users. */
export default function SettingsScreen() {
  const router = useRouter();
  const [tier, setTier] = useState<SmackTier>('Spicy');
  const [acceptedEula, setAcceptedEula] = useState(false);

  useEffect(() => {
    fetchMyProfile()
      .then((profile) => {
        if (profile.smack_level) setTier(profile.smack_level);
        setAcceptedEula(Boolean(profile.accepted_ugc_terms));
      })
      .catch(() => {});
  }, []);

  const handleTierChange = (nextTier: SmackTier) => {
    setTier(nextTier);
    updateMyProfile({ smack_level: nextTier }).catch(() => {});
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} style={styles.backBtn}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>

      <Text style={styles.title}>Settings</Text>

      <SmackSlider value={tier} onChange={handleTierChange} />

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Amazon Associates & Affiliate Disclosure</Text>
        <Text style={styles.cardBody}>
          SmackPricer participates in the Amazon Services LLC Associates Program and other affiliate
          networks. Clicking merchant links may earn us a commission at no extra cost to you.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>UGC Community Guidelines & EULA</Text>
        <Text style={styles.cardBody}>
          Status: {acceptedEula ? 'Accepted' : 'Not yet accepted'}
        </Text>
      </View>

      <Pressable onPress={() => router.push('/onboarding')} style={styles.linkBtn}>
        <Text style={styles.linkText}>Replay Interactive Onboarding</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#09090B' },
  content: { padding: 16, paddingTop: 56, paddingBottom: 40 },
  backBtn: { marginBottom: 12 },
  backText: { color: '#A1A1AA', fontSize: 14 },
  title: { color: '#FAFAFA', fontSize: 24, fontWeight: '900', marginBottom: 16 },
  card: {
    backgroundColor: '#18181B',
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  cardTitle: { color: '#FAFAFA', fontSize: 14, fontWeight: '700', marginBottom: 6 },
  cardBody: { color: '#A1A1AA', fontSize: 13, lineHeight: 19 },
  linkBtn: {
    marginTop: 20,
    backgroundColor: '#18181B',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  linkText: { color: '#FBBF24', fontWeight: '700', fontSize: 14 },
});
