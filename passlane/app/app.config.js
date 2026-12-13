// Expo reads app.json first and passes it here as `config`. The only thing this file does is let
// the real AdMob app id come from the environment at build time, so the committed app.json can
// keep Google's public sample id (ca-app-pub-3940256099942544~3347511713):
//
//   ADMOB_ANDROID_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY npx eas-cli build ...
//
// (Or edit the androidAppId in app.json directly.) See README "Ads (AdMob)".
/* global process, module */
module.exports = ({ config }) => {
  const appId = (process.env.ADMOB_ANDROID_APP_ID || '').trim();
  if (!appId) return config;
  return {
    ...config,
    plugins: (config.plugins || []).map((p) =>
      Array.isArray(p) && p[0] === 'react-native-google-mobile-ads' ? [p[0], { ...p[1], androidAppId: appId }] : p),
  };
};
