import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { create } from 'zustand';

import { Text } from '@/components/AppText';
import { Fade } from '@/components/Fade';
import { Sheet } from '@/components/Sheet';
import { type Game } from '@/data/games';
import { warmGameFonts } from '@/lib/gameFonts';
import { navTo } from '@/lib/nav';
import { sfx } from '@/lib/sound';
import { useTheme } from '@/state/app';
import { u } from '@/theme/scale';
import { F } from '@/theme/tokens';

import { LISTED, useGamesFocus } from './focus';
import { knowOf, openKnowSheet, openTagSheet, tagOf } from './GameTag';
import { SHOT } from './shots';
import { isAr, tr } from '@/i18n';

/** The biggest a game's name gets on its tile, and roughly how wide a letter is for its size. */
const NAME_MAX = u(14);
const NAME_EM = isAr ? 0.5 : 0.55;
/** Height of a tag and of the ? on the tile's top edge. */
const TAG_H = u(10.2);

const alpha = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

const useInfo = create<{ j: number | null }>(() => ({ j: null }));

/**
 * Opening a game (Yazan 2026-12-20): straight to its mode page, no loading page. The few games with their own fonts
 * start loading them on the tap; the Games list remembers the game so "Back to games" returns to its row.
 */
export function openGame(key: string, j: number) {
  useGamesFocus.setState((st) => ({ j, n: st.n + 1 }));
  warmGameFonts(key);
  navTo(`/play/${key}`);
}

function Ask({ j }: { j: number }) {
  const t = useTheme();
  const g = LISTED[j];
  return (
    <Pressable
      onPress={() => {
        void sfx('tap');
        useInfo.setState({ j });
      }}
      hitSlop={u(8)}
      style={[s.ask, { borderColor: alpha(t.accent, 0.55) }]}
      accessibilityRole="button"
      accessibilityLabel={tr('What is {lead} {em}?', { lead: g.lead, em: g.em })}>
      <Text style={[s.askT, { color: t.accent }]}>?</Text>
    </Pressable>
  );
}

/**
 * The game's two tags hung on the tile's top edge like price tags, side by side from the start corner (Yazan
 * 2026-12-21; the ? hangs at the other corner, the same height): filled in the tag's own colour, white words, one
 * line each. Tap one for what it means.
 */
function Tags({ game, inline }: { game: string; inline?: boolean }) {
  const tag = tagOf(game);
  const know = knowOf(game);
  const one = (look: { label: string; color: string } | null, open: () => void) =>
    look ? (
      <Pressable onPress={open} hitSlop={u(4)} style={[s.tag, { backgroundColor: look.color }]} accessibilityRole="button" accessibilityLabel={tr('{label}: what this means', { label: look.label })}>
        <Text style={s.tagT} numberOfLines={1}>{look.label}</Text>
      </Pressable>
    ) : null;
  return (
    <View style={inline ? s.sheetTags : s.tagRow}>
      {one(tag, () => openTagSheet(game))}
      {one(know, () => openKnowSheet(game))}
    </View>
  );
}

/** One game (Yazan 2026-12-20, the Nova Rivals Games page look): a real screen from the game, its name on one line and the ?. */
export function Tile({ g, j }: { g: Game; j: number }) {
  const t = useTheme();
  const go = () => {
    void sfx('tap');
    openGame(g.key, j);
  };
  const [down, setDown] = useState(false);
  // The name stays on one line at the largest size that fits (Yazan 2026-12-20, bigger 2026-12-21 with the whole
  // width now that the ? hangs on the top edge): sized from the room and the name's length. Not adjustsFontSizeToFit: with a lineHeight it can draw blank on Android, and it measures twice.
  const [room, setRoom] = useState(0);
  const chars = `${g.lead ? `${g.lead} ` : ''}${g.em}`.length;
  const size = room ? Math.min(NAME_MAX, room / (chars * NAME_EM)) : NAME_MAX;
  return (
    <Pressable onPress={go} onPressIn={() => setDown(true)} onPressOut={() => setDown(false)} accessibilityRole="button" accessibilityLabel={tr('Play {lead} {em}', { lead: g.lead, em: g.em })}
      style={[s.tile, { backgroundColor: t.panel, borderColor: down ? t.accent : t.panelLine, transform: [{ scale: down ? 0.98 : 1 }] }]}>
      <View style={s.shot}>
        <Image source={SHOT[g.key]} style={s.fill} contentFit="cover" transition={0} cachePolicy="memory-disk" accessible={false} />
      </View>
      <View style={s.nameRow}>
        <Text onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={[s.name, { color: t.white, fontSize: size, lineHeight: size * 1.3 }]} numberOfLines={1}>
          {g.lead ? `${g.lead} ` : ''}
          <Text style={{ color: t.accent, fontFamily: F.displayItalic }}>{g.em}</Text>
        </Text>
      </View>
      <Tags game={g.key} />
      <Ask j={j} />
    </Pressable>
  );
}

/** The tiles in rows of `cols` (2 on a phone, 3 on a tablet); an odd last game sits alone at the start. */
export function TileGrid({ cols, onRow }: { cols: number; onRow?: (r: number, y: number) => void }) {
  return (
    <View style={s.grid}>
      {Array.from({ length: Math.ceil(LISTED.length / cols) }, (_, r) => (
        <View key={r} style={s.row} onLayout={onRow ? (e) => onRow(r, e.nativeEvent.layout.y) : undefined}>
          {Array.from({ length: cols }, (_, c) => {
            const j = r * cols + c;
            const g = LISTED[j];
            return <View key={c} style={s.cell}>{g ? <Tile g={g} j={j} /> : null}</View>;
          })}
        </View>
      ))}
    </View>
  );
}

