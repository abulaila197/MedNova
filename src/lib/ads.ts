// Rewarded ads (Group 2, Yazan 2026-11-07). The web preview has no ads: this file is the stand-in there; phones load
// ads.native.ts. Both files keep the same exports.

/** What an ad pays: 'sparks' = +25 Sparks (Recharge, 5 a day), 'store' = 1 token (Nova Store, 10 a day). */
export type AdKind = 'sparks' | 'store';
/** earned: watched to the end. nonce: the id the server's reward row carries (it arrives from LevelPlay's server call, not the phone). */
export type AdResult = { earned: boolean; nonce: string };

/** True where real ads can show (phones only). */
export const ADS_ON = false;

/** The last ad error (phones only). */
export const lastAdError = () => '';

/** Consent first (EU message, then Apple's tracking question), then the ads SDK. Safe to call more than once. */
export async function startAds(): Promise<void> {}

/** Loads and shows one rewarded ad. Rejects with 'no_ad' when none could load. */
export async function showRewarded(_kind: AdKind, _userId: string): Promise<AdResult> {
  throw new Error('no_ad');
}

/** Admin only: LevelPlay's test screen (phones only). */
export async function openAdTestSuite(_userId: string): Promise<string> {
  return 'Ad test works on phones only.';
}

/** Whether this player must be offered the 'Privacy choices' form (EU and some US states). */
export async function privacyChoicesNeeded(): Promise<boolean> {
  return false;
}

/** Opens the ad choice again so the player can change it. */
export async function openPrivacyChoices(): Promise<void> {}
