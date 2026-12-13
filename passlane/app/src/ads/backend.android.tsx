// Android ads backend: Google Mobile Ads through react-native-google-mobile-ads.
// Only Metro's Android bundle resolves this file (platform extension); web and Jest use backend.tsx.
// Every call is wrapped so an SDK failure can never break or block a screen.
import {
  AdEventType, AdsConsent, AdsConsentPrivacyOptionsRequirementStatus, BannerAd, BannerAdSize, InterstitialAd,
  MaxAdContentRating, TestIds, type AdsConsentInfo,
} from 'react-native-google-mobile-ads';
import mobileAds from 'react-native-google-mobile-ads';
import { resolveUnitId } from './policy';
import type { AdsBackend, BannerProps, ConsentState } from './types';

// EXPO_PUBLIC_* is inlined at build time; literal member access so Metro can replace it.
const BANNER_ID = resolveUnitId(process.env.EXPO_PUBLIC_ADMOB_BANNER_ID, TestIds.BANNER);
const INTERSTITIAL_ID = resolveUnitId(process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID, TestIds.INTERSTITIAL);

function toState(info: AdsConsentInfo | null): ConsentState {
  return {
    canRequestAds: info?.canRequestAds === true,
    privacyOptionsRequired: info?.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
  };
}

function Banner(props: BannerProps) {
  return (
    <BannerAd
      unitId={BANNER_ID}
      size={BannerAdSize.BANNER}
      onAdLoaded={() => props.onLoaded()}
      onAdFailedToLoad={() => props.onFailed()}
    />
  );
}

export function createAdsBackend(): AdsBackend {
  let initialized = false;
  let interstitial: InterstitialAd | null = null;
  let interstitialLoaded = false;
  const unsubscribers: (() => void)[] = [];

  const dropInterstitial = () => {
    for (const u of unsubscribers.splice(0)) { try { u(); } catch { /* ignore */ } }
    interstitial = null;
    interstitialLoaded = false;
  };

  const initialize = async (state: ConsentState) => {
    if (!state.canRequestAds || initialized) return;
    // A general, non-child audience; set before initialize() so it applies to every request.
    await mobileAds().setRequestConfiguration({
      maxAdContentRating: MaxAdContentRating.G,
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
    });
    await mobileAds().initialize();
    initialized = true;
  };

  return {
    supported: true,
    async start() {
      let info: AdsConsentInfo | null = null;
      try {
        // UMP: refresh consent info and show the form when required, before any ad request.
        info = await AdsConsent.gatherConsent();
      } catch {
        // offline or form error: fall back to the consent stored from an earlier session
        info = await AdsConsent.getConsentInfo().catch(() => null);
      }
      const state = toState(info);
      try { await initialize(state); } catch { return { ...state, canRequestAds: false }; }
      return state;
    },
    async showPrivacyOptions() {
      try {
        const info = await AdsConsent.showPrivacyOptionsForm();
        const state = toState(info);
        await initialize(state).catch(() => undefined);
        return state;
      } catch {
        return toState(await AdsConsent.getConsentInfo().catch(() => null));
      }
    },
    preloadInterstitial() {
      if (!initialized || interstitial) return;
      try {
        const ad = InterstitialAd.createForAdRequest(INTERSTITIAL_ID);
        interstitial = ad;
        unsubscribers.push(
          ad.addAdEventListener(AdEventType.LOADED, () => { interstitialLoaded = true; }),
          ad.addAdEventListener(AdEventType.ERROR, () => dropInterstitial()),
          ad.addAdEventListener(AdEventType.CLOSED, () => dropInterstitial()),
        );
        ad.load();
      } catch {
        dropInterstitial();
      }
    },
    async showInterstitial() {
      if (!interstitial || !interstitialLoaded) return false;
      const ad = interstitial;
      interstitialLoaded = false;
      try {
        await ad.show();
        return true;
      } catch {
        dropInterstitial();
        return false;
      }
    },
    Banner,
  };
}
