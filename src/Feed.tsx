import { useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, ScrollView, usePanGesture } from 'react-native-gesture-handler';
import { type Photo } from './edit';
import { PresetStrip } from './PresetStrip';
import * as storage from './storage';
import { C, F } from './theme';
import { Button, Note } from './ui';

const GAP = 2;

export function Feed({ photos, busy, message, canUndo, onAdd, onSamples, onOpen, onMove, onPresetAll, onUndo, onSchedule }: {
  photos: Photo[]; busy: string; message: string; canUndo: boolean;
  onAdd: () => void; onSamples: () => void; onOpen: (id: string) => void;
  onMove: (from: number, to: number) => void; onPresetAll: (preset: string) => void; onUndo: () => void; onSchedule?: () => void;
}) {
  const [width, setWidth] = useState(0);
  const [matching, setMatching] = useState(false);
  const [drag, setDrag] = useState<{ from: number; to: number; x: number; y: number } | null>(null);
  const live = useRef(drag);
  const tileW = (width - GAP * 2) / 3;
  const tileH = (tileW * 4) / 3; // petak profil Instagram 3:4
  const update = (d: typeof drag) => { live.current = d; setDrag(d); };

  const at = (x: number, y: number) => {
    const col = Math.min(2, Math.max(0, Math.floor(x / (tileW + GAP))));
    const row = Math.max(0, Math.floor(y / (tileH + GAP)));
    return Math.min(photos.length - 1, row * 3 + col);
  };
  const pan = usePanGesture({
    runOnJS: true, disableReanimated: true, activateAfterLongPress: 280, enabled: photos.length > 1 && !busy,
    onActivate: (e) => { const i = at(e.x, e.y); update({ from: i, to: i, x: e.x, y: e.y }); },
    onUpdate: (e) => { const d = live.current; if (d) update({ ...d, to: at(e.x, e.y), x: e.x, y: e.y }); },
    onFinalize: () => {
      const d = live.current;
      if (d && d.from !== d.to) onMove(d.from, d.to);
      update(null);
    },
  });

  // Hanya posisi yang berubah selama digeser. Mengubah urutan elemen akan memutus sentuhan.
  const slot = (i: number) => {
    if (!drag) return i;
    if (i === drag.from) return drag.to;
    if (drag.from < i && i <= drag.to) return i - 1;
    if (drag.to <= i && i < drag.from) return i + 1;
    return i;
  };
  const place = (i: number) => ({ left: (i % 3) * (tileW + GAP), top: Math.floor(i / 3) * (tileH + GAP) });

  return (
    <View style={{ flex: 1, backgroundColor: C.card }}>
      <View style={s.head}>
        <Text style={s.title} accessibilityRole="header">Feed</Text>
        <View style={{ flexDirection: 'row' }}>
          {onSchedule && <Button title="Jadwal" disabled={!!busy} onPress={onSchedule} />}
          <Button title="Tambah" kind="solid" disabled={!!busy} onPress={onAdd} />
        </View>
      </View>

      {photos.length === 0 ? (
        <View style={s.empty}>
          <View style={s.blank}>{[0, 1].map((r) => (
            <View key={r} style={s.blankRow}>{[0, 1, 2].map((i) => <View key={i} style={s.blankTile} />)}</View>
          ))}</View>
          <Note>Pilih foto atau video dari galeri. Semuanya langsung memakai warna Classic Negative, lalu bisa Anda ubah satu per satu.</Note>
          <Button title="Coba dengan foto contoh" disabled={!!busy} onPress={onSamples} />
        </View>
      ) : (
        <>
          <View style={s.tools}>
            <Button title={matching ? 'Tutup preset' : 'Samakan warna'} onPress={() => setMatching(!matching)} />
            {canUndo && <Button title="Urungkan" disabled={!!busy} onPress={onUndo} />}
          </View>
          {matching && (
            <View style={{ paddingBottom: 12 }}>
              <PresetStrip onSelect={(id) => { if (!busy) onPresetAll(id); }} />
            </View>
          )}
          <ScrollView onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            <GestureDetector gesture={pan}>
              <View style={{ height: Math.max(0, Math.ceil(photos.length / 3) * (tileH + GAP)) }}>
                {width > 0 && photos.map((p, i) => (
                  <Pressable
                    key={p.id} onPress={() => onOpen(p.id)} accessibilityRole="button"
                    accessibilityLabel={`Edit ${p.video ? 'Reels' : 'foto'} ${i + 1}`}
                    accessibilityActions={[{ name: 'increment', label: 'Pindah ke belakang' }, { name: 'decrement', label: 'Pindah ke depan' }]}
                    onAccessibilityAction={(e) => {
                      const to = i + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
                      if (to >= 0 && to < photos.length) onMove(i, to);
                    }}
                    style={{ position: 'absolute', ...place(slot(i)), width: tileW, height: tileH, opacity: drag?.from === i ? 0.3 : 1 }}
                  >
                    <Image source={{ uri: storage.uri(p.thumb) }} style={{ width: tileW, height: tileH, backgroundColor: C.line }} resizeMode="cover" />
                    {p.video && <View style={s.mark} pointerEvents="none" />}
                  </Pressable>
                ))}
                {drag && (
                  <Image
                    source={{ uri: storage.uri(photos[drag.from].thumb) }} resizeMode="cover"
                    style={[s.lifted, { width: tileW, height: tileH, left: drag.x - tileW / 2, top: drag.y - tileH / 2 }]}
                  />
                )}
              </View>
            </GestureDetector>
            {photos.length > 1 && <View style={{ padding: 16 }}><Note>Tahan lalu geser foto untuk mengubah urutan.</Note></View>}
          </ScrollView>
        </>
      )}
      {(busy || message) !== '' && (
        <View style={s.status} accessibilityLiveRegion="polite">
          {busy ? <ActivityIndicator color="#fff" /> : null}
          <Text style={s.statusText}>{busy || message}</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  title: { fontFamily: F.bold, fontSize: 34, color: C.ink },
  tools: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2, paddingBottom: 4 },
  mark: { position: 'absolute', top: 8, right: 8, borderLeftWidth: 14, borderTopWidth: 8, borderBottomWidth: 8, borderLeftColor: '#fff', borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  lifted: { position: 'absolute', pointerEvents: 'none', borderWidth: 3, borderColor: '#fff' },
  empty: { padding: 16, gap: 16, alignItems: 'flex-start' },
  blank: { gap: GAP, width: '100%' },
  blankRow: { flexDirection: 'row', gap: GAP },
  blankTile: { flex: 1, aspectRatio: 3 / 4, backgroundColor: '#C3C8C6' },
  status: { position: 'absolute', left: 16, right: 16, bottom: 16, padding: 14, gap: 10, flexDirection: 'row', backgroundColor: C.ink, borderRadius: 4 },
  statusText: { flex: 1, fontFamily: F.text, fontSize: 15, color: '#fff' },
});
