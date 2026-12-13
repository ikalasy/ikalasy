import type { ComponentType } from 'react';

export interface ConsentState {
  /** UMP says ad requests may be made (consent obtained or not required) */
  canRequestAds: boolean;
  /** UMP says a privacy options entry point is required (e.g. EEA/UK users) */
  privacyOptionsRequired: boolean;
}

export interface BannerProps {
  onLoaded(): void;
  onFailed(): void;
}

/**
 * Everything the app needs from an ads SDK. `backend.android.tsx` implements it with
 * react-native-google-mobile-ads; `backend.tsx` (web, iOS, Jest) is a no-op. No method throws.
 */
export interface AdsBackend {
  /** false for the no-op backend: nothing is ever requested or rendered */
  readonly supported: boolean;
  /** consent (UMP) first, then request configuration, then SDK initialisation */
  start(): Promise<ConsentState>;
  /** reopens the consent / privacy options form; resolves to the state afterwards */
  showPrivacyOptions(): Promise<ConsentState>;
  /** starts loading one interstitial if none is loaded or loading */
  preloadInterstitial(): void;
  /** shows the loaded interstitial; false when none is ready (never waits for one) */
  showInterstitial(): Promise<boolean>;
  /** the banner view, or null when banners are not supported */
  Banner: ComponentType<BannerProps> | null;
}
