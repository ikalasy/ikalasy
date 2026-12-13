import { act } from 'react';
import { createRoot } from 'test-renderer';
import type { Root } from 'test-renderer';
import { BillingProvider } from '../../billing';
import { MockBillingService } from '../../billing/MockBillingService';
import type { SessionSummary, Tier } from '../../domain/types';
import { AdBanner, AdsProvider, useAds, type AdsContext } from '../index';
import { createAdsBackend } from '../backend';
import { bannerAllowed, interstitialAllowed, mayStartAds, resolveUnitId, SAMPLE_ANDROID_APP_ID, tierShowsAds } from '../policy';
import type { AdsBackend, BannerProps, ConsentState } from '../types';

// The native ads module must never load in Jest (or on web): this mock throws if anything requires
// it (babel-jest hoists jest.mock above the imports).
jest.mock('react-native-google-mobile-ads', () => {
  throw new Error('react-native-google-mobile-ads must not be imported outside the Android bundle');
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('policy', () => {
  it('ads for free and Full Unlock only', () => {
    expect(tierShowsAds('free')).toBe(true);
    expect(tierShowsAds('unlock')).toBe(true);
    expect(tierShowsAds('pro')).toBe(false);
  });
  it('the SDK starts only once billing knows the tier, never for Pro, never where unsupported', () => {
    expect(mayStartAds({ billingReady: false, tier: 'free', supported: true })).toBe(false);
    expect(mayStartAds({ billingReady: true, tier: 'free', supported: true })).toBe(true);
    expect(mayStartAds({ billingReady: true, tier: 'unlock', supported: true })).toBe(true);
    expect(mayStartAds({ billingReady: true, tier: 'pro', supported: true })).toBe(false);
    expect(mayStartAds({ billingReady: true, tier: 'free', supported: false })).toBe(false);
  });
  it('banners only on Today, Practice and result, after consent', () => {
    for (const placement of ['today', 'practice', 'result']) {
      expect(bannerAllowed({ tier: 'free', placement, canRequestAds: true })).toBe(true);
      expect(bannerAllowed({ tier: 'unlock', placement, canRequestAds: true })).toBe(true);
      expect(bannerAllowed({ tier: 'pro', placement, canRequestAds: true })).toBe(false);
      expect(bannerAllowed({ tier: 'free', placement, canRequestAds: false })).toBe(false);
    }
    for (const placement of ['session', 'onboarding', 'demo', 'paywall', 'limit', 'settings', 'progress']) {
      expect(bannerAllowed({ tier: 'free', placement, canRequestAds: true })).toBe(false);
    }
  });
  it('at most one interstitial, only after a finished practice test or exam', () => {
    const base = { tier: 'free' as Tier, canRequestAds: true, summaryId: 's1', shownFor: new Set<string>() };
    expect(interstitialAllowed({ ...base, mode: 'practice' })).toBe(true);
    expect(interstitialAllowed({ ...base, mode: 'exam' })).toBe(true);
    for (const mode of ['daily', 'topic', 'review', 'demo'] as const) expect(interstitialAllowed({ ...base, mode })).toBe(false);
    expect(interstitialAllowed({ ...base, mode: 'exam', shownFor: new Set(['s1']) })).toBe(false);
    expect(interstitialAllowed({ ...base, mode: 'exam', tier: 'pro' })).toBe(false);
    expect(interstitialAllowed({ ...base, mode: 'exam', canRequestAds: false })).toBe(false);
    expect(interstitialAllowed({ ...base, mode: 'practice', endedByCap: true })).toBe(false);
  });
  it('test unit ids unless real ones are supplied', () => {
    expect(resolveUnitId(undefined, 'test-id')).toBe('test-id');
    expect(resolveUnitId('   ', 'test-id')).toBe('test-id');
    expect(resolveUnitId(' ca-app-pub-1/2 ', 'test-id')).toBe('ca-app-pub-1/2');
    expect(SAMPLE_ANDROID_APP_ID).toBe('ca-app-pub-3940256099942544~3347511713');
  });
  it('the default backend in Jest/web is the no-op one', async () => {
    const b = createAdsBackend();
    expect(b.supported).toBe(false);
    expect(b.Banner).toBeNull();
    expect(await b.start()).toEqual({ canRequestAds: false, privacyOptionsRequired: false });
    expect(await b.showInterstitial()).toBe(false);
  });
});

// ---------- provider behaviour with a fake backend ----------

function fakeBackend(opts: { consent?: ConsentState; startThrows?: boolean; bannerFails?: boolean; bannerThrows?: boolean } = {}) {
  const calls = { start: 0, preload: 0, show: 0, privacy: 0 };
  let props: BannerProps | null = null;
  function Banner(p: BannerProps) {
    props = p;
    if (opts.bannerThrows) throw new Error('native view crashed');
    return null;
  }
  const backend: AdsBackend = {
    supported: true,
    async start() {
      calls.start += 1;
      if (opts.startThrows) throw new Error('consent failed');
      return opts.consent ?? { canRequestAds: true, privacyOptionsRequired: true };
    },
    async showPrivacyOptions() { calls.privacy += 1; return { canRequestAds: true, privacyOptionsRequired: true }; },
    preloadInterstitial() { calls.preload += 1; },
    async showInterstitial() { calls.show += 1; return true; },
    Banner,
  };
  return { backend, calls, banner: () => props };
}

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; });

