import { Stack, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Menu } from '@/components/Menu';
import { ReportSheet } from '@/components/ReportSheet';
import { AdConsentHost } from '@/features/ads/AdConsentHost';
import { LoadingHost } from '@/features/loading/LoadingHost';
import { useLoading } from '@/features/loading/store';
import { pageCard } from '@/features/loading/snapshot';
import { closeFriendSheet, FriendSheets } from '@/features/profile/FriendSheets';
import { PickNameHost } from '@/features/profile/PickName';
import { TalkHost } from '@/match/TalkBar';
import { DailyHost } from '@/features/daily/DailyHost';
import { WelcomeHost } from '@/features/welcome/WelcomeHost';
import { HelpHost } from '@/features/welcome/HelpHost';
import { StyleHost } from '@/features/style/StyleHost';
import { RoundsHost } from '@/features/rounds/RoundsHost';
import { LevelUpHost } from '@/features/level/LevelUpHost';
import { LeaderPrizeHost } from '@/features/profile/LeaderPrizeHost';
import { CardHost } from '@/features/cards/CardHost';
import { markVisited } from '@/features/achievements/useAchievements';
import { RechargeSheet } from '@/features/sparks/RechargeSheet';
import { cancelRecharge, watchSparks } from '@/features/sparks/sparks';
import { startAds } from '@/lib/ads';
import { followPushTaps, linkPush } from '@/lib/push';
import { crashUser, screen, startStats } from '@/lib/stats';
import { useStopSoundsOnLeave } from '@/lib/sound';
import { useSession } from '@/games/shell/session';
import { useBack } from '@/lib/useBack';
import { useApp, useTheme } from '@/state/app';
import { u, useScreen } from '@/theme/scale';
import { isAr, tr } from '@/i18n';

export { CrashScreen as ErrorBoundary } from '@/components/CrashScreen';

/** The app: pages stack inside a card that the side menu pushes aside (locked "Journal index" menu). */
export default function AppLayout() {
  const t = useTheme();
  const { width } = useScreen();
  const open = useApp((s) => s.menuOpen);
  const covered = useLoading((x) => x.covered);
  const setMenu = useApp((s) => s.setMenu);
  const p = useSharedValue(0);
  useStopSoundsOnLeave();
  // Android back closes the open menu first (PB3).
  useBack(open, () => setMenu(false));
  // A sheet belongs to the page it opened on: going to another page (Android back included) closes it.
  const path = usePathname();
  const was = useRef(path);
  useEffect(() => {
    if (was.current === path) return;
    was.current = path;
    cancelRecharge();
    useApp.getState().setReport(false);
    closeFriendSheet();
  }, [path]);
  useEffect(watchSparks, []);
  // Group 2: the ads consent (EU message / iPhone tracking question) and stats start once the app has settled, and
  // a tapped notification opens its page.
  useEffect(() => {
    const later = setTimeout(() => {
      void startStats();
      void startAds();
    }, 2500);
    const off = followPushTaps();
    return () => {
      clearTimeout(later);
      off();
    };
  }, []);
  const uid = useSession((x) => x.userId);
  useEffect(() => {
    crashUser(uid);
    linkPush(uid).catch(() => {});
  }, [uid]);
  useEffect(() => screen(path), [path]);
  // "Get to Know MedNova": each page outside the games counts once.
  useEffect(() => {
    void markVisited(path);
  }, [path]);
  useEffect(() => {
    p.value = withTiming(open ? 1 : 0, { duration: 450, easing: Easing.bezier(0.3, 0.7, 0.2, 1) });
  }, [open, p]);
  // The page slides and shrinks flat (Yazan, 2026-10-10): a 3D-tilted, round-clipped page is redrawn
  // every frame on phones, which stutters and tears.
  const card = useAnimatedStyle(() => ({ transform: [{ translateX: (isAr ? -1 : 1) * width * 0.66 * p.value }, { scale: 1 - 0.2 * p.value }] }));
  const menuSt = useAnimatedStyle(() => ({ opacity: p.value > 0.001 ? 1 : 0 }));
  return (
    <View style={{ flex: 1, backgroundColor: t.sky }}>
      {/* Hidden while closed: the pages cross-fade when you move between them, and the menu behind showed through
          as a ghost in between (Yazan's video, 2026-10-27). */}
      <Animated.View style={[StyleSheet.absoluteFill, menuSt]} pointerEvents={open ? 'box-none' : 'none'}>
        <Menu />
      </Animated.View>
      <Animated.View ref={pageCard} collapsable={false} style={[s.card, { transformOrigin: 'left center' }, open && { borderRadius: u(34) }, card, covered && s.hidden]} renderToHardwareTextureAndroid={open}>
        <Stack screenOptions={{ headerShown: false, animation: 'fade', animationDuration: 220, freezeOnBlur: true, contentStyle: { backgroundColor: t.sky } }}>
          {/* Learn, Games and Community keep up while a game or another page is on top (Yazan's video 2026-11-16):
              frozen, the Games page caught up on everything at once on the way back from a game, a 0.35 s stall that
              left the fade-in 3 frames. Game pages stay frozen when hidden, so their clocks don't redraw unseen. */}
          <Stack.Screen name="(main)" options={{ freezeOnBlur: false }} />
        </Stack>
        {open ? <Pressable style={s.catch} onPress={() => setMenu(false)} accessibilityLabel={tr('Close menu')} /> : null}
      </Animated.View>
      <TalkHost />
      <LoadingHost />
      <ReportSheet />
      <FriendSheets />
      <WelcomeHost />
      <HelpHost />
      <DailyHost />
      <RechargeSheet />
      <AdConsentHost />
      <StyleHost />
      <RoundsHost />
      <LevelUpHost />
      <LeaderPrizeHost />
      <CardHost />
      <PickNameHost />
    </View>
  );
}

const s = StyleSheet.create({
  hidden: { opacity: 0 },
  card: { ...StyleSheet.absoluteFill, overflow: 'hidden', zIndex: 2, shadowColor: '#000', shadowOffset: { width: -12, height: 12 }, shadowRadius: 24, shadowOpacity: 0.1 },
  catch: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,10,25,0.04)' },
});
