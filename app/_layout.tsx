import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { useFonts, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from '@expo-google-fonts/poppins';
import { FontDisplay } from 'expo-font';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SiteProvider } from '@/lib/site';

const POPPINS = { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold };
// On the web, show text in a fallback font while Poppins and the icon font download, instead of hiding it (font-display: swap).
const FONTS = Platform.OS === 'web'
  ? Object.fromEntries(Object.entries({ ...POPPINS, ...Ionicons.font }).map(([name, uri]) => [name, { uri, display: FontDisplay.SWAP }]))
  : POPPINS;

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
  const [loaded] = useFonts(FONTS);
  useEffect(() => {
    applyUpdate();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') applyUpdate(); });
    return () => sub.remove();
  }, []);
  if (!loaded && Platform.OS !== 'web') return null;
  return (
    <SiteProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
    </SiteProvider>
  );
}
