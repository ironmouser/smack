import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';

export interface UgcEulaModalProps {
  visible: boolean;
  onAccept: () => void;
  onDecline?: () => void;
}

/** Apple Guideline 1.2 Terms acceptance gate. */
export function UgcEulaModal({ visible, onAccept, onDecline }: UgcEulaModalProps) {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Community Guidelines & EULA</Text>
          <Text style={styles.body}>
            SmackPricer has zero tolerance for abusive, NSFW, or PII-containing photos. By posting
            or viewing local store deals, you agree to our Terms of Use and moderation rules.
          </Text>
          <Pressable onPress={onAccept} style={styles.acceptBtn}>
            <Text style={styles.acceptText}>I Agree & Accept Terms</Text>
          </Pressable>
          {onDecline && (
            <Pressable onPress={onDecline} style={styles.declineBtn}>
              <Text style={styles.declineText}>Cancel</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  card: {
    backgroundColor: '#18181B',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  title: {
    color: '#FAFAFA',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  body: {
    color: '#D4D4D8',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 18,
  },
  acceptBtn: {
    backgroundColor: '#22C55E',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  acceptText: {
    color: '#052E16',
    fontWeight: '800',
    fontSize: 15,
  },
  declineBtn: {
    marginTop: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  declineText: {
    color: '#A1A1AA',
    fontSize: 14,
  },
});
