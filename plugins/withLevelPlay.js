// Local config plugin (runs at prebuild; never edit android/ or ios/ by hand).
// Rewarded ads through Unity LevelPlay (Yazan 2026-12-08, replacing AdMob). The React Native package
// (unity-levelplay-mediation 9.5.0) brings the LevelPlay SDK 9.8 itself; this adds what its guide asks the app to add:
//   Android: the Play services for the advertising ID and app set ID (the AD_ID permission comes with them).
//   iPhone: Apple's tracking question text and the SKAdNetwork IDs of every network we mediate.
// Mediated networks (each = adapter on Android + adapter pod on iPhone; the adapters bring their network's SDK):
//   Unity Ads (2026-12-08), Liftoff Monetize = "Vungle" adapters and Mintegral (2026-12-20, ironSource Ads ends
//   Dec 31 2026). Versions = latest on Maven Central / CocoaPods on 2026-12-20, all made for LevelPlay 9.x.
//   Mintegral's Android SDK lives in its own Maven repo (added to the project's repositories below, asked only
//   for Mintegral's own com.mbridge packages so every other download stays on Google/Maven Central).
// skan.json = Liftoff + Mintegral + Unity published lists merged (ironSource su67r6k2v3 included), 2026-12-20.
const { withAppBuildGradle, withProjectBuildGradle, withInfoPlist, withPodfile } = require('expo/config-plugins');
const SKAN = require('./skan.json');

const GRADLE = [
  "implementation 'com.google.android.gms:play-services-appset:16.0.2'",
  "implementation 'com.google.android.gms:play-services-ads-identifier:18.0.1'",
  "implementation 'com.unity3d.ads-mediation:unityads-adapter:5.17.0'", // brings Unity Ads 4.22.0
  "implementation 'com.unity3d.ads-mediation:vungle-adapter:5.19.0'", // Liftoff, brings Vungle 7.8.1
  "implementation 'com.unity3d.ads-mediation:mintegral-adapter:5.26.0'", // brings Mintegral 17.2.31
];
const MINTEGRAL_REPO = 'https://dl-maven-android.mintegral.com/repository/mbridge_android_sdk_oversea';
const PODS = [
  ['IronSourceUnityAdsAdapter', '5.14.0.0'], // UnityAds 4.22.0
  ['IronSourceVungleAdapter', '5.17.0.0'], // Liftoff, VungleAds 7.8.0
  ['IronSourceMintegralAdapter', '5.23.0.0'], // MintegralAdSDK 8.1.9
];

module.exports = function withLevelPlay(config, { userTrackingUsageDescription }) {
  config = withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    const add = GRADLE.filter((l) => !g.includes(l));
    if (add.length) g = g.replace(/dependencies\s*\{/, (m) => `${m}\n    ${add.join('\n    ')}`);
    cfg.modResults.contents = g;
    return cfg;
  });
  config = withProjectBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    if (!g.includes(MINTEGRAL_REPO)) {
      g = g.replace(/allprojects\s*\{\s*repositories\s*\{/, (m) => `${m}\n    maven { url '${MINTEGRAL_REPO}'; content { includeGroupByRegex 'com\\\\.mbridge.*' } }`);
    }
    cfg.modResults.contents = g;
    return cfg;
  });
  config = withPodfile(config, (cfg) => {
    let f = cfg.modResults.contents;
    const add = PODS.filter(([name]) => !f.includes(`'${name}'`)).map(([n, v]) => `  pod '${n}', '${v}'`);
    if (add.length) f = f.replace(/use_expo_modules!\n/, (m) => `${m}${add.join('\n')}\n`);
    cfg.modResults.contents = f;
    return cfg;
  });
  return withInfoPlist(config, (cfg) => {
    const p = cfg.modResults;
    p.NSUserTrackingUsageDescription = userTrackingUsageDescription;
    const have = new Set((p.SKAdNetworkItems ?? []).map((x) => x.SKAdNetworkIdentifier.toLowerCase()));
    p.SKAdNetworkItems = [...(p.SKAdNetworkItems ?? []), ...SKAN.filter((id) => !have.has(id)).map((id) => ({ SKAdNetworkIdentifier: id }))];
    return cfg;
  });
};
