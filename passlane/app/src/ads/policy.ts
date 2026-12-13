// Where and when ads may appear, exactly as SPEC.md "Ads". Pure: unit-tested without the SDK.
import type { SessionMode, Tier } from '../domain/types';

/** Screens that may carry a banner: Today, Practice and the result screen. Nothing else. */
export type BannerPlacement = 'today' | 'practice' | 'result';
const BANNER_PLACEMENTS: readonly string[] = ['today', 'practice', 'result'];

/** Free and Full Unlock see ads; Pro never does. */
export function tierShowsAds(tier: Tier): boolean {
  return tier === 'free' || tier === 'unlock';
}

/**
 * Whether the ads SDK may be started at all: only once the entitlement state is known (billing
 * ready) and never for Pro. Starting runs the consent (UMP) flow, which comes before any request.
 */
export function mayStartAds(a: { billingReady: boolean; tier: Tier; supported: boolean }): boolean {
  return a.supported && a.billingReady && tierShowsAds(a.tier);
}

/** A banner renders only on an allowed screen, for a tier with ads, after consent allows requests. */
export function bannerAllowed(a: { tier: Tier; placement: string; canRequestAds: boolean }): boolean {
  return a.canRequestAds && tierShowsAds(a.tier) && BANNER_PLACEMENTS.includes(a.placement);
}

/**
 * At most one interstitial, and only after a practice test or exam that was finished (not one
 * that stopped early), once per result. Never for Pro, never before consent.
 */
export function interstitialAllowed(a: {
  tier: Tier; mode: SessionMode; canRequestAds: boolean; summaryId: string; shownFor: ReadonlySet<string>; endedByCap?: boolean;
}): boolean {
  if (!a.canRequestAds || !tierShowsAds(a.tier)) return false;
  if (a.mode !== 'practice' && a.mode !== 'exam') return false;
  if (a.endedByCap) return false;
  return !a.shownFor.has(a.summaryId);
}

/** A unit id from the environment when it is set (trimmed), otherwise the library's test unit id. */
export function resolveUnitId(envValue: string | undefined | null, testId: string): string {
  const v = (envValue ?? '').trim();
  return v.length > 0 ? v : testId;
}

/**
 * Google's public sample AdMob app id for Android. app.json carries the real PassLane id; a release
 * build refuses this one (scripts/release-config.js). See README "Release configuration".
 */
export const SAMPLE_ANDROID_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
