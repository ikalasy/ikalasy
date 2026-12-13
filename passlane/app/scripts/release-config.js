// Release configuration check. Pure: no file or network access in checkReleaseConfig().
//
// A release build (EAS profile "production", or PASSLANE_RELEASE=1) must carry the real AdMob app
// id, the real banner and interstitial unit ids, the RevenueCat Google Play SDK key and the https
// URL of the AI explain proxy. Without them the app would ship Google's test ads, be unable to sell
// anything or lose a Pro feature, so app.config.js throws
// with every problem listed. Nothing here runs for any other build, for Jest or for the web export.
//
//   npm run check:release   (PASSLANE_RELEASE=1 node scripts/release-config.js; used by CI)
/* global process, module, require, __dirname */
'use strict';

/** Google's public sample publisher id (sample app ids and test unit ids all use it). */
const SAMPLE_PUBLISHER = '3940256099942544';
const APP_ID_RE = /^ca-app-pub-(\d{16})~(\d{10})$/;
const UNIT_ID_RE = /^ca-app-pub-(\d{16})\/(\d{10})$/;
const ADS_PLUGIN = 'react-native-google-mobile-ads';

const UNIT_VARS = ['EXPO_PUBLIC_ADMOB_BANNER_ID', 'EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID'];
const REVENUECAT_VAR = 'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY';
const PROXY_VAR = 'EXPO_PUBLIC_PROXY_URL';

/** True for an absolute https URL with a host (the AI explain proxy base URL). */
function isHttpsUrl(v) {
  if (/\s/.test(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && u.hostname.length > 0 && !u.username && !u.password;
  } catch {
    return false;
  }
}

/** True for the builds the check guards: EAS profile "production", or PASSLANE_RELEASE=1. */
function isReleaseBuild(env) {
  const e = env || {};
  return e.EAS_BUILD_PROFILE === 'production' || e.PASSLANE_RELEASE === '1';
}

/** The androidAppId given to the Google Mobile Ads config plugin, or '' when there is none. */
function androidAdMobAppId(expoConfig) {
  const plugins = (expoConfig && expoConfig.plugins) || [];
  for (const p of plugins) {
    if (Array.isArray(p) && p[0] === ADS_PLUGIN) {
      const v = p[1] && p[1].androidAppId;
      return typeof v === 'string' ? v.trim() : '';
    }
  }
  return '';
}

function read(env, name) {
  const v = env ? env[name] : undefined;
  return typeof v === 'string' ? v.trim() : '';
}

/**
 * Every reason the configuration is not fit for a release, as plain sentences ([] when it is).
 * `env` is the build environment (process.env); `expoConfig` the final Expo config (after the
 * ADMOB_ANDROID_APP_ID override in app.config.js).
 */
function checkReleaseConfig(env, expoConfig) {
  const problems = [];

  const appId = androidAdMobAppId(expoConfig);
  let appPublisher = null;
  if (!appId) {
    problems.push(`AdMob Android app id is missing (androidAppId of the ${ADS_PLUGIN} plugin in app.json, or ADMOB_ANDROID_APP_ID).`);
  } else {
    const m = APP_ID_RE.exec(appId);
    if (appId.includes(SAMPLE_PUBLISHER)) {
      problems.push(`AdMob Android app id ${appId} is Google's sample app id; set the real one.`);
    } else if (!m) {
      problems.push(`AdMob Android app id "${appId}" is malformed; expected ca-app-pub-<16 digits>~<10 digits>.`);
    } else {
      appPublisher = m[1];
    }
  }

  for (const name of UNIT_VARS) {
    const v = read(env, name);
    if (!v) {
      problems.push(`${name} is missing (without it the app shows Google's test ads).`);
      continue;
    }
    const m = UNIT_ID_RE.exec(v);
    if (v.includes(SAMPLE_PUBLISHER)) {
      problems.push(`${name} ${v} is a Google test/sample ad unit id; set the real one.`);
    } else if (!m) {
      problems.push(`${name} "${v}" is malformed; expected ca-app-pub-<16 digits>/<10 digits>.`);
    } else if (appPublisher && m[1] !== appPublisher) {
      problems.push(`${name} ${v} belongs to publisher ${m[1]}, but the AdMob app id belongs to ${appPublisher}.`);
    }
  }

  const key = read(env, REVENUECAT_VAR);
  if (!key) {
    problems.push(`${REVENUECAT_VAR} is missing (without it a release build cannot sell or grant Full Unlock or Pro).`);
  } else if (!/^goog_\S+$/.test(key)) {
    problems.push(`${REVENUECAT_VAR} is not a RevenueCat Google Play public SDK key (it must start with "goog_").`);
  }

  const proxy = read(env, PROXY_VAR);
  if (!proxy) {
    problems.push(`${PROXY_VAR} is missing (without it "Explain this differently" is unavailable for Pro subscribers).`);
  } else if (!isHttpsUrl(proxy)) {
    problems.push(`${PROXY_VAR} "${proxy}" is not an https URL.`);
  }

  return problems;
}

/** Throws one Error listing every problem when this is a release build; returns otherwise. */
function assertReleaseConfig(env, expoConfig) {
  if (!isReleaseBuild(env)) return;
  const problems = checkReleaseConfig(env, expoConfig);
  if (problems.length === 0) return;
  throw new Error(
    `PassLane release configuration is incomplete (${problems.length} problem${problems.length === 1 ? '' : 's'}):\n`
    + problems.map((p) => `  - ${p}`).join('\n')
    + '\nSee passlane/app/README.md "Release configuration".',
  );
}

module.exports = { checkReleaseConfig, assertReleaseConfig, isReleaseBuild, androidAdMobAppId, SAMPLE_PUBLISHER };

// CLI: resolve the config exactly as Expo does (app.json through app.config.js) and report.
if (require.main === module) {
  const path = require('path');
  const appJson = require(path.join(__dirname, '..', 'app.json'));
  const withEnv = require(path.join(__dirname, '..', 'app.config.js'));
  try {
    const config = withEnv({ config: appJson.expo });
    if (!isReleaseBuild(process.env)) {
      const problems = checkReleaseConfig(process.env, config);
      console.log('Not a release build (set PASSLANE_RELEASE=1 or EAS_BUILD_PROFILE=production to enforce).');
      if (problems.length) console.log(problems.map((p) => `  - ${p}`).join('\n'));
      process.exit(0);
    }
    console.log(`Release configuration OK: AdMob app id ${androidAdMobAppId(config)}, banner and interstitial units set, RevenueCat key set, proxy ${read(process.env, PROXY_VAR)}.`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
