import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CAMERAS } from './cameras';
import { type Photo } from './edit';
import { Logo } from './Logo';
import * as storage from './storage';
import { C, F, R } from './theme';
import { Button, Icon, Note, Press } from './ui';

export function Home({ photos, busy, onAdd, onSamples, onOpen, onFeed, onCamera, onSchedule }: {
  photos: Photo[]; busy: boolean; onAdd: () => void; onSamples: () => void; onOpen: (id: string) => void; onFeed: () => void; onCamera: (id: string) => void; onSchedule?: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={s.body}>
      <View style={s.brand}><Logo size={34} /></View>

      <View style={{ gap: 10 }}>
        <Text style={[s.title, { paddingLeft: 4 }]} accessibilityRole="header">Kamera klasik</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={s.cams}>
          {CAMERAS.map((c) => (
            <Press key={c.id} accessibilityLabel={`Potret dengan ${c.name}`} disabled={busy} onPress={() => onCamera(c.id)} style={s.cam}>
              <Image source={c.art} style={s.camArt} resizeMode="contain" />
              <Text style={s.camName} numberOfLines={1}>{c.name}</Text>
            </Press>
          ))}
        </ScrollView>
      </View>

      {photos.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.title}>Belum ada foto</Text>
          <Note>Ambil dari galeri, atau coba dulu dengan foto contoh.</Note>
          <Button title="Tambah foto atau video" icon="plus" kind="solid" disabled={busy} onPress={onAdd} />
          <Button title="Coba dengan foto contoh" kind="soft" disabled={busy} onPress={onSamples} />
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <View style={s.row}>
            <Text style={s.title} accessibilityRole="header">Lanjut mengedit</Text>
            <Button title="Lihat feed" color={C.green} onPress={onFeed} />
          </View>
          <View style={s.grid}>
            {photos.slice(0, 6).map((p, i) => (
              <Press key={p.id} accessibilityLabel={`Buka ${p.video ? 'Reels' : 'foto'} ${i + 1}`} disabled={busy} onPress={() => onOpen(p.id)} outer={{ width: '31.4%' }}>
                <Image source={{ uri: storage.uri(p.thumb) }} style={s.shot} resizeMode="cover" />
                {p.video && <View style={s.mark}><Icon name="play" size={13} color="#fff" /></View>}
              </Press>
            ))}
          </View>
        </View>
      )}

      {onSchedule && (
        <Press accessibilityLabel="Jadwal posting" onPress={onSchedule} style={s.link}>
          <View style={s.linkIcon}><Icon name="calendar" size={20} color={C.green} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.linkTitle}>Jadwal posting</Text>
            <Note>Atur waktu tayang ke Instagram</Note>
          </View>
          <Icon name="chevron-right" size={20} color={C.dim} />
        </Press>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  body: { padding: 16, paddingTop: 10, gap: 18 },
  brand: { height: 76, marginHorizontal: -4, borderRadius: 38, paddingLeft: 26, justifyContent: 'center', alignItems: 'flex-start', backgroundColor: C.green }, // seukuran bilah bawah
  cams: { gap: 10, paddingHorizontal: 16 },
  cam: { width: 116, paddingTop: 10, paddingBottom: 12, alignItems: 'center', borderRadius: 24, backgroundColor: C.paper },
  camArt: { width: 92, height: 80 },
  camName: { fontFamily: F.bold, fontSize: 14, color: C.ink },
  title: { fontFamily: F.title, fontSize: 22, color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 4 },
  empty: { alignItems: 'flex-start', gap: 10, paddingHorizontal: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2.9%', rowGap: 10 },
  shot: { width: '100%', aspectRatio: 3 / 4, borderRadius: R.m, backgroundColor: C.line },
  mark: { position: 'absolute', top: 8, right: 8, width: 26, height: 26, borderRadius: 13, paddingLeft: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(23,35,29,0.65)' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 24, backgroundColor: C.paper },
  linkIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: C.mint },
  linkTitle: { fontFamily: F.bold, fontSize: 17, color: C.ink },
});
