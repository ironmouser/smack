import { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { apiRequest } from '../lib/api';
import type { SmackTier } from '../constants/smackTemplates';

export interface ClapBackDrawerProps {
  visible: boolean;
  query: string;
  topPrice?: string | null;
  openingSmack: string;
  tier: SmackTier;
  userId?: string | null;
  maxTurns?: number;
  onAutoClose: () => void;
  onDemoSubmit?: (reply: string) => Promise<string>;
}

/** 1-turn (or 3-turn Smack Pass) 140-char reply + 2.5-3s auto-close after AI closer. */
export function ClapBackDrawer({
  visible,
  query,
  topPrice = null,
  openingSmack,
  tier,
  userId,
  maxTurns = 1,
  onAutoClose,
  onDemoSubmit,
}: ClapBackDrawerProps) {
  const [reply, setReply] = useState('');
  const [turn, setTurn] = useState(1);
  const [closer, setCloser] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setReply('');
    setTurn(1);
    setCloser(null);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [openingSmack, visible]);

  if (!visible) return null;

  const remainingTurns = Math.max(0, maxTurns - turn + 1);

  const handleSend = async () => {
    const trimmed = reply.trim();
    if (!trimmed || submitting || remainingTurns <= 0) return;
    setSubmitting(true);
    try {
      let aiCloser: string;
      if (onDemoSubmit) {
        aiCloser = await onDemoSubmit(trimmed);
      } else {
        const res = await apiRequest<{ closer: string; turns_remaining: number }>('/api/clapback', {
          body: {
            query,
            top_price: topPrice,
            opening_smack: openingSmack,
            user_reply: trimmed,
            turn_number: turn,
            smack_level: tier,
          },
        });
        aiCloser = res.closer;
      }

      setCloser(aiCloser);
      setReply('');
      const nextTurn = turn + 1;
      setTurn(nextTurn);

      if (nextTurn > maxTurns) {
        timerRef.current = setTimeout(() => {
          onAutoClose();
        }, 2800);
      }
    } catch (err) {
      setCloser(err instanceof Error ? err.message : 'Clap Back failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.drawer}>
      <Text style={styles.counter}>
        {remainingTurns} Clap Back{remainingTurns === 1 ? '' : 's'} Remaining
      </Text>

      {closer ? <Text style={styles.closer}>{closer}</Text> : null}

      {remainingTurns > 0 && (
        <View style={styles.inputRow}>
          <TextInput
            value={reply}
            onChangeText={setReply}
            maxLength={140}
            placeholder="Talk back (max 140 chars)..."
            placeholderTextColor="#71717A"
            style={styles.input}
          />
          <Pressable onPress={handleSend} disabled={submitting} style={styles.sendBtn}>
            <Text style={styles.sendText}>{submitting ? '...' : 'Fire'}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  drawer: {
    backgroundColor: '#18181B',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#3F3F46',
  },
  counter: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F59E0B',
    marginBottom: 6,
  },
  closer: {
    color: '#F87171',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: '#09090B',
    color: '#FAFAFA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  sendBtn: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  sendText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
