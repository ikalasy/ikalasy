import { Archivo_400Regular, Archivo_500Medium, Archivo_700Bold, Archivo_800ExtraBold } from '@expo-google-fonts/archivo';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AdsProvider } from '../ads';
import { BillingProvider } from '../billing';
import { AppStoreProvider } from '../state/AppStore';
import { colors, fonts } from '../ui/theme';

/** Give up waiting for fonts after this long and render with system fonts. */
const FONT_TIMEOUT_MS = 2500;

/** Visible keyboard focus on web (react-native-web removes the default outline on some elements). */
const WEB_CSS = `
html, body, #root { background-color: ${colors.paper}; }
*:focus { outline: none; }
*:focus-visible { outline: 3px solid ${colors.focus}; outline-offset: 2px; border-radius: 4px; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;

function useWebStyles() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const id = 'passlane-web-css';
    if (document.getElementById(id)) return;
    const el = document.createElement('style');
    el.id = id;
    el.textContent = WEB_CSS;
    document.head.appendChild(el);
  }, []);
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    [fonts.body]: Archivo_400Regular,
    [fonts.bodyMedium]: Archivo_500Medium,
    [fonts.heading]: Archivo_700Bold,
    [fonts.display]: Archivo_800ExtraBold,
    [fonts.mono]: IBMPlexMono_500Medium,
  });
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), FONT_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, []);
  useWebStyles();

  // Fonts failing (or being slow) must never block the app: fall back to system fonts.
  const canRender = loaded || !!error || timedOut;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {canRender ? (
        <AppStoreProvider>
          <BillingProvider>
            <AdsProvider>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }} />
            </AdsProvider>
          </BillingProvider>
        </AppStoreProvider>
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.paper }} accessibilityLabel="Loading PassLane" />
      )}
    </SafeAreaProvider>
  );
}
