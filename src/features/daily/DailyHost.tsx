import { isOnline } from '@/lib/net';
import { noticeFail } from '@/components/Notice';
import { queueClaim } from '@/lib/claims';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { localDay } from '@/games/engine/gate';
import { defaultKV } from '@/games/engine/storage';
import { useSession } from '@/games/shell/session';
import { copyOf, keepCopy } from '@/lib/copies';
import { supabase } from '@/lib/supabase';
import { refreshWallet } from '@/lib/sync';
import { useBack } from '@/lib/useBack';
import { settleDaily, usePopups } from '@/state/popups';
import { useStart } from '@/state/start';

import { useWelcome } from '../welcome/WelcomeHost';
import { DailyPopup } from './DailyPopup';
import { CALENDAR_DAYS, dayPrize } from './prizes';
import { tr } from '@/i18n';

type Status = { next_day: number; last_date: string | null };

const kv = defaultKV();
const GUEST_SEEN = 'daily:guest_seen';

type Open = { day: number; collected: boolean };

/**
 * The daily reward button on the Games page (Yazan 2026-10-26): `ask` bumps to open the pop-up on demand; `ready`
 * says today's reward is still waiting (its badge).
 */
export const useDaily = create<{ ask: number; ready: boolean }>(() => ({ ask: 0, ready: false }));
export const openDaily = () => useDaily.setState((x) => ({ ask: x.ask + 1 }));

/**
 * Shows the daily pop-up on the first Games page visit of the player's day, once the intro is over.
 * Signed in: the server says where the calendar is and pays the claim. Guests see it once a day, locked (DL4).
 */
