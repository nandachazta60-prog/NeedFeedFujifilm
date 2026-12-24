import { Canvas, Picture, createPicture, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { canShare, download, saveToGallery, share } from './deliver';
import { clamp, newEdit, ratioOf, type Edit, type Photo } from './edit';
import { AdjustPanel, CropPanel, EffectPanel, FramePanel, PresetPanel, Tabs, TextPanel, type TabItem } from './panels';
import { cover, decode, drawEdit, frameBox, renderJpeg, shrink, sizeOf } from './render';
import * as storage from './storage';
import { C, F, PANEL, R } from './theme';
import { Button, Confirm, IconButton, Note } from './ui';

type Tab = 'preset' | 'efek' | 'atur' | 'bingkai' | 'teks' | 'potong';
const TABS: TabItem<Tab>[] = [['preset', 'Preset', 'film'], ['efek', 'Efek', 'aperture'], ['atur', 'Atur', 'sliders'], ['bingkai', 'Bingkai', 'square'], ['teks', 'Teks', 'type'], ['potong', 'Potong', 'crop']];

export function Editor({ photo, onDone, onDelete }: {
  photo: Photo; onDone: (edit: Edit) => void; onDelete: () => void;
}) {
  const [edit, setEdit] = useState(photo.edit);
  const [image, setImage] = useState<SkImage>();
  const [tab, setTab] = useState<Tab>('preset');
  const [comparing, setComparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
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
    const shown = comparing ? { ...edit, preset: 'original', adjust: newEdit().adjust, text: undefined, lens: undefined, stamp: undefined } : edit;
    return createPicture((canvas) => drawEdit(canvas, image, shown, 0, 0, w, h), { width: w, height: h });
  }, [image, edit, comparing, w, h]);

  const start = useRef({ cx: 0.5, cy: 0.5 });
  const pan = usePanGesture({
    runOnJS: true, disableReanimated: true, enabled: tab === 'potong',
    onActivate: () => { start.current = { cx: edit.cx, cy: edit.cy }; },
    onUpdate: (e) => {
      if (!image) return;
      const box = frameBox(edit, w, h);
      const { spareX, spareY } = cover(sizeOf(image), edit, box.w, box.h);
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
        <Button title="Selesai" icon="chevron-left" onPress={() => onDone(edit)} />
        <View style={s.actions}>
          <IconButton icon="trash-2" label="Hapus foto" disabled={busy} onPress={() => setAsking(true)} />
          {canShare && <IconButton icon="share-2" label="Bagikan" disabled={busy || !image} onPress={() => output(share)} />}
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
        {tab === 'preset' && <PresetPanel image={image} edit={edit} onChange={setEdit} />}
        {tab === 'efek' && <EffectPanel edit={edit} onChange={setEdit} />}
        {tab === 'atur' && <AdjustPanel edit={edit} onChange={setEdit} />}
        {tab === 'teks' && <TextPanel edit={edit} onChange={setEdit} />}
        {tab === 'potong' && <CropPanel edit={edit} onChange={setEdit} />}
        {tab === 'bingkai' && <FramePanel image={image} edit={edit} onChange={setEdit} />}
      </View>

      <Tabs items={TABS} value={tab} onChange={setTab} />
      <Confirm open={asking} title="Hapus foto ini dari feed?" note="Foto asli di galeri HP tidak ikut terhapus." action="Hapus foto" onCancel={() => setAsking(false)} onConfirm={onDelete} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.card },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 6 },
  stage: { flex: 1, marginHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  message: { fontFamily: F.text, fontSize: 14, color: C.dim, textAlign: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  panel: { height: PANEL, paddingTop: 4, backgroundColor: C.paper, borderTopLeftRadius: R.l, borderTopRightRadius: R.l, overflow: 'hidden' },
});
