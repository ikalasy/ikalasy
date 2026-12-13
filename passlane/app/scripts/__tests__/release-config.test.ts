// Release configuration check (scripts/release-config.js) and its use in app.config.js.
/* eslint-disable @typescript-eslint/no-require-imports */
type Env = Record<string, string | undefined>;
type ExpoConfig = { plugins?: unknown[]; [k: string]: unknown };
const { checkReleaseConfig, assertReleaseConfig, isReleaseBuild, androidAdMobAppId } = require('../release-config.js') as {
  checkReleaseConfig(env: Env, config: ExpoConfig): string[];
  assertReleaseConfig(env: Env, config: ExpoConfig): void;
  isReleaseBuild(env: Env): boolean;
  androidAdMobAppId(config: ExpoConfig): string;
};
const withEnv = require('../../app.config.js') as (a: { config: ExpoConfig }) => ExpoConfig;
const appJson = require('../../app.json') as { expo: ExpoConfig & { android: { allowBackup?: boolean } } };
const easJson = require('../../eas.json') as { build: Record<string, { env?: Record<string, string> }> };
/* eslint-enable @typescript-eslint/no-require-imports */

const APP_ID = 'ca-app-pub-6458693514840635~6079428693';
const BANNER = 'ca-app-pub-6458693514840635/5801720384';
const INTERSTITIAL = 'ca-app-pub-6458693514840635/6107348852';
const RC_KEY = 'goog_keTCZLRJUQUSfEqaOjAikwWEHWa';
const PROXY = 'https://passlane-proxy.williambroberts13.workers.dev';

const GOOD_ENV: Env = {
  EXPO_PUBLIC_ADMOB_BANNER_ID: BANNER,
  EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID: INTERSTITIAL,
  EXPO_PUBLIC_REVENUECAT_ANDROID_KEY: RC_KEY,
  EXPO_PUBLIC_PROXY_URL: PROXY,
};

function config(appId?: string): ExpoConfig {
  const opts: Record<string, unknown> = { delayAppMeasurementInit: true };
  if (appId !== undefined) opts.androidAppId = appId;
  return { name: 'PassLane', plugins: ['expo-router', ['expo-font'], ['react-native-google-mobile-ads', opts]] };
}

function only(problems: string[], re: RegExp): void {
  expect(problems).toHaveLength(1);
  expect(problems[0]).toMatch(re);
}

