import { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { fetchMyProfile } from '../lib/api';
import { useSmackPass } from '../hooks/useSmackPass';

/** Phase 2 paywall ($1.99/mo & $12.99 one-time Lifetime). */
export default function SmackPassScreen() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    fetchMyProfile()
      .then((profile) => setUserId(profile.id))
      .catch(() => {});
  }, []);

  const { hasSmackPass, packages, purchasePackage, restorePurchases } = useSmackPass(userId);

  const monthlyPkg = packages.find((p) => p.packageType === 'MONTHLY');
  const lifetimePkg = packages.find((p) => p.packageType === 'LIFETIME');

  const handleBuy = async (pkg: typeof monthlyPkg, fallbackLabel: string) => {
    if (!pkg) {
      Alert.alert('RevenueCat Not Configured', `Selected ${fallbackLabel} plan.`);
      return;
    }
    const ok = await purchasePackage(pkg);
    if (ok) {
      Alert.alert('Welcome to Smack Pass!', '3-turn Clap Backs & Specialty Personas unlocked.');
      router.back();
    }
  };

  return (
    <View style={styles.screen}>
      <Pressable onPress={() => router.back()} style={styles.backBtn}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>

      <Text style={styles.badge}>SMACK PASS</Text>
      <Text style={styles.title}>Upgrade Your Trash Talk</Text>

      <View style={styles.perksBox}>
        <Text style={styles.perk}>• 3-Turn Clap Back Rounds (up from 1)</Text>
        <Text style={styles.perk}>• Specialty Personas: Chef, Disappointed Parent, Wall St Bro</Text>
        <Text style={styles.perk}>• Profile & Leaderboard Flair on local GPS deals</Text>
      </View>

      {hasSmackPass ? (
        <View style={styles.activeBox}>
          <Text style={styles.activeText}>Smack Pass Active</Text>
        </View>
      ) : (
        <>
          <Pressable
            onPress={() => handleBuy(lifetimePkg, '$12.99 Lifetime')}
            style={styles.lifetimeBtn}
          >
            <Text style={styles.lifetimeTitle}>$12.99 — One-Time Lifetime Unlock</Text>
            <Text style={styles.lifetimeSub}>Pay once. Roast forever.</Text>
          </Pressable>

          <Pressable
            onPress={() => handleBuy(monthlyPkg, '$1.99/mo')}
            style={styles.monthlyBtn}
          >
            <Text style={styles.monthlyTitle}>$1.99 / month</Text>
          </Pressable>
        </>
      )}

      <Pressable onPress={restorePurchases} style={styles.restoreBtn}>
        <Text style={styles.restoreText}>Restore Purchases</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#09090B', padding: 24, paddingTop: 60 },
  backBtn: { marginBottom: 16 },
  backText: { color: '#A1A1AA', fontSize: 14 },
  badge: { color: '#F59E0B', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  title: { color: '#FAFAFA', fontSize: 28, fontWeight: '900', marginTop: 6, marginBottom: 20 },
  perksBox: {
    backgroundColor: '#18181B',
    borderRadius: 16,
    padding: 16,
    gap: 10,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  perk: { color: '#E4E4E7', fontSize: 15, lineHeight: 22 },
  lifetimeBtn: {
    backgroundColor: '#F59E0B',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  lifetimeTitle: { color: '#18181B', fontSize: 16, fontWeight: '900' },
  lifetimeSub: { color: '#451A03', fontSize: 12, fontWeight: '600', marginTop: 2 },
  monthlyBtn: {
    backgroundColor: '#18181B',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3F3F46',
  },
  monthlyTitle: { color: '#FAFAFA', fontSize: 16, fontWeight: '700' },
  activeBox: {
    backgroundColor: '#14532D',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  activeText: { color: '#4ADE80', fontWeight: '800', fontSize: 16 },
  restoreBtn: { marginTop: 20, alignItems: 'center' },
  restoreText: { color: '#71717A', fontSize: 13 },
});
