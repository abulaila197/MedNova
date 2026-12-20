import { PARKED_KEYS } from '../../data/games';
import type { GameDef } from './types';

/*
 * Games that run on the shared engine. Each game's definition pulls in its whole question bank
 * (about 3 MB of data across the ten), so a game is only loaded the first time it is asked for,
 * not when the app starts: when its mode page opens.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const LOAD: Record<string, () => GameDef> = {
  'the-diagnostic-pursuit': () => require('../diagnostic/def').diagnosticPursuit,
  'nova-medicordle': () => require('../medicordle/def').novaMedicordle,
  'the-streak-master': () => require('../streak/def').streakMaster,
  'the-riddler': () => require('../riddler/def').riddler,
  'the-silent-artist': () => require('../silent/def').silentArtist,
  'case-files-unsolved': () => require('../casefiles/def').caseFiles,
  'nova-crossword': () => require('../crossword/def').novaCrossword,
  'the-wheels-of-chaos': () => require('../wheels/def').wheelsOfChaos,
  imposter: () => require('../imposter/def').imposter,
  'tilt-and-tell': () => require('../tilt/def').tiltAndTell,
  'four-of-a-kind': () => require('../fok/def').fourOfAKind,
  'spot-the-flaw': () => require('../stf/def').spotTheFlaw,
  'trace-the-treatment': () => require('../ttt/def').traceTheTreatment,
  'who-am-i': () => require('../whoami/def').whoAmI,
  'put-in-order': () => require('../order/def').putInOrder,
};

const loaded = new Map<string, GameDef>();

/**
 * The game's definition only if it is already read: undefined while its question bank is still unread, null for a
 * parked or unknown game. Lets a page draw at once and read the bank a frame later (Yazan 2026-12-20, no loading
 * page in front of the mode page any more).
 */
export function peekDef(key: string): GameDef | null | undefined {
  if (PARKED_KEYS.includes(key) || !LOAD[key]) return null;
  return loaded.get(key);
}

/** A parked game (taken off the Games page, Yazan 2026-11-04) has no pages: its links fall back to the Games page. */
export function gameDef(key: string): GameDef | null {
  if (PARKED_KEYS.includes(key)) return null;
  const hit = loaded.get(key);
  if (hit) return hit;
  const load = LOAD[key];
  if (!load) return null;
  const def = load();
  loaded.set(key, def);
  return def;
}
