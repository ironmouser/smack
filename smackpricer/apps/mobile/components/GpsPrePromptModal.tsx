import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';

export interface GpsPrePromptModalProps {
  visible: boolean;
  onAllow: () => void;
  onDismiss: () => void;
}

/** In-character location pre-prompt + "chickened out" roast on dismiss. */
export function GpsPrePromptModal({ visible, onAllow, onDismiss }: GpsPrePromptModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Drop Your Location</Text>
          <Text style={styles.body}>
            Don’t overthink it—just share the location already so we can spot nearby aisle steals.
          </Text>
          <Pressable onPress={onAllow} style={styles.allowBtn}>
            <Text style={styles.allowText}>Share Location</Text>
          </Pressable>
          <Pressable onPress={onDismiss} style={styles.laterBtn}>
            <Text style={styles.laterText}>Maybe Later</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 24,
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
  allowBtn: {
    backgroundColor: '#EF4444',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  allowText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  laterBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  laterText: {
    color: '#A1A1AA',
    fontSize: 14,
  },
});
