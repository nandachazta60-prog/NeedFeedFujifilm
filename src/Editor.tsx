import Slider from '@react-native-community/slider';
import { Canvas, Picture, createPicture, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { canShare, download, saveToGallery, share } from './deliver';
import { ADJUSTMENTS, ASPECTS, clamp, newEdit, ratioOf, type AdjustId, type Edit, type Photo } from './edit';
import { PresetStrip } from './PresetStrip';
import { presetById } from './presets';
import { cover, decode, drawEdit, renderJpeg, shrink } from './render';
import * as storage from './storage';
import { C, F } from './theme';
import { Button, Chip, Note } from './ui';

type Tab = 'preset' | 'atur' | 'potong';
const TABS: [Tab, string][] = [['preset', 'Preset'], ['atur', 'Atur'], ['potong', 'Potong']];

export function Editor({ photo, onDone, onDelete }: {
  photo: Photo; onDone: (edit: Edit) => void; onDelete: () => void;
}) {
  const [edit, setEdit] = useState(photo.edit);
  const [image, setImage] = useState<SkImage>();
  const [tab, setTab] = useState<Tab>('preset');
  const [adjust, setAdjust] = useState<AdjustId>('exposure');
  const [comparing, setComparing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [result, setResult] = useState('');
  const [area, setArea] = useState({ w: 0, h: 0 });

  useEffect(() => {
    let live = true;
    storage.read(photo.src)
      .then((b) => { const img = shrink(decode(b), 1400); if (live) setImage(img); })
      .catch((e: Error) => { if (live) setMessage(e.message); });
    return () => { live = false; };
  }, [photo.src]);

  // Tombol kembali Android menyimpan perubahan, sama seperti Selesai.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onDone(edit); return true; });
    return () => sub.remove();
  });

  const ratio = ratioOf(edit.aspect);
  const w = Math.floor(Math.min(area.w, area.h * ratio));
  const h = Math.floor(w / ratio);

  const picture = useMemo(() => {
    if (!image || w < 1) return null;
    const shown = comparing ? { ...edit, preset: 'original', adjust: newEdit().adjust } : edit;
    return createPicture((canvas) => drawEdit(canvas, image, shown, 0, 0, w, h), { width: w, height: h });
  }, [image, edit, comparing, w, h]);

  const start = useRef({ cx: 0.5, cy: 0.5 });
  const pan = usePanGesture({
    runOnJS: true, disableReanimated: true, enabled: tab === 'potong',
    onActivate: () => { start.current = { cx: edit.cx, cy: edit.cy }; },
    onUpdate: (e) => {
      if (!image) return;
      const { spareX, spareY } = cover(image, edit, w, h);
      setEdit((v) => ({
        ...v,
        cx: spareX > 1 ? clamp(start.current.cx - e.translationX / spareX, 0, 1) : v.cx,
        cy: spareY > 1 ? clamp(start.current.cy - e.translationY / spareY, 0, 1) : v.cy,
      }));
    },
  });

  const output = async (send: (jpeg: string) => Promise<string | void>) => {
    setBusy(true); setMessage('');
    await new Promise((r) => setTimeout(r, 30)); // beri waktu indikator tampil
    try {
      const full = decode(await storage.read(photo.src));
      setMessage((await send(renderJpeg(full, edit, 2160, 95))) || '');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Foto gagal diproses');
    }
    setBusy(false);
  };
  const save = () => output(async (jpeg) => {
    if (Platform.OS === 'web') { setResult(`data:image/jpeg;base64,${jpeg}`); return; }
    return saveToGallery(jpeg);
  });

  const preset = presetById(edit.preset);
  const current = ADJUSTMENTS.find((a) => a.id === adjust)!;
  const setValue = (v: number) => setEdit((e) => ({ ...e, adjust: { ...e.adjust, [adjust]: Math.round(v) } }));

  if (result) {
    return (
      <View style={s.screen}>
        <View style={s.bar}><Button title="Tutup" onPress={() => { setResult(''); setMessage(''); }} />
          <Button title="Unduh" kind="solid" onPress={() => { download(result).then(setMessage); }} /></View>
        <Image source={{ uri: result }} style={{ flex: 1 }} resizeMode="contain" accessibilityLabel="Hasil akhir" />
        <View style={{ padding: 16 }}><Note>{message || 'Tekan Unduh, atau tekan lama foto untuk menyimpannya.'}</Note></View>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <View style={s.bar}>
        <Button title="Selesai" onPress={() => onDone(edit)} />
        <View style={{ flexDirection: 'row' }}>
          {canShare && <Button title="Bagikan" disabled={busy || !image} onPress={() => output(share)} />}
          <Button title={busy ? 'Memproses' : 'Simpan foto'} kind="solid" disabled={busy || !image} onPress={save} />
        </View>
      </View>

      <View style={s.stage} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {picture ? (
          <GestureDetector gesture={pan}>
            <Pressable
              style={{ width: w, height: h }} accessibilityLabel="Foto. Tahan untuk melihat versi asli."
              onPressIn={() => tab !== 'potong' && setComparing(true)} onPressOut={() => setComparing(false)}
            >
              <Canvas style={{ width: w, height: h }} pointerEvents="none"><Picture picture={picture} /></Canvas>
            </Pressable>
          </GestureDetector>
        ) : !message && <ActivityIndicator color={C.ink} />}
      </View>
      <Text style={s.message} accessibilityLiveRegion="polite" numberOfLines={2}>
        {message || (comparing ? 'Foto asli' : tab === 'potong' ? 'Geser foto untuk mengatur posisi' : 'Tahan foto untuk melihat aslinya')}
      </Text>

      <View style={s.panel}>
        {tab === 'preset' && (
          <>
            <PresetStrip image={image} edit={edit} selected={edit.preset} onSelect={(id) => setEdit((e) => ({ ...e, preset: id }))} />
            <View style={s.sliderRow}>
              <View style={s.sliderHead}><Note>{preset.note}</Note><Text style={s.value}>{edit.strength}%</Text></View>
              <Slide label="Kekuatan preset" min={0} max={100} value={edit.strength} disabled={edit.preset === 'original'}
                onChange={(v) => setEdit((e) => ({ ...e, strength: Math.round(v) }))} />
            </View>
          </>
        )}
        {tab === 'atur' && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
              {ADJUSTMENTS.map((a) => (
                <Chip key={a.id} title={a.name} sub={String(edit.adjust[a.id])} active={a.id === adjust} onPress={() => setAdjust(a.id)} />
              ))}
            </ScrollView>
            <View style={s.sliderRow}>
              <Slide key={adjust} label={current.name} min={current.min} max={100} value={edit.adjust[adjust]} onChange={setValue} />
              <View style={s.sliderHead}>
                <Button title={`Nolkan ${current.name}`} disabled={!edit.adjust[adjust]} onPress={() => setValue(0)} />
                <Button title="Nolkan semua" onPress={() => setEdit((e) => ({ ...e, adjust: newEdit().adjust }))} />
              </View>
            </View>
          </>
        )}
        {tab === 'potong' && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
              {ASPECTS.map((a) => (
                <Chip key={a.id} title={a.id} sub={a.hint} active={a.id === edit.aspect} onPress={() => setEdit((e) => ({ ...e, aspect: a.id }))} />
              ))}
              <Button title="Putar" onPress={() => setEdit((e) => ({ ...e, rotation: ((e.rotation + 1) % 4) as Edit['rotation'], cx: 0.5, cy: 0.5 }))} />
            </ScrollView>
            <View style={s.sliderRow}>
              <View style={s.sliderHead}><Note>Perbesar</Note><Text style={s.value}>{edit.zoom.toFixed(1)}x</Text></View>
              <Slide label="Perbesar" min={1} max={3} value={edit.zoom} onChange={(v) => setEdit((e) => ({ ...e, zoom: v }))} />
              {confirming ? (
                <View style={s.sliderHead}>
                  <Button title="Batal" onPress={() => setConfirming(false)} />
                  <Button title="Ya, hapus dari feed" kind="danger" onPress={onDelete} />
                </View>
              ) : <Button title="Hapus foto" kind="danger" onPress={() => setConfirming(true)} />}
            </View>
          </>
        )}
      </View>

      <View style={s.tabs} accessibilityRole="tablist">
        {TABS.map(([id, name]) => (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} onPress={() => setTab(id)} style={s.tab}>
            <Text style={[s.tabText, tab === id && s.tabActive]}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const Slide = ({ label, min, max, value, onChange, disabled }: {
  label: string; min: number; max: number; value: number; onChange: (v: number) => void; disabled?: boolean;
}) => (
  <Slider
    accessibilityLabel={label} style={{ height: 40, width: '100%' }} disabled={disabled}
    minimumValue={min} maximumValue={max} value={value} onValueChange={onChange}
    minimumTrackTintColor={C.ink} maximumTrackTintColor={C.line} thumbTintColor={C.ink}
  />
);

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.card },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 6 },
  stage: { flex: 1, marginHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  message: { fontFamily: F.text, fontSize: 14, color: C.dim, textAlign: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  panel: { height: 236 },
  chips: { gap: 4, paddingHorizontal: 12, alignItems: 'center', height: 64 },
  sliderRow: { paddingHorizontal: 16, paddingTop: 10 },
  sliderHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  value: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  tabs: { flexDirection: 'row', backgroundColor: C.paper },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: F.text, fontSize: 16, color: C.dim },
  tabActive: { fontFamily: F.bold, color: C.green },
});
