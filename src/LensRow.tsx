import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LENSES, type LensId } from './edit';
import { C, F } from './theme';
import { Press } from './ui';

const ART: Record<string, number> = {
  polos: require('../assets/lenses/polos.png'), bintang: require('../assets/lenses/bintang.png'), prisma: require('../assets/lenses/prisma.png'),
  merah: require('../assets/lenses/merah.png'), ikan: require('../assets/lenses/ikan.png'), gradasi: require('../assets/lenses/gradasi.png'),
};

export function LensRow({ value, onChange, dark = false }: { value?: LensId; onChange: (l?: LensId) => void; dark?: boolean }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.row}>
      {[undefined, ...LENSES].map((l) => {
        const on = value === l?.id;
        return (
          <Press key={l?.id ?? 'polos'} accessibilityLabel={`Lensa ${l?.name ?? 'polos'}`} accessibilityState={{ selected: on }} onPress={() => onChange(l?.id)} style={s.item}>
            <View style={[s.ring, on && { borderColor: dark ? '#fff' : C.green }]}><Image source={ART[l?.id ?? 'polos']} style={s.art} /></View>
            {!dark && <Text style={[s.name, on && { color: C.green, fontFamily: F.bold }]}>{l?.name ?? 'Polos'}</Text>}
          </Press>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { gap: 8, paddingHorizontal: 14, alignItems: 'center' },
  item: { alignItems: 'center', gap: 4, minWidth: 48 },
  ring: { padding: 2, borderRadius: 30, borderWidth: 2, borderColor: 'transparent' },
  art: { width: 40, height: 40 },
  name: { fontFamily: F.text, fontSize: 13, color: C.dim },
});
