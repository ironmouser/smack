import { View, Text, Pressable, StyleSheet } from 'react-native';
import { SMACK_TIERS, type SmackTier } from '../constants/smackTemplates';

export interface SmackSliderProps {
  value: SmackTier;
  onChange: (tier: SmackTier) => void;
}

/** 4-tier slider (Mild, Spicy, Ruthless, Unhinged). */
export function SmackSlider({ value, onChange }: SmackSliderProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>Smack Slider</Text>
      <View style={styles.row}>
        {SMACK_TIERS.map((tier) => {
          const active = tier === value;
          return (
            <Pressable
              key={tier}
              onPress={() => onChange(tier)}
              style={[styles.pill, active && styles.activePill]}
            >
              <Text style={[styles.pillText, active && styles.activeText]}>{tier}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  label: {
    color: '#A1A1AA',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 6,
  },
  pill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    alignItems: 'center',
  },
  activePill: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  pillText: {
    color: '#A1A1AA',
    fontSize: 12,
    fontWeight: '600',
  },
  activeText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
