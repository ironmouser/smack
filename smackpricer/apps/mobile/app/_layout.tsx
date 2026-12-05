import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { ensureAnonymousSession, updateMyProfile } from '../lib/api';

/** Root layout: Anonymous Device JWT init & push setup. */
export default function RootLayout() {
  useEffect(() => {
    async function bootstrap() {
      try {
        await ensureAnonymousSession();
        const { status } = await Notifications.getPermissionsAsync();
        if (status === 'granted') {
          const tokenData = await Notifications.getExpoPushTokenAsync().catch(() => null);
          if (tokenData?.data) {
            await updateMyProfile({ push_token: tokenData.data }).catch(() => {});
          }
        }
      } catch (err) {
        console.warn('Bootstrap error:', err);
      }
    }

    bootstrap();
  }, []);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#09090B' },
      }}
    />
  );
}
