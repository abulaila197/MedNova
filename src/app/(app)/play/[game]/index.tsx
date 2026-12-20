import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { ModeLanding } from '@/games/shell/ModeLanding';
import { gameDef, peekDef } from '@/games/shell/registry';
import type { GameDef } from '@/games/shell/types';

/**
 * The mode page. A game's question bank (up to 2.5 MB) is read the first time it is needed; with no loading page in
 * front any more (Yazan 2026-12-20), the page draws at once from the light Games data and reads the bank one frame
 * later, so the tap never waits on it. The mode buttons fade in when it is read.
 */
export default function Landing() {
  const { game } = useLocalSearchParams<{ game: string }>();
  const [def, setDef] = useState<GameDef | null | undefined>(() => peekDef(game));
  useEffect(() => {
    if (def !== undefined) return;
    const id = requestAnimationFrame(() => setDef(gameDef(game)));
    return () => cancelAnimationFrame(id);
  }, [def, game]);
  if (def === null) return <Redirect href="/games" />;
  // RS3: a game with its own look brings its own landing.
  const L = def?.screens?.Landing;
  if (L && def) return <L def={def} />;
  return <ModeLanding gameKey={game} def={def ?? null} />;
}
