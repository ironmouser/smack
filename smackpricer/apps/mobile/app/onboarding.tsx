import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SmackSlider } from '../components/SmackSlider';
import { SmackBanner } from '../components/SmackBanner';
import { ClapBackDrawer } from '../components/ClapBackDrawer';
import type { SmackTier } from '../constants/smackTemplates';

const SAMPLE_SMACKS: Record<SmackTier, string> = {
  Mild: 'Paying full retail for a toaster? Bold move, friend.',
  Spicy: 'You really scanned a $90 blender like Amazon does not exist?',
  Ruthless: 'This markup is a crime and you are the willing accomplice.',
  Unhinged: 'PUT THE CART DOWN. Your wallet just filed a restraining order.',
};

/** 4-step interactive Smack Slider & Clap Back walkthrough. */
export default function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [tier, setTier] = useState<SmackTier>('Spicy');
  const [drawerOpen, setDrawerOpen] = useState(true);

  return (
    <View style={styles.screen}>
      <Text style={styles.stepBadge}>STEP {step} OF 4</Text>

      {step === 1 && (
        <View>
          <Text style={styles.title}>Prices First. Attitude Always.</Text>
          <Text style={styles.body}>
            SmackPricer finds the lowest exact-match prices online and nearby—then roasts your
            shopping choices.
          </Text>
        </View>
      )}

      {step === 2 && (
        <View>
          <Text style={styles.title}>Dial Your Smack Slider</Text>
          <SmackSlider value={tier} onChange={setTier} />
          <SmackBanner smackText={SAMPLE_SMACKS[tier]} isLive />
        </View>
      )}

      {step === 3 && (
        <View>
          <Text style={styles.title}>Fire Your 1-Turn Clap Back</Text>
          <SmackBanner smackText={SAMPLE_SMACKS[tier]} isLive />
          <ClapBackDrawer
            visible={drawerOpen}
            query="Demo Blender"
            openingSmack={SAMPLE_SMACKS[tier]}
            tier={tier}
            onAutoClose={() => setDrawerOpen(false)}
            onDemoSubmit={async () => 'Cute excuse. Still overpriced.'}
          />
        </View>
      )}

      {step === 4 && (
        <View>
          <Text style={styles.title}>Spot Local Aisle Steals</Text>
          <Text style={styles.body}>
            Snap clearance shelf tags in-store to help local shoppers—and earn likes from your
            neighborhood deal hunters.
          </Text>
        </View>
      )}

      <Pressable
        onPress={() => {
          if (step < 4) setStep(step + 1);
          else router.replace('/');
        }}
        style={styles.nextBtn}
      >
        <Text style={styles.nextText}>{step < 4 ? 'Next' : 'Start Hunting'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#09090B', padding: 24, justifyContent: 'center' },
  stepBadge: { color: '#F59E0B', fontSize: 12, fontWeight: '800', marginBottom: 10 },
  title: { color: '#FAFAFA', fontSize: 26, fontWeight: '900', marginBottom: 12 },
  body: { color: '#D4D4D8', fontSize: 16, lineHeight: 23, marginBottom: 24 },
  nextBtn: {
    backgroundColor: '#EF4444',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  nextText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