export function DailyHost() {
  const path = usePathname();
  const intro = useStart((s) => s.intro);
  const userId = useSession((s) => s.userId);
  const known = useSession((s) => s.known);
  // The welcome tour comes first on the very first open (Yazan, 2026-10-13).
  const welcomed = useWelcome((s) => s.state === 'done');
  const [open, setOpen] = useState<Open | null>(null);
  const checked = useRef<string | null>(null); // `${user}:${date}` already looked at
  const [busy, setBusy] = useState(false);
  const claiming = useRef(false);
  // Looks again when the app comes back to the front and at the phone's midnight, so a Games page left open
  // over midnight still gets the new day's pop-up (AP12a).
  const [wake, setWake] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setWake((n) => n + 1));
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5).getTime() - now.getTime();
    const id = setTimeout(() => setWake((n) => n + 1), midnight);
    return () => {
      sub.remove();
      clearTimeout(id);
    };
  }, [wake]);

  useEffect(() => {
    if (!known || intro || !welcomed || path !== '/games') return;
    const today = localDay();
    const key = `${userId ?? 'guest'}:${today}`;
    if (checked.current === key) return;
    checked.current = key;
    void (async () => {
      if (!userId) {
        if ((await kv.get<string>(GUEST_SEEN).catch(() => null)) === today) return settleDaily(null);
        await kv.set(GUEST_SEEN, today).catch(() => {});
        setOpen({ day: 1, collected: false });
        return;
      }
      const { data, error: e } = await supabase.rpc('daily_status');
      if (e || !data) {
        // Offline (2026-11-16): today's reward can be collected offline too, so the saved calendar opens it.
        const copy = await copyOf<Status>('daily', userId);
        if (!copy || copy.v.last_date === today) {
          if (checked.current === key) checked.current = null; // try again on the next visit
          return settleDaily(userId); // nothing to show now: the pop-ups after it go ahead
        }
        useDaily.setState({ ready: true });
        setOpen({ day: copy.v.next_day, collected: false });
        return;
      }
      const st = data as Status;
      void keepCopy('daily', userId, st);
      useDaily.setState({ ready: st.last_date !== today });
      if (st.last_date === today) return settleDaily(userId);
      setOpen({ day: st.next_day, collected: false });
    })();
  }, [known, intro, welcomed, path, userId, wake]);

  // The button: opens the pop-up any time; today's reward can be collected only if it wasn't yet.
  const ask = useDaily((x) => x.ask);
  const asking = useRef(false);
  useEffect(() => {
    if (!ask || asking.current) return; // taps while it opens are ignored (item 6, 2026-11-16)
    asking.current = true;
    void (async () => {
      try {
        if (!userId) return setOpen({ day: 1, collected: false });
        // Item 6 (Yazan 2026-11-16): the button needed several presses because the pop-up waited for the server
        // with no sign of the tap. It now opens at once from the saved copy, Collect waits (busy) until the server
        // answers, and the calendar is corrected if the server says otherwise.
        const copy = await copyOf<Status>('daily', userId);
        const show = (st: Status) => {
          const done = st.last_date === localDay();
          useDaily.setState({ ready: !done });
          // Already collected: show the dose taken today (the calendar has moved on to the next one).
          setOpen({ day: done ? (st.next_day > 1 ? st.next_day - 1 : CALENDAR_DAYS) : st.next_day, collected: done });
        };
        if (copy) show(copy.v);
        else setOpen({ day: 1, collected: false });
        setBusy(true);
        const { data, error: e } = await supabase.rpc('daily_status');
        setBusy(false);
        if (e || !data) {
          // Offline: the calendar stays on the saved copy, and collecting works offline (2026-11-16).
          if (!copy) noticeFail(tr('Could not reach MedNova. Check your connection and try again.'));
          return;
        }
        const st = data as Status;
        void keepCopy('daily', userId, st);
        show(st);
      } finally {
        asking.current = false;
      }
    })();
  }, [ask, userId]);

  // The pop-ups after it wait while this one is up, and go ahead once it closes.
  const shown = useRef(false);
  useEffect(() => {
    usePopups.setState({ daily: !!open });
    if (open) shown.current = true;
    else if (shown.current) {
      shown.current = false;
      settleDaily(userId);
    }
  }, [open, userId]);

  // Android back closes the pop-up (PB3).
  useBack(!!open, () => setOpen(null));
  if (!open) return null;

  const collect = async () => {
    if (claiming.current) return; // a double tap claims once (AP10a)
    if (!userId) return;
    if (!isOnline()) {
      // Offline (Yazan 2026-11-16): collected now, checked by the server when the internet is back.
      claiming.current = true;
      const date = localDay();
      await queueClaim(userId, { id: `daily:${date}`, kind: 'daily', date, tokens: dayPrize(open.day) }).catch(() => {});
      claiming.current = false;
      setOpen({ day: open.day, collected: true });
      useDaily.setState({ ready: false });
      void keepCopy<Status>('daily', userId, { next_day: open.day >= CALENDAR_DAYS ? 1 : open.day + 1, last_date: date });
      return;
    }
    claiming.current = true;
    setBusy(true);
    const { data, error: e } = await supabase.rpc('daily_claim', {
      local_date: localDay(),
    });
    setBusy(false);
    claiming.current = false;
    const r = data as { ok: boolean; day?: number; why?: string } | null;
    if (e || !r) return noticeFail(tr('Could not reach MedNova. Check your connection and try again.'));
    if (!r.ok)
      return noticeFail(r.why === 'done' ? tr('You\'ve already grabbed today\'s reward.') : tr('Your phone\'s date looks off, so today\'s reward can\'t be given. Check your date settings.'));
    setOpen({ day: r.day ?? open.day, collected: true });
    useDaily.setState({ ready: false });
    const day = r.day ?? open.day;
    if (userId) void keepCopy<Status>('daily', userId, { next_day: day >= CALENDAR_DAYS ? 1 : day + 1, last_date: localDay() });
    if (userId) refreshWallet(userId).catch(() => {}); // brings the new tokens down to the wallet
  };

  return (
    <DailyPopup
      day={open.day}
      collected={open.collected}
      signedIn={!!userId}
      busy={busy}
      onCollect={collect}
      onSignIn={() => {
        setOpen(null);
        router.navigate('/auth');
      }}
      onClose={() => setOpen(null)}
    />
  );
}
