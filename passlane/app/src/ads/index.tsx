/**
 * Ads for the free and Full Unlock tiers (SPEC.md "Ads"). All ad code lives in src/ads/:
 *   policy.ts           pure rules (placements, interstitial frequency, unit ids)
 *   backend.android.tsx Google Mobile Ads (react-native-google-mobile-ads), Android only
 *   backend.tsx         no-op for web, iOS and Jest (renders nothing)
 *
 * The SDK is started lazily, the first time an ad placement asks for it, and only after billing
 * has reported the tier (never for Pro). Starting runs the UMP consent flow before any request.
 * Nothing here throws into a screen: a failed load renders nothing.
 */
import { Component, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useBilling } from '../billing';
import type { SessionSummary } from '../domain/types';
import { colors, space, Text } from '../ui';
import { createAdsBackend } from './backend';
import { bannerAllowed, interstitialAllowed, mayStartAds, type BannerPlacement } from './policy';
import type { AdsBackend } from './types';

export interface AdsContext {
  /** false on web, iOS and in tests: no ads are ever requested */
  supported: boolean;
  /** UMP allows requests (after start) */
  canRequestAds: boolean;
  /** a privacy options form must be reachable (Settings, "Privacy choices") */
  privacyOptionsRequired: boolean;
  /** starts consent + SDK if the tier shows ads and billing is ready; no-op otherwise */
  ensureStarted(): void;
  /** reopens the consent form; resolves true when a form could be shown */
  openPrivacyOptions(): Promise<boolean>;
  /** shows at most one interstitial for a finished practice test or exam */
  maybeShowInterstitial(summary: SessionSummary): void;
  backend: AdsBackend;
}

const noopBackend = createAdsBackend();
const NOOP: AdsContext = {
  supported: false, canRequestAds: false, privacyOptionsRequired: false,
  ensureStarted: () => undefined, openPrivacyOptions: async () => false, maybeShowInterstitial: () => undefined,
  backend: noopBackend,
};

const Ctx = createContext<AdsContext>(NOOP);

export function AdsProvider(props: { children: ReactNode; backend?: AdsBackend }): ReactNode {
  const [backend] = useState<AdsBackend>(() => props.backend ?? createAdsBackend());
  const { ready: billingReady, tier } = useBilling();
  const [canRequestAds, setCanRequestAds] = useState(false);
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = useState(false);
  const started = useRef<Promise<void> | null>(null);
  const shownFor = useRef<Set<string>>(new Set());
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const allowed = mayStartAds({ billingReady, tier, supported: backend.supported });

  const ensureStarted = useCallback(() => {
    if (!allowed || started.current) return;
    started.current = (async () => {
      try {
        const state = await backend.start();
        if (!alive.current) return;
        setCanRequestAds(state.canRequestAds);
        setPrivacyOptionsRequired(state.privacyOptionsRequired);
        if (state.canRequestAds) backend.preloadInterstitial();
      } catch {
        // ads stay off; nothing on screen depends on them
      }
    })();
  }, [allowed, backend]);

  const openPrivacyOptions = useCallback(async (): Promise<boolean> => {
    if (!backend.supported) return false;
    try {
      const state = await backend.showPrivacyOptions();
      if (alive.current) {
        setCanRequestAds(state.canRequestAds);
        setPrivacyOptionsRequired(state.privacyOptionsRequired);
      }
      return true;
    } catch {
      return false;
    }
  }, [backend]);

  const maybeShowInterstitial = useCallback((summary: SessionSummary) => {
    if (!interstitialAllowed({ tier, mode: summary.mode, canRequestAds, summaryId: summary.id, shownFor: shownFor.current, endedByCap: summary.endedByCap })) return;
    shownFor.current.add(summary.id);
    backend.showInterstitial()
      .catch(() => false)
      .finally(() => { try { backend.preloadInterstitial(); } catch { /* ignore */ } });
  }, [tier, canRequestAds, backend]);

  const value = useMemo<AdsContext>(() => ({
    supported: backend.supported, canRequestAds, privacyOptionsRequired, ensureStarted, openPrivacyOptions, maybeShowInterstitial, backend,
  }), [backend, canRequestAds, privacyOptionsRequired, ensureStarted, openPrivacyOptions, maybeShowInterstitial]);

  return <Ctx.Provider value={value}>{props.children}</Ctx.Provider>;
}

export function useAds(): AdsContext {
  return useContext(Ctx);
}

/** Renders nothing if the banner view throws; an ad must never take a screen down. */
class AdBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { /* swallowed on purpose */ }
  render() { return this.state.failed ? null : this.props.children; }
}

/**
 * Inline banner at the end of a screen's content (never overlapping controls). Renders nothing for
 * Pro, on web, before consent, on any screen other than Today, Practice and result, or when the
 * ad fails to load.
 */
export function AdBanner(props: { placement: BannerPlacement }): ReactNode {
  const ads = useAds();
  const { tier, ready } = useBilling();
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const { ensureStarted } = ads;
  useEffect(() => { if (ready) ensureStarted(); }, [ready, tier, ensureStarted]);

  const Banner = ads.backend.Banner;
  if (!Banner || state === 'failed' || !bannerAllowed({ tier, placement: props.placement, canRequestAds: ads.canRequestAds })) return null;
  return (
    <AdBoundary>
      <View testID={`ad-banner-${props.placement}`} style={{ alignItems: 'center', gap: space.xs, paddingTop: space.sm }}>
        {state === 'loaded' ? <Text variant="label" color={colors.muted}>Advertisement</Text> : null}
        <Banner onLoaded={() => setState('loaded')} onFailed={() => setState('failed')} />
      </View>
    </AdBoundary>
  );
}