describe('checkReleaseConfig', () => {
  it('passes with the real identifiers', () => {
    expect(checkReleaseConfig(GOOD_ENV, config(APP_ID))).toEqual([]);
  });

  it('trims surrounding whitespace like the app does', () => {
    const env = { ...GOOD_ENV, EXPO_PUBLIC_ADMOB_BANNER_ID: ` ${BANNER} `, EXPO_PUBLIC_REVENUECAT_ANDROID_KEY: `${RC_KEY}\n` };
    expect(checkReleaseConfig(env, config(` ${APP_ID} `))).toEqual([]);
  });

  it('reports a missing app id (no option, empty, or no ads plugin at all)', () => {
    only(checkReleaseConfig(GOOD_ENV, config()), /AdMob Android app id is missing/);
    only(checkReleaseConfig(GOOD_ENV, config('  ')), /AdMob Android app id is missing/);
    only(checkReleaseConfig(GOOD_ENV, { plugins: ['expo-router'] }), /AdMob Android app id is missing/);
    only(checkReleaseConfig(GOOD_ENV, {}), /AdMob Android app id is missing/);
  });

  it.each(['EXPO_PUBLIC_ADMOB_BANNER_ID', 'EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID', 'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY', 'EXPO_PUBLIC_PROXY_URL'])('reports %s missing or empty', (name) => {
    const without = { ...GOOD_ENV };
    delete without[name];
    only(checkReleaseConfig(without, config(APP_ID)), new RegExp(`^${name} is missing`));
    only(checkReleaseConfig({ ...GOOD_ENV, [name]: '   ' }, config(APP_ID)), new RegExp(`^${name} is missing`));
  });

  it('lists every problem when nothing is set', () => {
    const problems = checkReleaseConfig({}, config());
    expect(problems).toHaveLength(5);
  });

  it("rejects Google's sample app ids", () => {
    only(checkReleaseConfig(GOOD_ENV, config('ca-app-pub-3940256099942544~3347511713')), /Google's sample app id/);
    only(checkReleaseConfig(GOOD_ENV, config('ca-app-pub-3940256099942544~1458002511')), /Google's sample app id/);
  });

  it('rejects any ca-app-pub-3940256099942544 unit id (Google test units)', () => {
    for (const id of ['ca-app-pub-3940256099942544/6300978111', 'ca-app-pub-3940256099942544/9214589741', 'ca-app-pub-3940256099942544/1033173712']) {
      only(checkReleaseConfig({ ...GOOD_ENV, EXPO_PUBLIC_ADMOB_BANNER_ID: id }, config(APP_ID)), /EXPO_PUBLIC_ADMOB_BANNER_ID .* test\/sample ad unit id/);
      only(checkReleaseConfig({ ...GOOD_ENV, EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID: id }, config(APP_ID)), /EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID .* test\/sample ad unit id/);
    }
  });

  it('rejects malformed app ids', () => {
    for (const bad of [
      'ca-app-pub-6458693514840635/6079428693', // unit separator
      'ca-app-pub-645869351484063~6079428693', // 15 digits
      'ca-app-pub-6458693514840635~607942869', // 9 digits
      'ca-app-pub-6458693514840635~60794286931',
      'pub-6458693514840635~6079428693',
      'ca-app-pub-6458693514840635~6079428693x',
      'ca-app-pub-645869351484063a~6079428693',
    ]) {
      only(checkReleaseConfig(GOOD_ENV, config(bad)), /AdMob Android app id .* is malformed/);
    }
  });

  it('rejects malformed unit ids', () => {
    for (const bad of [
      'ca-app-pub-6458693514840635~5801720384', // app id separator
      'ca-app-pub-6458693514840635/580172038',
      'ca-app-pub-645869351484063/5801720384',
      'ca-app-pub-6458693514840635/5801720384/1',
      'banner',
    ]) {
      only(checkReleaseConfig({ ...GOOD_ENV, EXPO_PUBLIC_ADMOB_BANNER_ID: bad }, config(APP_ID)), /EXPO_PUBLIC_ADMOB_BANNER_ID .* is malformed/);
      only(checkReleaseConfig({ ...GOOD_ENV, EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID: bad }, config(APP_ID)), /EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID .* is malformed/);
    }
  });

  it("requires the units' publisher to match the app id's", () => {
    const other = 'ca-app-pub-1234567890123456/5801720384';
    only(checkReleaseConfig({ ...GOOD_ENV, EXPO_PUBLIC_ADMOB_BANNER_ID: other }, config(APP_ID)), /belongs to publisher 1234567890123456, but the AdMob app id belongs to 6458693514840635/);
    only(checkReleaseConfig({ ...GOOD_ENV, EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID: other }, config(APP_ID)), /EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID .* belongs to publisher/);
    // the units agree with each other but not with the app id: both reported
    const env = { ...GOOD_ENV, EXPO_PUBLIC_ADMOB_BANNER_ID: other, EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID: 'ca-app-pub-1234567890123456/6107348852' };
    expect(checkReleaseConfig(env, config(APP_ID))).toHaveLength(2);
  });

  it('requires a RevenueCat Google Play key (goog_)', () => {
    for (const bad of ['appl_abcdef', 'sk_abcdef', 'rcb_abcdef', 'goog', 'goog_', 'GOOG_abc', 'keTCZLRJUQUSfEqaOjAikwWEHWa', 'goog_ab cd']) {
      only(checkReleaseConfig({ ...GOOD_ENV, EXPO_PUBLIC_REVENUECAT_ANDROID_KEY: bad }, config(APP_ID)), /must start with "goog_"/);
    }
  });

  it('requires the AI proxy URL to be an https URL', () => {
    for (const bad of ['http://passlane-proxy.williambroberts13.workers.dev', 'passlane-proxy.williambroberts13.workers.dev', 'ftp://example.com',
      'https://', 'https:// example.com', 'not a url', 'https://user:pw@example.com']) {
      only(checkReleaseConfig({ ...GOOD_ENV, EXPO_PUBLIC_PROXY_URL: bad }, config(APP_ID)), /EXPO_PUBLIC_PROXY_URL .* is not an https URL/);
    }
    for (const good of [PROXY, `${PROXY}/`, ' https://proxy.example.com/base ']) {
      expect(checkReleaseConfig({ ...GOOD_ENV, EXPO_PUBLIC_PROXY_URL: good }, config(APP_ID))).toEqual([]);
    }
  });

  it('reads the app id from the ads plugin entry', () => {
    expect(androidAdMobAppId(config(APP_ID))).toBe(APP_ID);
    expect(androidAdMobAppId(config())).toBe('');
    expect(androidAdMobAppId({ plugins: [['react-native-google-mobile-ads']] })).toBe('');
  });
});

describe('isReleaseBuild / assertReleaseConfig', () => {
  it('only the EAS production profile and PASSLANE_RELEASE=1 are release builds', () => {
    expect(isReleaseBuild({ EAS_BUILD_PROFILE: 'production' })).toBe(true);
    expect(isReleaseBuild({ PASSLANE_RELEASE: '1' })).toBe(true);
    for (const env of [{}, { EAS_BUILD_PROFILE: 'preview' }, { EAS_BUILD_PROFILE: 'development' }, { PASSLANE_RELEASE: '0' }, { PASSLANE_RELEASE: 'true' }, { NODE_ENV: 'production' }]) {
      expect(isReleaseBuild(env)).toBe(false);
    }
  });

  it('does nothing outside a release build, even with nothing configured', () => {
    expect(() => assertReleaseConfig({}, config())).not.toThrow();
    expect(() => assertReleaseConfig({ EAS_BUILD_PROFILE: 'preview' }, config('ca-app-pub-3940256099942544~3347511713'))).not.toThrow();
  });

  it('throws one error listing every problem in a release build', () => {
    let message = '';
    try { assertReleaseConfig({ PASSLANE_RELEASE: '1' }, config('ca-app-pub-3940256099942544~3347511713')); } catch (e) { message = (e as Error).message; }
    expect(message).toMatch(/5 problems/);
    for (const part of ["Google's sample app id", 'EXPO_PUBLIC_ADMOB_BANNER_ID is missing', 'EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID is missing', 'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY is missing', 'EXPO_PUBLIC_PROXY_URL is missing']) {
      expect(message).toContain(part);
    }
    expect(() => assertReleaseConfig({ EAS_BUILD_PROFILE: 'production', ...GOOD_ENV }, config(APP_ID))).not.toThrow();
  });
});

describe('app.config.js', () => {
  const saved = { ...process.env };
  const KEYS = ['EAS_BUILD_PROFILE', 'PASSLANE_RELEASE', 'ADMOB_ANDROID_APP_ID', ...Object.keys(GOOD_ENV)];
  beforeEach(() => { for (const k of KEYS) delete process.env[k]; });
  afterAll(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

  it('returns the config unchanged in a normal build, even with no ids in the environment', () => {
    expect(withEnv({ config: appJson.expo })).toBe(appJson.expo);
  });

  it('app.json carries the real AdMob app id and turns Android backup off', () => {
    expect(androidAdMobAppId(appJson.expo)).toBe(APP_ID);
    expect(appJson.expo.android.allowBackup).toBe(false);
  });

  it('ADMOB_ANDROID_APP_ID still overrides the app id', () => {
    process.env.ADMOB_ANDROID_APP_ID = ' ca-app-pub-1111111111111111~2222222222 ';
    expect(androidAdMobAppId(withEnv({ config: appJson.expo }))).toBe('ca-app-pub-1111111111111111~2222222222');
  });

  it('throws for a production build without the ids and passes with them', () => {
    process.env.EAS_BUILD_PROFILE = 'production';
    expect(() => withEnv({ config: appJson.expo })).toThrow(/EXPO_PUBLIC_ADMOB_BANNER_ID is missing/);
    Object.assign(process.env, GOOD_ENV);
    expect(() => withEnv({ config: appJson.expo })).not.toThrow();
    process.env.ADMOB_ANDROID_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
    expect(() => withEnv({ config: appJson.expo })).toThrow(/sample app id/);
  });

  it('eas.json: production carries every real id and the proxy; preview only the RevenueCat key (test ads, no proxy yet)', () => {
    const prod = easJson.build.production.env ?? {};
    expect(checkReleaseConfig({ ...prod }, appJson.expo)).toEqual([]);
    expect(prod).toEqual(GOOD_ENV);
    const preview = easJson.build.preview.env ?? {};
    expect(preview).toEqual({ EXPO_PUBLIC_REVENUECAT_ANDROID_KEY: RC_KEY });
    expect(preview.EXPO_PUBLIC_ADMOB_BANNER_ID).toBeUndefined();
    expect(preview.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID).toBeUndefined();
    expect(preview.EXPO_PUBLIC_PROXY_URL).toBeUndefined();
  });
});
