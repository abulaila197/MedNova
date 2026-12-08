import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/AppText';
import { Sheet } from '@/components/Sheet';
import { answerConsent, useAdConsent } from '@/lib/adConsent';
import { useTheme } from '@/state/app';
import { u } from '@/theme/scale';
import { F } from '@/theme/tokens';
import { tr } from '@/i18n';

/**
 * The ad choice (Yazan 2026-12-08): asked once where the law needs it (EU/EEA, UK, Switzerland, US), before the
 * first ad, and again from Settings > Privacy choices. Closing it counts as "Not personalised".
 */
export function AdConsentHost() {
  const t = useTheme();
  const open = useAdConsent((s) => s.open);
  return (
    <Sheet open={open} onClose={() => answerConsent('no')}>
      <Text style={[s.k, { color: t.kick }]}>{tr('ADS AND YOUR DATA')}</Text>
      <Text style={[s.h, { color: t.fg }]}>{tr('Pick how ads use your data')}</Text>
      <Text style={[s.p, { color: t.mute }]}>
        {tr('MedNova shows a short ad only when you choose to watch one for Sparks or a token. Our ad partner, Unity LevelPlay, can use your advertising ID to show ads that fit you better. Without it you still get ads, just less relevant ones. You can change this any time in Settings.')}
      </Text>
      <Pressable onPress={() => answerConsent('yes')} accessibilityRole="button" style={s.full}>
        <LinearGradient colors={[t.gradA, t.gradB]} start={{ x: 0, y: 0.4 }} end={{ x: 1, y: 0.6 }} style={s.btn}>
          <Text style={[s.btnT, { color: t.onGrad }]}>{tr('Personalised ads')}</Text>
        </LinearGradient>
      </Pressable>
      <Pressable onPress={() => answerConsent('no')} accessibilityRole="button" style={[s.full, s.btn, { borderWidth: 1, borderColor: t.panelLine }]}>
        <Text style={[s.btnT, { color: t.fg }]}>{tr('Not personalised')}</Text>
      </Pressable>
    </Sheet>
  );
}

const s = StyleSheet.create({
  k: { fontFamily: F.mono, fontSize: u(8.5), letterSpacing: u(1.7), textAlign: 'center' },
  h: { fontFamily: F.display, fontSize: u(20), lineHeight: u(25), textAlign: 'center', marginTop: u(4) },
  p: { fontFamily: F.body, fontSize: u(11.5), lineHeight: u(17), textAlign: 'center', marginTop: u(8) },
  full: { alignSelf: 'stretch', marginTop: u(12) },
  btn: { height: u(42), borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  btnT: { fontFamily: F.bodyBold, fontSize: u(13) },
});