async function mount(tier: Tier, backend: AdsBackend, children: React.ReactNode) {
  const ref: { current: AdsContext | null } = { current: null };
  function Probe() { ref.current = useAds(); return null; }
  root = createRoot();
  await act(async () => {
    root!.render(
      <BillingProvider service={new MockBillingService({ startTier: tier })}>
        <AdsProvider backend={backend}>
          <Probe />
          {children}
        </AdsProvider>
      </BillingProvider>,
    );
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return { ads: () => ref.current as AdsContext };
}

const byTestId = (id: string) => root!.container.queryAll((n) => n.props.testID === id, { matchDeepestOnly: false });
const summary = (over: Partial<SessionSummary> = {}): SessionSummary => ({
  id: 'p-1', mode: 'practice', packId: 'cdl-general-knowledge', title: 'GK', day: '2026-12-13', correct: 1, total: 1, byTopic: [], answers: [], ...over,
});

describe('AdsProvider and AdBanner', () => {
  it('free: consent first, then a banner and a preloaded interstitial', async () => {
    const f = fakeBackend();
    const { ads } = await mount('free', f.backend, <AdBanner placement="today" />);
    expect(f.calls.start).toBe(1);
    expect(ads().canRequestAds).toBe(true);
    expect(ads().privacyOptionsRequired).toBe(true);
    expect(f.calls.preload).toBe(1);
    expect(byTestId('ad-banner-today').length).toBeGreaterThan(0);
  });

  it('Pro: the SDK is never started and nothing renders', async () => {
    const f = fakeBackend();
    const { ads } = await mount('pro', f.backend, <AdBanner placement="today" />);
    expect(f.calls.start).toBe(0);
    expect(ads().canRequestAds).toBe(false);
    expect(byTestId('ad-banner-today')).toHaveLength(0);
    act(() => ads().maybeShowInterstitial(summary()));
    expect(f.calls.show).toBe(0);
  });

  it('no consent: no banner, no interstitial', async () => {
    const f = fakeBackend({ consent: { canRequestAds: false, privacyOptionsRequired: false } });
    const { ads } = await mount('unlock', f.backend, <AdBanner placement="practice" />);
    expect(f.calls.start).toBe(1);
    expect(byTestId('ad-banner-practice')).toHaveLength(0);
    expect(f.calls.preload).toBe(0);
    act(() => ads().maybeShowInterstitial(summary()));
    expect(f.calls.show).toBe(0);
  });

  it('a failing consent flow or a crashing banner never breaks the screen', async () => {
    const throwing = fakeBackend({ startThrows: true });
    await mount('free', throwing.backend, <AdBanner placement="today" />);
    expect(byTestId('ad-banner-today')).toHaveLength(0);
    act(() => root?.unmount());
    const err = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const crashing = fakeBackend({ bannerThrows: true });
    await mount('free', crashing.backend, <AdBanner placement="result" />);
    err.mockRestore();
    expect(byTestId('ad-banner-result')).toHaveLength(0);
  });

  it('a banner that fails to load disappears', async () => {
    const f = fakeBackend();
    await mount('free', f.backend, <AdBanner placement="result" />);
    expect(byTestId('ad-banner-result').length).toBeGreaterThan(0);
    await act(async () => { f.banner()!.onFailed(); });
    expect(byTestId('ad-banner-result')).toHaveLength(0);
  });

  it('shows at most one interstitial per finished test and none for study sessions', async () => {
    const f = fakeBackend();
    const { ads } = await mount('free', f.backend, null);
    // the SDK starts when the first placement asks for it
    act(() => ads().ensureStarted());
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    await act(async () => { ads().maybeShowInterstitial(summary({ mode: 'daily', id: 'd-1' })); });
    expect(f.calls.show).toBe(0);
    await act(async () => { ads().maybeShowInterstitial(summary()); });
    await act(async () => { ads().maybeShowInterstitial(summary()); });
    expect(f.calls.show).toBe(1);
    await act(async () => { ads().maybeShowInterstitial(summary({ id: 'e-2', mode: 'exam' })); });
    expect(f.calls.show).toBe(2);
  });

  it('privacy choices reopen the consent form', async () => {
    const f = fakeBackend();
    const { ads } = await mount('free', f.backend, null);
    let shown = false;
    await act(async () => { shown = await ads().openPrivacyOptions(); });
    expect(shown).toBe(true);
    expect(f.calls.privacy).toBe(1);
  });

  it('without a provider, useAds is a harmless no-op', () => {
    let ctx: AdsContext | null = null;
    function Probe() { ctx = useAds(); return null; }
    root = createRoot();
    act(() => root!.render(<Probe />));
    expect(ctx!.supported).toBe(false);
  });
});

// ---------- placements: ads only where SPEC.md allows ----------

declare const __dirname: string;
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs') as { readFileSync(p: string, enc: 'utf8'): string; readdirSync(p: string): string[] };
const path = require('path') as { join(...parts: string[]): string };
/* eslint-enable @typescript-eslint/no-require-imports */

describe('ad placements in the screens', () => {
  const appDir = path.join(__dirname, '..', '..', 'app');
  const read = (f: string) => fs.readFileSync(path.join(appDir, f), 'utf8');
  it('banners only on Today, Practice and result', () => {
    expect(read('(tabs)/index.tsx')).toMatch(/<AdBanner placement="today" \/>/);
    expect(read('(tabs)/practice.tsx')).toMatch(/<AdBanner placement="practice" \/>/);
    expect(read('result.tsx')).toMatch(/<AdBanner placement="result" \/>/);
  });
  it.each(['session.tsx', 'onboarding.tsx', 'demo.tsx', 'paywall.tsx', 'limit.tsx', '(tabs)/progress.tsx'])('%s has no ad', (f) => {
    expect(read(f)).not.toMatch(/AdBanner|maybeShowInterstitial|from '\.\.\/ads'|from '\.\.\/\.\.\/ads'/);
  });
  it('only src/ads/backend.android.tsx imports the native ads library', () => {
    const srcDir = path.join(__dirname, '..', '..');
    const offenders: string[] = [];
    const walk = (dir: string, rel: string) => {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        const r = rel ? `${rel}/${name}` : name;
        if (/\.(ts|tsx)$/.test(name)) {
          if (r.includes('__tests__')) continue;
          if (/from 'react-native-google-mobile-ads'|require\('react-native-google-mobile-ads'\)/.test(fs.readFileSync(full, 'utf8'))) offenders.push(r);
        } else if (!name.includes('.')) {
          walk(full, r);
        }
      }
    };
    walk(srcDir, '');
    expect(offenders).toEqual(['ads/backend.android.tsx']);
  });
});
