import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SmackTier } from '../constants/smackTemplates';

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000'
).replace(/\/$/, '');

const DEVICE_ID_KEY = 'smackpricer_device_id';
const JWT_KEY = 'smackpricer_jwt';

export interface UserProfile {
  id: string;
  smack_level: SmackTier;
  smack_persona: string;
  accepted_ugc_terms: boolean;
  is_smack_pass: boolean;
  smack_pass_type: 'monthly' | 'lifetime' | null;
  hide_sponsored: boolean;
}

function generateDeviceId(): string {
  return `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export async function getStoredJwt(): Promise<string | null> {
  return AsyncStorage.getItem(JWT_KEY);
}

export async function ensureAnonymousSession(): Promise<{ token: string; user: UserProfile }> {
  let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = generateDeviceId();
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  }

  const res = await fetch(`${API_BASE_URL}/api/auth/anonymous`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ device_id: deviceId }),
  });

  if (!res.ok) {
    throw new Error(`Auth failed: ${res.status}`);
  }

  const data = (await res.json()) as { token: string; user: UserProfile };
  await AsyncStorage.setItem(JWT_KEY, data.token);
  return data;
}

export async function apiRequest<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH'; body?: Record<string, unknown> } = {},
): Promise<T> {
  let token = await getStoredJwt();
  if (!token) {
    const session = await ensureAnonymousSession();
    token = session.token;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error((errBody as { error?: string }).error ?? `HTTP ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export async function fetchMyProfile(): Promise<UserProfile> {
  const data = await apiRequest<{ user: UserProfile }>('/api/users/me', { method: 'GET' });
  return data.user;
}

export async function updateMyProfile(patch: Partial<UserProfile & { push_token: string }>) {
  const data = await apiRequest<{ user: UserProfile }>('/api/users/me', {
    method: 'PATCH',
    body: patch as Record<string, unknown>,
  });
  return data.user;
}