/** The phone's Games list: two tiles a row. "Back to games" scrolls to the row of the game just played. */
export function GameList({ top }: { top: number }) {
  const list = useRef<ScrollView>(null);
  const focus = useGamesFocus((f) => f.n);
  const rows = useRef<number[]>([]);
  const onRow = useCallback((r: number, y: number) => { rows.current[r] = y; }, []);
  useEffect(() => {
    const r = Math.floor(Math.max(0, useGamesFocus.getState().j) / 2);
    list.current?.scrollTo({ y: Math.max(0, (rows.current[r] ?? 0) - u(8)), animated: false });
  }, [focus]);
  return (
    // veil, not a mask (2026-11-15, lag): a mask over the scrolling list redraws every tile through an extra layer.
    <Fade veil stops={[[0, 0], [0.04, 1], [0.9, 1], [1, 0]]} style={[s.list, { top }]}>
      <ScrollView ref={list} style={s.fill} contentContainerStyle={s.inC} showsVerticalScrollIndicator={false}>
        <TileGrid cols={2} onRow={onRow} />
      </ScrollView>
    </Fade>
  );
}

/** The ? pop-up: what the game is, its tag, and Play. */
export function GameInfoSheet() {
  const t = useTheme();
  const j = useInfo((x) => x.j);
  const g = j == null ? null : LISTED[j];
  const close = () => useInfo.setState({ j: null });
  return (
    <Sheet open={!!g} onClose={close}>
      {g ? (
        <View style={s.body}>
          <Text style={[s.sheetT, { color: t.white }]}>
            {g.lead ? `${g.lead} ` : ''}
            <Text style={{ color: t.accent, fontFamily: F.displayItalic }}>{g.em}</Text>
          </Text>
          <View style={s.sheetTags}><Tags game={g.key} inline /></View>
          {/* What the game is, in plain words; the per-mode steps are on the mode page's ? (Yazan 2026-11-22). */}
          <Text style={[s.p, { color: t.soft }]}>{g.about ?? g.desc}</Text>
          <Pressable
            onPress={() => {
              close();
              openGame(g.key, j!);
            }}
            accessibilityRole="button"
            style={s.playTap}>
            <LinearGradient colors={[t.gradA, t.gradB]} start={{ x: 0, y: 0.41 }} end={{ x: 1, y: 0.59 }} style={s.play}>
              <Text style={[s.playT, { color: t.onGrad }]}>{tr('Play')}</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  list: { position: 'absolute', start: 0, end: 0, bottom: 0 },
  fill: { flex: 1, width: '100%', height: '100%' },
  inC: { paddingHorizontal: u(12), paddingTop: u(10), paddingBottom: u(40) },
  grid: { gap: u(13) },
  row: { flexDirection: 'row', gap: u(8) },
  cell: { flex: 1, minWidth: 0 },
  // Room on top for the tags, which sit flush with the box's top edge (Yazan 2026-12-20), above the picture.
  tile: { borderWidth: 1.5, borderRadius: u(11), padding: u(4), paddingTop: u(14.5) },
  shot: { aspectRatio: 540 / 481, borderRadius: u(7), overflow: 'hidden', backgroundColor: '#0b1331' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: u(4), paddingTop: u(5), paddingBottom: u(1), paddingHorizontal: u(2) },
  name: { flex: 1, fontFamily: F.display, textAlign: 'center' },
  // Tags side by side on the top edge, leaving the end corner for the ?.
  tagRow: { position: 'absolute', top: -1.5, start: u(6), end: u(6) + TAG_H + u(3), flexDirection: 'row', gap: u(3), overflow: 'hidden' },
  tag: { flexShrink: 1, height: TAG_H, justifyContent: 'center', borderRadius: u(4), paddingHorizontal: u(4) },
  sheetTags: { flexDirection: 'row', gap: u(6) },
  tagT: { fontFamily: F.bodyBold, fontSize: u(5.4), lineHeight: u(7), letterSpacing: u(0.2), textTransform: 'uppercase', color: '#ffffff', textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1.5 },
  // The ? hangs on the top edge at the end corner: a circle no taller than the tags (Yazan 2026-12-21).
  ask: { position: 'absolute', top: -1.5, end: u(6), width: TAG_H, height: TAG_H, borderRadius: TAG_H / 2, borderWidth: 1, backgroundColor: 'rgba(8,16,41,0.9)', alignItems: 'center', justifyContent: 'center' },
  askT: { fontFamily: F.display, fontSize: u(7), lineHeight: u(9) },
  body: { gap: u(8), paddingTop: u(2) },
  sheetT: { fontFamily: F.display, fontSize: u(21), lineHeight: u(25) },
  p: { fontFamily: F.body, fontSize: u(12), lineHeight: u(17) },
  playTap: { marginTop: u(6), height: u(42), borderRadius: u(21), overflow: 'hidden' },
  play: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  playT: { fontFamily: F.display, fontSize: u(15), lineHeight: u(19) },
});
