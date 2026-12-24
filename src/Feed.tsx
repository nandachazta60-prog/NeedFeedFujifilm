import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, ScrollView, usePanGesture } from 'react-native-gesture-handler';
import { FRAMES, newFrame, type Frame, type Photo } from './edit';
import { PRESETS, presetById } from './presets';
import { PresetStrip } from './PresetStrip';
import * as storage from './storage';
import { C, F } from './theme';
import { Button, Chip, Confirm, Icon, IconButton, Note, type IconName } from './ui';

const GAP = 2;

export function Feed({ photos, busy, message, canUndo, onAdd, onSamples, onOpen, onMove, onPresetAll, onFrameAll, onDelete, onUndo, onSchedule }: {
  photos: Photo[]; busy: string; message: string; canUndo: boolean;
  onAdd: () => void; onSamples: () => void; onOpen: (id: string) => void;
  onMove: (from: number, to: number) => void; onPresetAll: (preset: string) => void; onFrameAll: (frame?: Frame) => void; onDelete: (ids: string[]) => void;
  onUndo: () => void; onSchedule?: () => void;
}) {
  const [width, setWidth] = useState(0);
  const [matching, setMatching] = useState<'warna' | 'bingkai' | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number; x: number; y: number } | null>(null);
  const live = useRef(drag);
  const [picked, setPicked] = useState<string[] | null>(null); // mode pilih untuk menghapus
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!picked && !matching) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setPicked(null); setMatching(null); return true; });
    return () => sub.remove();
  }, [!picked, !matching]);
  const tileW = (width - GAP * 2) / 3;
  const tileH = (tileW * 4) / 3; // petak profil Instagram 3:4
  const update = (d: typeof drag) => { live.current = d; setDrag(d); };

  const at = (x: number, y: number) => {
    const col = Math.min(2, Math.max(0, Math.floor(x / (tileW + GAP))));
    const row = Math.max(0, Math.floor(y / (tileH + GAP)));
    return Math.min(photos.length - 1, row * 3 + col);
  };
  const pan = usePanGesture({
    runOnJS: true, disableReanimated: true, activateAfterLongPress: 280, enabled: photos.length > 1 && !busy && !picked,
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

  const reels = photos.filter((p) => p.video).length;
  const stills = photos.length - reels;
  const count = [stills && `${stills} foto`, reels && `${reels} Reels`].filter(Boolean).join(' dan ');
  const toggle = (id: string) => setPicked((v) => (v!.includes(id) ? v!.filter((x) => x !== id) : [...v!, id]));
  const all = picked?.length === photos.length;

  return (
    <View style={{ flex: 1, backgroundColor: C.card }}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.title} accessibilityRole="header">{picked ? `${picked.length} dipilih` : 'Feed'}</Text>
          <Text style={s.count}>{picked ? 'Ketuk foto yang ingin dihapus' : count || 'Belum ada foto'}</Text>
        </View>
        {picked ? <Button title="Batal" color="#fff" onPress={() => setPicked(null)} />
          : photos.length > 0 && <Button title="Pilih" icon="check-square" color="#fff" disabled={!!busy} onPress={() => { setMatching(null); setPicked([]); }} />}
      </View>
      {/* Satu ruas per foto, memakai warna kotak presetnya, jadi terlihat apakah feed sudah senada. */}
      <View style={s.band}>
        {(photos.length ? photos.map((p) => ({ id: p.id, label: presetById(p.edit.preset).label })) : PRESETS.slice(1)).map(({ id, label }) => (
          <View key={id} style={{ flex: 1, backgroundColor: label[0] }}><View style={{ height: 4, backgroundColor: label[1] }} /></View>
        ))}
      </View>

      {photos.length === 0 ? (
        <View style={s.empty}>
          <View style={s.blank}>{[0, 1].map((r) => (
            <View key={r} style={s.blankRow}>{[0, 1, 2].map((i) => <View key={i} style={s.blankTile} />)}</View>
          ))}</View>
          <Text style={s.lead}>Pilih foto atau video, lalu beri warna film.</Text>
          <Note>Semuanya langsung memakai Classic Negative. Setelah itu Anda bisa mengganti preset, bingkai, dan urutannya.</Note>
          <Button title="Coba dengan foto contoh" kind="outline" disabled={!!busy} onPress={onSamples} />
        </View>
      ) : (
        <>
          <ScrollView onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            <GestureDetector gesture={pan}>
              <View style={{ height: Math.max(0, Math.ceil(photos.length / 3) * (tileH + GAP)) }}>
                {width > 0 && photos.map((p, i) => (
                  <Pressable
                    key={p.id} onPress={() => (picked ? toggle(p.id) : onOpen(p.id))} accessibilityRole={picked ? 'checkbox' : 'button'}
                    accessibilityState={picked ? { checked: picked.includes(p.id) } : undefined}
                    accessibilityLabel={`${picked ? 'Pilih' : 'Edit'} ${p.video ? 'Reels' : 'foto'} ${i + 1}`}
                    accessibilityActions={[{ name: 'increment', label: 'Pindah ke belakang' }, { name: 'decrement', label: 'Pindah ke depan' }]}
                    onAccessibilityAction={(e) => {
                      const to = i + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
                      if (to >= 0 && to < photos.length) onMove(i, to);
                    }}
                    style={{ position: 'absolute', ...place(slot(i)), width: tileW, height: tileH, opacity: drag?.from === i ? 0.3 : 1 }}
                  >
                    <Image source={{ uri: storage.uri(p.thumb) }} style={{ width: tileW, height: tileH, backgroundColor: C.line }} resizeMode="cover" />
                    {p.video && <View style={s.mark} pointerEvents="none"><Icon name="play" size={13} color="#fff" /></View>}
                    {picked && (
                      <View style={[s.pick, picked.includes(p.id) && s.picked]} pointerEvents="none">
                        <View style={[s.tick, picked.includes(p.id) && { backgroundColor: C.green }]}>
                          {picked.includes(p.id) && <Icon name="check" size={16} color="#fff" />}
                        </View>
                      </View>
                    )}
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
            {photos.length > 1 && !picked && <View style={{ padding: 16 }}><Note>Tahan lalu geser foto untuk mengubah urutan.</Note></View>}
          </ScrollView>
        </>
      )}
      {matching && (
        <View style={s.match}>
          <View style={s.matchHead}>
            <Chip title="Warna" active={matching === 'warna'} onPress={() => setMatching('warna')} />
            <Chip title="Bingkai" active={matching === 'bingkai'} onPress={() => setMatching('bingkai')} />
            <View style={{ flex: 1 }} />
            {canUndo && <Button title="Urungkan" icon="rotate-ccw" disabled={!!busy} onPress={onUndo} />}
            <IconButton icon="x" label="Tutup" onPress={() => setMatching(null)} />
          </View>
          {matching === 'warna' ? <PresetStrip onSelect={(id) => { if (!busy) onPresetAll(id); }} /> : (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.frames}>
                <Button title="Tanpa bingkai" kind="outline" disabled={!!busy} onPress={() => onFrameAll(undefined)} />
                {FRAMES.map((f) => <Button key={f.id} title={f.name} kind="outline" disabled={!!busy} onPress={() => onFrameAll(newFrame(f.id))} />)}
              </ScrollView>
              <View style={{ paddingHorizontal: 16 }}><Note>Berlaku untuk semua foto. Reels tidak ikut berubah.</Note></View>
            </>
          )}
        </View>
      )}
      <View>
      {(busy || message) !== '' && (
        <View style={s.status} accessibilityLiveRegion="polite">
          {busy ? <ActivityIndicator color="#fff" /> : null}
          <Text style={s.statusText}>{busy || message}</Text>
        </View>
      )}
        {picked ? (
          <View style={s.bar}>
            <Button title={all ? 'Batal pilih semua' : 'Pilih semua'} onPress={() => setPicked(all ? [] : photos.map((p) => p.id))} />
            <Button title="Hapus" kind="dangerSolid" icon="trash-2" disabled={!picked.length} onPress={() => setAsking(true)} />
          </View>
        ) : (
          <View style={s.bar}>
            <Tool icon="droplet" title="Samakan" disabled={!!busy || !photos.length} on={!!matching} onPress={() => setMatching(matching ? null : 'warna')} />
            <Button title="Tambah" kind="solid" icon="plus" disabled={!!busy} onPress={onAdd} />
            {onSchedule ? <Tool icon="calendar" title="Jadwal" disabled={!!busy} onPress={onSchedule} /> : <View style={s.tool} />}
          </View>
        )}
      </View>
      <Confirm
        open={asking} title={`Hapus ${picked?.length ?? 0} item dari feed?`} note="Foto dan video asli di galeri HP tidak ikut terhapus."
        action="Hapus" onCancel={() => setAsking(false)}
        onConfirm={() => { setAsking(false); onDelete(picked!); setPicked(null); }}
      />
    </View>
  );
}

const Tool = ({ icon, title, onPress, disabled, on }: { icon: IconName; title: string; onPress: () => void; disabled?: boolean; on?: boolean }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.tool, (pressed || disabled) && { opacity: 0.45 }]}>
    <Icon name={icon} size={21} color={on ? C.green : C.ink} />
    <Text style={[s.toolText, on && { color: C.green }]}>{title}</Text>
  </Pressable>
);

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 16, paddingRight: 6, paddingTop: 10, paddingBottom: 14, backgroundColor: C.green },
  title: { fontFamily: F.title, fontSize: 40, lineHeight: 44, letterSpacing: -1, color: '#fff' },
  count: { fontFamily: F.text, fontSize: 15, color: C.leaf },
  band: { flexDirection: 'row', height: 10, backgroundColor: C.green },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, minHeight: 66, backgroundColor: C.paper },
  tool: { width: 88, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 },
  toolText: { fontFamily: F.text, fontSize: 13, color: C.ink },
  match: { backgroundColor: C.paper, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.card },
  matchHead: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingTop: 8 },
  frames: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  mark: { position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, paddingLeft: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20,32,27,0.7)' },
  pick: { ...StyleSheet.absoluteFill, padding: 6, borderWidth: 4, borderColor: 'transparent' },
  picked: { borderColor: C.green, backgroundColor: 'rgba(0,105,63,0.22)' },
  tick: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#fff', backgroundColor: 'rgba(20,32,27,0.35)', alignItems: 'center', justifyContent: 'center' },
  lifted: { position: 'absolute', pointerEvents: 'none', borderWidth: 3, borderColor: '#fff' },
  empty: { flex: 1, padding: 16, gap: 12, alignItems: 'flex-start' },
  lead: { fontFamily: F.title, fontSize: 24, lineHeight: 28, letterSpacing: -0.4, color: C.ink, marginTop: 8 },
  blank: { gap: GAP, width: '100%' },
  blankRow: { flexDirection: 'row', gap: GAP },
  blankTile: { flex: 1, aspectRatio: 3 / 4, backgroundColor: '#C6CBC9' },
  status: { position: 'absolute', left: 12, right: 12, bottom: '100%', marginBottom: 10, padding: 14, gap: 10, flexDirection: 'row', backgroundColor: C.ink, borderRadius: 4 },
  statusText: { flex: 1, fontFamily: F.text, fontSize: 15, color: '#fff' },
});
