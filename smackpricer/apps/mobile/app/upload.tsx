import { useState, useEffect, useRef } from 'react';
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
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { apiRequest, fetchMyProfile, updateMyProfile } from '../lib/api';
import { UgcEulaModal } from '../components/UgcEulaModal';
import { GpsPrePromptModal } from '../components/GpsPrePromptModal';

interface NearbyStore {
  place_id: string;
  name: string;
  vicinity: string;
}

/** Live camera shelf-tag capture + 100m Google Places store pill selector. */
export default function UploadScreen() {
  const router = useRouter();
  const cameraRef = useRef<CameraView | null>(null);
  const [cameraPerm, requestCameraPerm] = useCameraPermissions();

  const [userId, setUserId] = useState<string | null>(null);
  const [showEula, setShowEula] = useState(false);
  const [showGpsPrompt, setShowGpsPrompt] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [stores, setStores] = useState<NearbyStore[]>([]);
  const [selectedStore, setSelectedStore] = useState('');
  const [manualStore, setManualStore] = useState('');
  const [roastResult, setRoastResult] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function checkGates() {
      try {
        const profile = await fetchMyProfile();
        setUserId(profile.id);
        if (!profile.accepted_ugc_terms) {
          setShowEula(true);
        } else {
          setShowGpsPrompt(true);
        }
      } catch {
        setShowEula(true);
      }
    }
    checkGates();
  }, []);

  const handleAcceptEula = async () => {
    await updateMyProfile({ accepted_ugc_terms: true }).catch(() => {});
    setShowEula(false);
    setShowGpsPrompt(true);
  };

  const handleAllowGps = async () => {
    setShowGpsPrompt(false);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setRoastResult('You chickened out on sharing the sale location. lol');
      return;
    }

    const pos = await Location.getCurrentPositionAsync({});
    const nextCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    setCoords(nextCoords);

    const res = await apiRequest<{ stores: NearbyStore[] }>('/api/deals/nearby-stores', {
      body: {
        lat: nextCoords.lat,
        lng: nextCoords.lng,
      },
    }).catch(() => ({ stores: [] }));

    setStores(res.stores ?? []);
    if (res.stores?.[0]) setSelectedStore(res.stores[0].name);
  };

  const handleDismissGps = () => {
    setShowGpsPrompt(false);
    setRoastResult('You chickened out on sharing the sale location. lol (Saving privately.)');
  };

  const handleCapture = async () => {
    if (!cameraRef.current || !userId || submitting) return;
    setSubmitting(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.65,
      });
      if (!photo?.base64) throw new Error('Failed to capture photo');

      const storeName = selectedStore || manualStore.trim() || 'Local Store';
      const res = await apiRequest<{
        published: boolean;
        smack_comment: string;
      }>('/api/deals/upload', {
        body: {
          image_base64: photo.base64,
          store_name: storeName,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          is_private: !coords,
        },
      });

      setRoastResult(res.smack_comment);
      if (res.published) {
        Alert.alert('Deal Posted!', res.smack_comment);
      }
    } catch (err) {
      Alert.alert('Upload Failed', err instanceof Error ? err.message : 'Try again');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} style={styles.backBtn}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>

      <Text style={styles.title}>Snap a Shelf Tag</Text>

      {!cameraPerm?.granted ? (
        <Pressable onPress={requestCameraPerm} style={styles.permBtn}>
          <Text style={styles.permText}>Enable Camera</Text>
        </Pressable>
      ) : (
        <CameraView ref={cameraRef} style={styles.camera} facing="back" />
      )}

      {/* 100m Store Pill Selector (Google Places Nearby Search + manual fallback) */}
      <Text style={styles.label}>Confirm Store (100m nearby)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
        {stores.map((s) => {
          const active = selectedStore === s.name;
          return (
            <Pressable
              key={s.place_id || s.name}
              onPress={() => setSelectedStore(s.name)}
              style={[styles.storePill, active && styles.activeStorePill]}
            >
              <Text style={[styles.storePillText, active && styles.activeStoreText]}>{s.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <TextInput
        value={manualStore}
        onChangeText={(t) => {
          setManualStore(t);
          setSelectedStore('');
        }}
        placeholder="Or enter store name manually..."
        placeholderTextColor="#71717A"
        style={styles.input}
      />

      {roastResult ? <Text style={styles.roast}>{roastResult}</Text> : null}

      <Pressable onPress={handleCapture} disabled={submitting} style={styles.captureBtn}>
        <Text style={styles.captureText}>{submitting ? 'Scanning Tag...' : 'Capture & Roast'}</Text>
      </Pressable>

      <UgcEulaModal
        visible={showEula}
        onAccept={handleAcceptEula}
        onDecline={() => router.back()}
      />
      <GpsPrePromptModal
        visible={showGpsPrompt}
        onAllow={handleAllowGps}
        onDismiss={handleDismissGps}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#09090B' },
  content: { padding: 16, paddingTop: 56, paddingBottom: 40 },
  backBtn: { marginBottom: 10 },
  backText: { color: '#A1A1AA', fontSize: 14 },
  title: { color: '#FAFAFA', fontSize: 22, fontWeight: '900', marginBottom: 12 },
  camera: { height: 300, borderRadius: 16, overflow: 'hidden', marginBottom: 14 },
  permBtn: {
    backgroundColor: '#27272A',
    padding: 20,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 14,
  },
  permText: { color: '#FAFAFA', fontWeight: '700' },
  label: { color: '#A1A1AA', fontSize: 12, fontWeight: '700', marginBottom: 8 },
  pillScroll: { marginBottom: 10 },
  storePill: {
    backgroundColor: '#18181B',
    borderColor: '#27272A',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
  },
  activeStorePill: { backgroundColor: '#F59E0B', borderColor: '#F59E0B' },
  storePillText: { color: '#D4D4D8', fontSize: 13, fontWeight: '600' },
  activeStoreText: { color: '#18181B', fontWeight: '800' },
  input: {
    backgroundColor: '#18181B',
    color: '#FAFAFA',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#27272A',
    marginBottom: 12,
  },
  roast: { color: '#FBBF24', fontSize: 14, marginBottom: 12, fontWeight: '600' },
  captureBtn: {
    backgroundColor: '#EF4444',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  captureText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
