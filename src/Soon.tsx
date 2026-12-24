import { StyleSheet, Text, View } from 'react-native';
import { C, F, R } from './theme';
import { Note } from './ui';

// Menu Kolase dan Template: tempatnya sudah ada, isinya menyusul.
const PAGES = {
  kolase: { title: 'Kolase', lead: 'Beberapa foto dalam satu gambar', note: 'Susunan kolase belum tersedia. Menu ini sudah disiapkan dan akan terisi di versi berikutnya.' },
  template: { title: 'Template', lead: 'Desain siap pakai untuk feed dan Reels', note: 'Belum ada template. Menu ini sudah disiapkan dan akan terisi di versi berikutnya.' },
};
const Block = ({ color, flex = 1 }: { color: string; flex?: number }) => <View style={{ flex, backgroundColor: color, borderRadius: R.m }} />;

export function Soon({ page }: { page: keyof typeof PAGES }) {
  const { title, lead, note } = PAGES[page];
  return (
    <View style={s.screen}>
      <Text style={s.title} accessibilityRole="header">{title}</Text>
      <View style={s.middle}>
        {page === 'kolase' ? (
          <View style={s.art}>
            <Block color={C.green} flex={1.35} />
            <View style={s.column}><Block color={C.petal} /><Block color={C.sun} flex={1.5} /></View>
          </View>
        ) : (
          <View style={[s.art, { padding: 14, backgroundColor: C.paper, borderRadius: R.l }]}>
            <View style={s.column}>
              <Block color={C.petal} flex={3} />
              <View style={{ gap: 8 }}><View style={[s.line, { width: '78%' }]} /><View style={[s.line, { width: '52%' }]} /></View>
            </View>
          </View>
        )}
        <Text style={s.lead}>{lead}</Text>
        <View style={{ maxWidth: 300 }}><Text style={{ textAlign: 'center' }}><Note>{note}</Note></Text></View>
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
  line: { height: 10, borderRadius: 5, backgroundColor: C.line },
  lead: { fontFamily: F.title, fontSize: 22, lineHeight: 27, color: C.ink, textAlign: 'center' },
});
