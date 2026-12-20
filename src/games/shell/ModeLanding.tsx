import { useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Text } from '@/components/AppText';

import { Back } from '@/components/Back';
import { Sheet } from '@/components/Sheet';
import { FeatherArt } from '@/components/FeatherArt';
import { GAMES } from '@/data/games';
import { GAME_MODES } from '@/features/challenges/ChallengeSheets';
import { navTo } from '@/lib/nav';
import { useTheme } from '@/state/app';
import { IS_COLUMN, u } from '@/theme/scale';
import { F } from '@/theme/tokens';
import { tapped } from '@/lib/sound';

import type { Mode } from '../engine/types';
import type { GameDef } from './types';
import { BACKDROP } from './backdrops';
import { useLanding } from './useShellPages';
import { Body, Btn, GameScreen, Ghost, HELPER, Kick, Title } from './ui';
import { isAr, tr } from '@/i18n';

export const MODE_NAME: Record<Mode, string> = { solo: tr('Solo'), offline: tr('Pass the phone'), bots: tr('Vs rivals'), online: tr('Online Multiplayer') };

/** Solid MedNova cyan, the app's main-button look (Yazan 2026-12-20, option B). */
const CYAN = ['#8fe0ff', '#6fd6ff', '#5cc9f5'] as const;
const ON_CYAN = '#0b0b26';
/** Challenge a friend keeps the outlined cyan of the in-game helper buttons (option A). */
const OUTLINE = HELPER.cyan;

type ModeInfo = GameDef['modes'][number];
/** A saved game's pop-up: its mode, and Continue or New game. */
type Saved = { mode: Mode; label: string; resume: () => void; fresh: () => void };

/**
 * The mode page (Yazan 2026-12-20, like the Nova Rivals home buttons): the game's title over its art, then one big cyan
 * button per way to play with only its name and the ?. The ? opens How to play in a pop-up; a saved game asks
 * Continue or New game in a pop-up.
 * The title and art come from the light Games data and draw at once; `def` (the game with its question bank) may come
 * a frame later, and the buttons fade in then.
 */
export function ModeLanding({ gameKey, def }: { gameKey: string; def: GameDef | null }) {
  const t = useTheme();
  const g = GAMES.find((x) => x.key === gameKey)!;
  const [how, setHow] = useState<ModeInfo | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  // Fade the buttons in only when they arrive after the page is already up.
  const [late] = useState(!def);
  const art = BACKDROP[gameKey];
  return (
    <GameScreen
      top={
        // The game's art as a quiet backdrop behind the title (Yazan 2026-10-14), dissolving into the page.
        art ? (
          <FeatherArt
            source={art.photo}
            position={art.fo}
            opacity={0.34}
            // #12: on a centred column the art also fades at its sides, so no box edge shows beside the page.
            edges={IS_COLUMN ? { bottom: 0.2, left: 0.12, right: 0.12 } : { bottom: 0.2 }}
            style={s.art}
          />
        ) : null
      }
      layer={
        <>
          <Sheet open={!!how} onClose={() => setHow(null)}>
            {how ? (
              <View style={{ gap: u(8) }}>
                <Text style={[s.sheetT, { color: t.white }]}>{MODE_NAME[how.mode]}</Text>
                <HowTo m={how} />
              </View>
            ) : null}
          </Sheet>
          <Sheet open={!!saved} onClose={() => setSaved(null)}>
            {saved ? (
              <View style={{ gap: u(10) }}>
                <Text style={[s.sheetT, { color: t.white }]}>{MODE_NAME[saved.mode]}</Text>
                <Body>{tr('You have a saved game.')}</Body>
                <Btn label={saved.label} onPress={() => { setSaved(null); saved.resume(); }} />
                <Ghost label={tr('New game')} onPress={() => { setSaved(null); saved.fresh(); }} />
              </View>
            ) : null}
          </Sheet>
        </>
      }>
      <Back label={tr('Games')} fallback="/games" exact />
      <View style={s.head}>
        <Kick>{tr('Choose how to play')}</Kick>
        <Title lead={g.lead} em={g.em} />
        <Body>{g.desc}</Body>
      </View>
      {def ? (
        <Animated.View entering={late ? FadeIn.duration(160) : undefined}>
          <Modes def={def} onHow={setHow} onSaved={setSaved} />
        </Animated.View>
      ) : null}
    </GameScreen>
  );
}

