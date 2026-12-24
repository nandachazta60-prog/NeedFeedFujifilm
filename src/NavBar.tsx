import { StyleSheet, Text, View } from 'react-native';
import { C, F, R } from './theme';
import { Icon, Press, type IconName } from './ui';

export type Page = 'beranda' | 'feed' | 'kolase' | 'template';
const ITEMS: [Page | 'kamera', string, IconName][] = [['beranda', 'Beranda', 'home'], ['feed', 'Feed', 'grid'], ['kamera', 'Kamera', 'camera'], ['kolase', 'Kolase', 'layout'], ['template', 'Template', 'layers']];

export function NavBar({ page, onPage, onCamera, onAdd, busy }: { page: Page; onPage: (p: Page) => void; onCamera: () => void; onAdd: () => void; busy: boolean }) {
  const item = ([id, name, icon]: (typeof ITEMS)[number]) => (
    <Press key={id} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: id === page }} onPress={() => (id === 'kamera' ? onCamera() : onPage(id))} outer={{ flex: 1 }} style={s.item}>
      <View style={[s.pill, id === page && { backgroundColor: C.mint }]}><Icon name={icon} size={20} color={id === page ? C.green : C.dim} /></View>
      <Text style={[s.text, id === page && { fontFamily: F.bold, color: C.green }]} numberOfLines={1}>{name}</Text>
    </Press>
  );
  return (
    <View style={s.bar}>
      {ITEMS.slice(0, 2).map(item)}
      <Press accessibilityLabel="Tambah" disabled={busy} onPress={onAdd} style={s.add}><Icon name="plus" size={25} color="#fff" /></Press>
      {ITEMS.slice(2).map(item)}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, marginTop: 8, marginBottom: 10, paddingHorizontal: 5, height: 76,
    backgroundColor: C.paper, borderRadius: 38, boxShadow: '0px 6px 20px rgba(23,35,29,0.10)',
  },
  item: { alignItems: 'center', gap: 2 },
  pill: { width: 46, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: F.text, fontSize: 12.5, color: C.dim },
  add: { width: 50, height: 50, borderRadius: 25, marginHorizontal: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: C.green },
});
