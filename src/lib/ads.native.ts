// Rewarded ads on phones through Unity LevelPlay (Yazan 2026-12-08; AdMob before). The web stand-in is ads.ts; keep
// the exports the same.
// Rewards are paid by the server only: LevelPlay calls our levelplay-ssv function (a signed server-to-server
// callback) when an ad is watched to the end, and the phone then asks the server whether its reward (by nonce)
// arrived. A phone can't pay itself by calling an RPC.
import { Platform } from 'react-native';
import { ATTrackingManager, ATTStatus, LevelPlay, LevelPlayInitRequest, LevelPlayPrivacySettings, LevelPlayRewardedAd } from 'unity-levelplay-mediation';

import { askConsent, consentRegion, savedConsent } from './adConsent';

export type AdKind = 'sparks' | 'store';
export type AdResult = { earned: boolean; nonce: string };

export const ADS_ON = true;

// LevelPlay (Yazan's Unity account, 2026-12-08): one app per platform, one Rewarded ad unit each. Which ad it was
// (Sparks or Shop) travels to the server as a custom parameter, so both share the unit.
const APP_KEY = Platform.OS === 'ios' ? '2a5898705' : '2a5894d7d';
const UNIT = Platform.OS === 'ios' ? 'q3csu104syrj0c5a' : 'dhrfegdfxrc97bxp';
/** The custom server parameters key LevelPlay sends back to the callback as custom_<name> (SDK 8.11+). */
const SERVER_PARAMS = 'LevelPlay_Rewarded_Server_Params';

let started: Promise<void> | null = null;
/** LevelPlay's last error, shown to admins under "No ad" so a failure can be read on the phone (Yazan 2026-12-08). */
let lastError = '';
export const lastAdError = () => lastError;
const fail = (step: string, e?: unknown) => {
  const x = e as { errorCode?: number; errorMessage?: string; message?: string } | undefined;
  lastError = `${step}${x?.errorCode != null ? ` ${x.errorCode}` : ''}: ${x?.errorMessage ?? x?.message ?? String(e ?? '')}`.slice(0, 200);
};
let ready: Promise<boolean> | null = null;

