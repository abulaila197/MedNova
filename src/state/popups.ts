import { useEffect } from 'react';
import { create } from 'zustand';

import { useWelcome } from '@/features/welcome/WelcomeHost';
import { useSession } from '@/games/shell/session';
import { useStart } from '@/state/start';

/**
 * The order of the pop-ups that come by themselves (Yazan 2026-10-21, 2026-12-02): the logo intro, then the welcome
 * tour and help pop-ups, then the daily gift, then the rest (leaderboard prize, found card, Grand Rounds chest,
 * level up), one at a time.
 * `daily` / `help` say those are on screen; `dailyFor` names the player whose daily gift is settled this session
 * (collected and closed, or nothing due), so the rest can't slip in before the gift opens; `turn` is the one of
 * the rest showing now.
 */
type Later = 'prize' | 'card' | 'rounds' | 'level';
export const usePopups = create<{ daily: boolean; help: boolean; dailyFor: string | null; turn: Later | null }>(() => ({
  daily: false,
  help: false,
  dailyFor: null,
  turn: null,
}));

/** Called by the daily gift once it is done for this player (closed, or nothing to show). */
export const settleDaily = (who: string | null) => usePopups.setState({ dailyFor: who ?? 'guest' });

/** True while `name`, which `wants` to show, has its turn: everything before it is over and no other is showing. */
export function useTurn(name: Later, wants: boolean) {
  const uid = useSession((s) => s.userId);
  const intro = useStart((s) => s.intro);
  const welcomed = useWelcome((s) => s.state === 'done');
  const clear = usePopups((s) => !intro && welcomed && !s.daily && !s.help && s.dailyFor === (uid ?? 'guest'));
  const turn = usePopups((s) => s.turn);
  const go = wants && clear;
  useEffect(() => {
    if (go && turn === null) usePopups.setState({ turn: name });
    else if (!wants && turn === name) usePopups.setState({ turn: null });
  }, [go, wants, turn, name]);
  // A leaving host gives its turn back.
  useEffect(() => () => {
    if (usePopups.getState().turn === name) usePopups.setState({ turn: null });
  }, [name]);
  return go && turn === name;
}