/** The guest's free plays and the mode buttons: everything that needs the game itself. */
function Modes({ def, onHow, onSaved }: { def: GameDef; onHow: (m: ModeInfo) => void; onSaved: (x: Saved) => void }) {
  const t = useTheme();
  const { resume, go, resumePlay, resumeLabel, note } = useLanding(def);
  const challenge = GAME_MODES.some((x) => x.key === def.key);
  // A guest's free plays are the same for every mode, so they show once, above the buttons.
  const free = note(def.modes[0]?.mode ?? 'solo');
  const pick = (mode: Mode) => {
    const bm = resume[mode];
    if (!bm) return go(mode);
    onSaved({ mode, label: resumeLabel(bm), resume: () => resumePlay(bm), fresh: () => go(mode) });
  };
  return (
    <View style={s.list}>
      {free ? (
        <View style={[s.free, { borderColor: t.panelLine }]}>
          <Text style={[s.freeT, { color: t.mute }]} numberOfLines={1}>{free}</Text>
        </View>
      ) : null}
      {def.modes.map((m) => (
        <Pressable key={m.mode} onPress={tapped(() => pick(m.mode))} accessibilityRole="button" accessibilityLabel={MODE_NAME[m.mode]} style={({ pressed }) => [s.btn, pressed && s.pressed]}>
          <LinearGradient colors={CYAN} start={{ x: 0, y: 0.4 }} end={{ x: 1, y: 0.6 }} style={s.fillBtn}>
            <Text style={[s.btnT, { color: ON_CYAN }]} numberOfLines={1}>{MODE_NAME[m.mode]}</Text>
          </LinearGradient>
          <Pressable onPress={tapped(() => onHow(m))} hitSlop={u(10)} style={[s.q, { borderColor: 'rgba(11,11,38,0.45)' }]} accessibilityRole="button" accessibilityLabel={tr('How to play')}>
            <Text style={[s.qT, { color: ON_CYAN }]}>?</Text>
          </Pressable>
        </Pressable>
      ))}
      {challenge ? (
        <Pressable onPress={tapped(() => navTo('/friends'))} accessibilityRole="button" accessibilityLabel={tr('Challenge a friend')} style={({ pressed }) => [s.btn, s.outline, { backgroundColor: OUTLINE.bg, borderColor: OUTLINE.line }, pressed && s.pressed]}>
          <Text style={[s.btnT, { color: OUTLINE.fg }]} numberOfLines={1}>{tr('Challenge a friend')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A mode's blurb and steps, in its How to play pop-up. */
function HowTo({ m }: { m: GameDef['modes'][number] }) {
  const t = useTheme();
  return (
    <View style={{ gap: u(6) }}>
      <Body>{m.blurb}</Body>
      {m.howTo.map((step, i) => (
        <View key={i} style={s.step}>
          <Text style={[s.num, { color: t.dim }]}>{i + 1}</Text>
          <Body style={{ flex: 1 }}>{step}</Body>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  head: { gap: u(6), marginBottom: u(10) },
  list: { gap: u(14) },
  btn: { height: u(54), borderRadius: u(14), overflow: 'hidden', justifyContent: 'center' },
  fillBtn: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: u(48) },
  outline: { borderWidth: 1, alignItems: 'center', paddingHorizontal: u(48) },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.92 },
  // The mode names in the heading face (Yazan 2026-12-20: another font than the body bold).
  // Arabic words run bigger in their face: smaller there (Yazan 2026-12-20).
  btnT: isAr ? { fontFamily: F.display, fontSize: u(14), lineHeight: u(20) } : { fontFamily: F.display, fontSize: u(18), lineHeight: u(22) },
  q: { position: 'absolute', end: u(12), width: u(26), height: u(26), borderRadius: u(13), borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  qT: { fontFamily: F.display, fontSize: u(14), lineHeight: u(17) },
  sheetT: { fontFamily: F.display, fontSize: u(20), lineHeight: u(24) },
  // The art fills the whole page behind the buttons (Yazan 2026-11-22), fading only at the very bottom.
  art: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  free: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingVertical: u(2), paddingHorizontal: u(8), marginTop: -u(6) },
  freeT: { fontFamily: F.bodySemi, fontSize: u(9) },
  step: { flexDirection: 'row', gap: u(8) },
  num: { fontFamily: F.mono, fontSize: u(10), lineHeight: u(17), width: u(10) },
});
