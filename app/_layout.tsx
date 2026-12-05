import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { useFonts, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from '@expo-google-fonts/poppins';
import { SiteProvider } from '@/lib/site';

// Phones pick up each new release from main without a store update:
// check when the app opens or comes back to the front, then restart into it.
async function applyUpdate() {
  if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) return;
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (isAvailable) { await Updates.fetchUpdateAsync(); await Updates.reloadAsync(); }
  } catch { /* offline: try next time */ }
}

export default function Root() {
  const [loaded] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold });
  useEffect(() => {
    applyUpdate();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') applyUpdate(); });
    return () => sub.remove();
  }, []);
  if (!loaded && Platform.OS !== 'web') return null;
  return (
    <SiteProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
    </SiteProvider>
  );
}
