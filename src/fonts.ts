import { AbrilFatface_400Regular } from '@expo-google-fonts/abril-fatface/400Regular';
import { Anton_400Regular } from '@expo-google-fonts/anton/400Regular';
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue/400Regular';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { CormorantGaramond_700Bold_Italic } from '@expo-google-fonts/cormorant-garamond/700Bold_Italic';
import { DancingScript_700Bold } from '@expo-google-fonts/dancing-script/700Bold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Lobster_400Regular } from '@expo-google-fonts/lobster/400Regular';
import { Montserrat_500Medium } from '@expo-google-fonts/montserrat/500Medium';
import { Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat/800ExtraBold';
import { Oswald_600SemiBold } from '@expo-google-fonts/oswald/600SemiBold';
import { Pacifico_400Regular } from '@expo-google-fonts/pacifico/400Regular';
import { PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker/400Regular';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display/700Bold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite/400Regular';

/** Huruf untuk teks di foto dan video. Yang pertama adalah bawaan, supaya foto lama tidak berubah. */
export const FONTS: { id: string; name: string; file: number }[] = [
  { id: 'Archivo_700Bold', name: 'Archivo', file: Archivo_700Bold },
  { id: 'Montserrat_800ExtraBold', name: 'Montserrat', file: Montserrat_800ExtraBold },
  { id: 'Montserrat_500Medium', name: 'Montserrat tipis', file: Montserrat_500Medium },
  { id: 'Poppins_700Bold', name: 'Poppins', file: Poppins_700Bold },
  { id: 'Gabarito_700Bold', name: 'Gabarito', file: Gabarito_700Bold },
  { id: 'BebasNeue_400Regular', name: 'Bebas Neue', file: BebasNeue_400Regular },
  { id: 'Oswald_600SemiBold', name: 'Oswald', file: Oswald_600SemiBold },
  { id: 'Anton_400Regular', name: 'Anton', file: Anton_400Regular },
  { id: 'PlayfairDisplay_700Bold', name: 'Playfair', file: PlayfairDisplay_700Bold },
  { id: 'AbrilFatface_400Regular', name: 'Abril Fatface', file: AbrilFatface_400Regular },
  { id: 'CormorantGaramond_700Bold_Italic', name: 'Cormorant', file: CormorantGaramond_700Bold_Italic },
  { id: 'Lobster_400Regular', name: 'Lobster', file: Lobster_400Regular },
  { id: 'Pacifico_400Regular', name: 'Pacifico', file: Pacifico_400Regular },
  { id: 'DancingScript_700Bold', name: 'Dancing Script', file: DancingScript_700Bold },
  { id: 'Caveat_700Bold', name: 'Caveat', file: Caveat_700Bold },
  { id: 'PermanentMarker_400Regular', name: 'Spidol', file: PermanentMarker_400Regular },
  { id: 'SpecialElite_400Regular', name: 'Mesin tik', file: SpecialElite_400Regular },
];
export const FONT_FILES = Object.fromEntries(FONTS.map((f) => [f.id, f.file]));
