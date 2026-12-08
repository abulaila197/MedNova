// Ad consent (Yazan 2026-12-08, with the move to Unity LevelPlay). Google's consent form came with the AdMob SDK;
// LevelPlay has none, so MedNova asks itself, only where the law needs a choice: the EU/EEA, the UK and
// Switzerland (GDPR) and the US (state privacy laws). The answer is kept on the phone and passed to LevelPlay
// before every ad. Everywhere else ads run as before, and Settings says so.
import { getLocales } from 'expo-localization';
import { create } from 'zustand';

import { defaultKV } from '@/games/engine/storage';

const kv = defaultKV();
const KEY = 'ads:consent';

const GDPR = new Set(
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' '),
);

/** 'gdpr' / 'us' where a choice is needed, null elsewhere. Read from the phone's region setting. */
export function consentRegion(): 'gdpr' | 'us' | null {
  const r = (getLocales()[0]?.regionCode ?? '').toUpperCase();
  if (GDPR.has(r)) return 'gdpr';
  if (r === 'US') return 'us';
  return null;
}

/** yes = personalised ads OK; no = only non-personalised. */
export type Consent = 'yes' | 'no';

/** The sheet's state: `open` while it waits for an answer, and the answer itself. */
export const useAdConsent = create<{ open: boolean; answer: Consent | null }>(() => ({ open: false, answer: null }));

let waiters: ((c: Consent) => void)[] = [];

/** The saved answer, or null when none was given yet. */
export async function savedConsent(): Promise<Consent | null> {
  const v = await kv.get<Consent>(KEY).catch(() => null);
  if (v === 'yes' || v === 'no') useAdConsent.setState({ answer: v });
  return v === 'yes' || v === 'no' ? v : null;
}

/** Opens the choice sheet and waits for the answer (closing it without choosing counts as no). */
export function askConsent(): Promise<Consent> {
  useAdConsent.setState({ open: true });
  return new Promise((res) => waiters.push(res));
}

/** Called by the sheet. */
export function answerConsent(c: Consent) {
  void kv.set(KEY, c).catch(() => {});
  useAdConsent.setState({ open: false, answer: c });
  const w = waiters;
  waiters = [];
  w.forEach((f) => f(c));
}
