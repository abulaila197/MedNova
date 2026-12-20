// The few games with their own look draw with their own fonts. Each loads them itself when it opens; a tap on the
// game in the Games list starts the same load early (Yazan 2026-12-20, loading pages removed), so they are usually
// ready by the time the game is on screen. The app start stays as light as before.
import * as Font from 'expo-font';

const FILES: Record<string, number> = {
  CabinSketch_400Regular: require('@expo-google-fonts/cabin-sketch/400Regular/CabinSketch_400Regular.ttf'),
  CabinSketch_700Bold: require('@expo-google-fonts/cabin-sketch/700Bold/CabinSketch_700Bold.ttf'),
  PatrickHand_400Regular: require('@expo-google-fonts/patrick-hand/400Regular/PatrickHand_400Regular.ttf'),
  Gabarito_800ExtraBold: require('@expo-google-fonts/gabarito/800ExtraBold/Gabarito_800ExtraBold.ttf'),
  AlegreyaSans_500Medium: require('@expo-google-fonts/alegreya-sans/500Medium/AlegreyaSans_500Medium.ttf'),
  AlegreyaSans_700Bold: require('@expo-google-fonts/alegreya-sans/700Bold/AlegreyaSans_700Bold.ttf'),
  LibreBaskerville_400Regular: require('@expo-google-fonts/libre-baskerville/400Regular/LibreBaskerville_400Regular.ttf'),
  LibreBaskerville_400Regular_Italic: require('@expo-google-fonts/libre-baskerville/400Regular_Italic/LibreBaskerville_400Regular_Italic.ttf'),
  DMSerifDisplay_400Regular: require('@expo-google-fonts/dm-serif-display/400Regular/DMSerifDisplay_400Regular.ttf'),
  Fraunces_400Regular: require('@expo-google-fonts/fraunces/400Regular/Fraunces_400Regular.ttf'),
  Fraunces_800ExtraBold: require('@expo-google-fonts/fraunces/800ExtraBold/Fraunces_800ExtraBold.ttf'),
  Caveat_700Bold: require('@expo-google-fonts/caveat/700Bold/Caveat_700Bold.ttf'),
};

/** Which game uses which of them. */
const BY_GAME: Record<string, string[]> = {
  'the-silent-artist': ['CabinSketch_400Regular', 'CabinSketch_700Bold', 'PatrickHand_400Regular'],
  'tilt-and-tell': ['Gabarito_800ExtraBold'],
  'the-wheels-of-chaos': ['AlegreyaSans_500Medium', 'AlegreyaSans_700Bold'],
  'trace-the-treatment': ['LibreBaskerville_400Regular', 'LibreBaskerville_400Regular_Italic'],
  'four-of-a-kind': ['DMSerifDisplay_400Regular'],
  'spot-the-flaw': ['Fraunces_400Regular', 'Fraunces_800ExtraBold', 'Caveat_700Bold'],
};

/** Loads any of the fonts above by name. */
export async function loadFonts(want: string[]) {
  const map = Object.fromEntries(want.filter((f) => FILES[f] && !Font.isLoaded(f)).map((f) => [f, FILES[f]]));
  if (Object.keys(map).length) await Font.loadAsync(map);
}

/** Starts loading a game's fonts early (on the tap that opens it); never waits, never fails loudly. */
export function warmGameFonts(key: string) {
  const want = BY_GAME[key];
  if (want) void loadFonts(want).catch(() => {});
}
