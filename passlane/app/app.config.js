// Expo reads app.json first and passes it here as `config`. This file does two things:
//
// 1. Lets the AdMob app id come from the environment at build time, overriding the one in
//    app.json (which carries the real PassLane id):
//
//      ADMOB_ANDROID_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY npx eas-cli build ...
//
// 2. Fails a release build (EAS profile "production", or PASSLANE_RELEASE=1) when the AdMob app
//    id, the ad unit ids or the RevenueCat key are missing, malformed or Google's sample/test ids
//    (scripts/release-config.js). Every other build, Jest, lint and the web export are unaffected.
//
// See README "Release configuration".
/* global process, module, require */
const { assertReleaseConfig } = require('./scripts/release-config');

module.exports = ({ config }) => {
  const appId = (process.env.ADMOB_ANDROID_APP_ID || '').trim();
  const out = !appId ? config : {
    ...config,
    plugins: (config.plugins || []).map((p) =>
      Array.isArray(p) && p[0] === 'react-native-google-mobile-ads' ? [p[0], { ...p[1], androidAppId: appId }] : p),
  };
  assertReleaseConfig(process.env, out);
  return out;
};
