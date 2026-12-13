// No-op ads backend for web, iOS and Jest. The Android build resolves backend.android.tsx instead
// (Metro platform extension), so react-native-google-mobile-ads is never imported here.
import type { AdsBackend, ConsentState } from './types';

const NONE: ConsentState = { canRequestAds: false, privacyOptionsRequired: false };

export function createAdsBackend(): AdsBackend {
  return {
    supported: false,
    start: async () => NONE,
    showPrivacyOptions: async () => NONE,
    preloadInterstitial: () => undefined,
    showInterstitial: async () => false,
    Banner: null,
  };
}
