import { StyleSheet, Text, View } from 'react-native';
import { C, F, R } from './theme';
import { Note } from './ui';

const Block = ({ color, flex = 1 }: { color: string; flex?: number }) => <View style={{ flex, backgroundColor: color, borderRadius: R.m }} />;

/** Menu Kolase: tempatnya sudah ada, isinya menyusul. */
export function Soon() {
  return (
    <View style={s.screen}>
      <Text style={s.title} accessibilityRole="header">Kolase</Text>
      <View style={s.middle}>
        <View style={s.art}>
          <Block color={C.green} flex={1.35} />
          <View style={s.column}><Block color={C.petal} /><Block color={C.sun} flex={1.5} /></View>
        </View>
        <Text style={s.lead}>Beberapa foto dalam satu gambar</Text>
        <View style={{ maxWidth: 300 }}><Text style={{ textAlign: 'center' }}><Note>Susunan kolase belum tersedia. Menu ini sudah disiapkan dan akan terisi di versi berikutnya.</Note></Text></View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  title: { fontFamily: F.title, fontSize: 36, color: C.ink },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  art: { width: 168, height: 210, flexDirection: 'row', gap: 8, marginBottom: 14 },
  column: { flex: 1, gap: 10 },
  lead: { fontFamily: F.title, fontSize: 22, lineHeight: 27, color: C.ink, textAlign: 'center' },
});