/** Letters and digits only, so it survives any id rules on LevelPlay's side. */
const nonceOf = () => `ad${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

/** Passes the player's answer to LevelPlay. Outside the GDPR / US areas no choice is needed. */
async function applyConsent() {
  const region = consentRegion();
  if (!region) return;
  const c = (await savedConsent()) ?? 'no';
  if (region === 'gdpr') await LevelPlayPrivacySettings.setGDPRConsent(c === 'yes').catch(() => {});
  else await LevelPlayPrivacySettings.setCCPA(c !== 'yes').catch(() => {}); // CCPA true = "do not sell"
}

/** At app start: passes a saved answer on to LevelPlay. Nothing is asked here; questions wait for the first ad. */
export function startAds(): Promise<void> {
  started ??= (async () => {
    await LevelPlayPrivacySettings.setCOPPA(false).catch(() => {}); // 16+ app, not for children
    await applyConsent().catch(() => {});
  })();
  return started;
}

/**
 * Before the first ad (the player tapped Watch): our choice sheet where the law needs it, then Apple's tracking
 * question. Asking then, not at launch, keeps the intro, welcome and daily gift order clean (Yazan 2026-12-02).
 */
async function askOnce() {
  try {
    if (consentRegion() && !(await savedConsent())) await askConsent();
    // Apple's question only when the player didn't already say no to personalised ads.
    if (Platform.OS === 'ios' && (await savedConsent()) !== 'no') {
      const st = await ATTrackingManager.getTrackingAuthorizationStatus();
      if (st === ATTStatus.NotDetermined) await ATTrackingManager.requestTrackingAuthorization();
    }
  } catch {
    // A failed question never stops the ad: it just goes without personalisation.
  }
  await applyConsent().catch(() => {});
}

/** Whether LevelPlay was started with its test screen allowed (admin "Ad test", Yazan 2026-12-14). */
let suiteOn = false;

/** Starts the LevelPlay SDK once (after consent). False when it couldn't. */
function initOnce(userId: string): Promise<boolean> {
  ready ??= new Promise<boolean>((resolve) => {
    void LevelPlay.init(LevelPlayInitRequest.builder(APP_KEY).withUserId(userId).build(), {
      onInitSuccess: () => resolve(true),
      onInitFailed: (e) => {
        fail('init', e);
        ready = null; // try again next time
        resolve(false);
      },
    }).catch((e) => {
      fail('init call', e);
      ready = null;
      resolve(false);
    });
  });
  return ready;
}

/** Loads and shows one rewarded ad. Rejects with 'no_ad' when none could load. */
export async function showRewarded(kind: AdKind, userId: string): Promise<AdResult> {
  await startAds();
  await askOnce();
  if (!(await initOnce(userId))) throw new Error('no_ad');
  const nonce = nonceOf();
  // Who gets paid, for which ad: read by levelplay-ssv from custom_uid / custom_kind / custom_nonce.
  await LevelPlay.setDynamicUserId(userId).catch(() => {});
  lastError = '';
  try {
    await LevelPlay.setMetaData(SERVER_PARAMS, [`uid=${userId}`, `kind=${kind}`, `nonce=${nonce}`]);
  } catch (e) {
    fail('server params', e);
    throw new Error('no_ad');
  }
  const ad = new LevelPlayRewardedAd(UNIT);
  return new Promise<AdResult>((resolve, reject) => {
    let earned = false;
    let shown = false;
    let over = false;
    const done = (fn: () => void) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      void ad.remove().catch(() => {});
      fn();
    };
    // An ad that doesn't load within 15 s counts as none.
    const timer = setTimeout(() => {
      if (!shown) done(() => (fail('load timeout 15 s'), reject(new Error('no_ad'))));
    }, 15000);
    ad.setListener({
      onAdLoaded: () => {
        if (over) return;
        shown = true;
        clearTimeout(timer);
        ad.showAd().catch((e) => done(() => (fail('show call', e), reject(new Error('no_ad')))));
      },
      onAdLoadFailed: (e) => done(() => (fail('load', e), reject(new Error('no_ad')))),
      onAdInfoChanged: () => {},
      onAdDisplayed: () => {},
      onAdDisplayFailed: (e) => done(() => (fail('display', e), reject(new Error('no_ad')))),
      onAdClicked: () => {},
      onAdRewarded: () => {
        earned = true;
      },
      onAdClosed: () => done(() => resolve({ earned, nonce })),
    });
    ad.loadAd().catch((e) => done(() => (fail('load call', e), reject(new Error('no_ad')))));
  });
}

/**
 * Admin only (Yazan 2026-12-14, ads gave 509 no fill): opens LevelPlay's own test screen, which lists each ad
 * network's state on this phone and loads a test ad from each. LevelPlay allows it only when switched on before the
 * SDK starts, so after an ad was tried in this run the app must be reopened first. Returns a note, or '' when shown.
 */
export async function openAdTestSuite(userId: string): Promise<string> {
  if (ready && !suiteOn) return 'Close the app fully, reopen it, and tap Ad test before trying any ad.';
  try {
    if (!ready) {
      await LevelPlay.setMetaData('is_test_suite', ['enable']);
      suiteOn = true;
    }
    await startAds();
    if (!(await initOnce(userId))) return `Could not start ads (${lastError})`;
    await LevelPlay.launchTestSuite();
    return '';
  } catch (e) {
    return `Ad test failed: ${(e as { message?: string })?.message ?? String(e)}`;
  }
}

/** Whether this player must be offered 'Privacy choices' (EU/EEA, UK, Switzerland, US). */
export async function privacyChoicesNeeded(): Promise<boolean> {
  return consentRegion() !== null;
}

/** Opens the ad choice again so the player can change it. */
export async function openPrivacyChoices(): Promise<void> {
  await askConsent();
  await applyConsent();
}
