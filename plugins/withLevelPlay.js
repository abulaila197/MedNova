// Local config plugin (runs at prebuild; never edit android/ or ios/ by hand).
// Rewarded ads through Unity LevelPlay (Yazan 2026-12-08, replacing AdMob). The React Native package brings the
// LevelPlay SDK itself; this adds what its guide asks the app to add:
//   Android: the Play services for the advertising ID and app set ID (the AD_ID permission comes with them).
//   iPhone: Apple's tracking question text and the SKAdNetwork IDs of LevelPlay's own network (ironSource Ads)
//   and Unity Ads.
// Unity Ads is mediated as a second network (Yazan 2026-12-08, same as Nova Rivals): its adapter + SDK on Android,
// its adapter pod on iPhone. The adapter versions must stay inside LevelPlay's supported range for SDK 9.8.
const { withAppBuildGradle, withInfoPlist, withPodfile } = require('expo/config-plugins');

const GRADLE = [
  "implementation 'com.google.android.gms:play-services-appset:16.0.2'",
  "implementation 'com.google.android.gms:play-services-ads-identifier:18.0.1'",
  "implementation 'com.unity3d.ads-mediation:unityads-adapter:5.17.0'",
  "implementation 'com.unity3d.ads:unity-ads:4.22.0'",
];
const POD = "  pod 'IronSourceUnityAdsAdapter', '5.14.0.0'";
const SKAN = ['su67r6k2v3.skadnetwork', '4dzt52r2t5.skadnetwork'];

module.exports = function withLevelPlay(config, { userTrackingUsageDescription }) {
  config = withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    const add = GRADLE.filter((l) => !g.includes(l));
    if (add.length) g = g.replace(/dependencies\s*\{/, (m) => `${m}\n    ${add.join('\n    ')}`);
    cfg.modResults.contents = g;
    return cfg;
  });
  config = withPodfile(config, (cfg) => {
    let f = cfg.modResults.contents;
    if (!f.includes('IronSourceUnityAdsAdapter')) f = f.replace(/use_expo_modules!\n/, (m) => `${m}${POD}\n`);
    cfg.modResults.contents = f;
    return cfg;
  });
  return withInfoPlist(config, (cfg) => {
    const p = cfg.modResults;
    p.NSUserTrackingUsageDescription = userTrackingUsageDescription;
    const have = new Set((p.SKAdNetworkItems ?? []).map((x) => x.SKAdNetworkIdentifier));
    p.SKAdNetworkItems = [...(p.SKAdNetworkItems ?? []), ...SKAN.filter((id) => !have.has(id)).map((id) => ({ SKAdNetworkIdentifier: id }))];
    return cfg;
  });
};
