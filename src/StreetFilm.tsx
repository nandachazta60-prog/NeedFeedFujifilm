import { Canvas, createPicture, ImageFormat, Picture, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { canShare, download, saveFile, saveToGallery, shareFile } from './deliver';
import type { AspectId, Photo } from './edit';
import { cancelFilm, exportFilm, segment } from './film';
import { Row, Tabs, type TabItem } from './panels';
import { decode } from './render';
import { VideoResult } from './Stage';
import * as storage from './storage';
import {
  bake, checkFrame, COLORS, CREAM, drawFrame, findSubject, FRAGMENT, frameJpeg, heightOf, holdAt, RATIOS, ready, rgb, secondsFor, shapeOf, STEP,
  STILLS, stillFrame, subjectAt, timeline, toneOf, toPhoto, VERTEX, W, type Mask, type RatioId, type Ready, type StillId, type Tone,
} from './street';
import { C, F, PANEL, R } from './theme';
import { Button, Chip, Icon, IconButton, Note, Press } from './ui';

export const MAX_PHOTOS = 10;
type Tab = 'foto' | 'ukuran' | 'warna' | 'hasil';
const TABS: TabItem<Tab>[] = [['foto', 'Foto', 'image'], ['ukuran', 'Ukuran', 'crop'], ['warna', 'Warna', 'droplet'], ['hasil', 'Simpan foto', 'download']];
const PREVIEW = 540;
/** Foto yang sudah diluruskan orientasinya, JPEG base64. */
export type Source = { id: string; jpeg: string };
type Item = { id: string; uri: string; image: SkImage; mask: Mask; tone: Tone };
type Result = { kind: 'video' | 'foto'; uri: string; mime: string };
const pause = () => new Promise((r) => setTimeout(r, 0));

/** Pratinjau berputar 30 bingkai per detik. Dipisah supaya layar lain tidak ikut digambar ulang. */
function Player({ ready: list, frames, color, w, h, paused, from, fixed }: {
  ready: Ready[]; frames: Float32Array; color: string; w: number; h: number; paused: boolean; from: { i: number }; fixed?: { shot: number; u: number[] };
}) {
  const [index, setIndex] = useState(from.i);
  const count = frames.length / STEP;
  const now = useRef(index);
  useEffect(() => { now.current = from.i; setIndex(from.i); }, [from]);
  useEffect(() => {
    if (paused || fixed || count < 2) return;
    let id = 0;
    const begin = performance.now() - (now.current * 1000) / 30;
    const tick = () => {
      const i = Math.floor(((performance.now() - begin) * 30) / 1000) % count;
      if (i !== now.current) { now.current = i; setIndex(i); }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [paused, !fixed, count, from]);
  const i = Math.min(index, count - 1) * STEP;
  const u = fixed?.u ?? frames.subarray(i, i + STEP);
  const shot = list[fixed?.shot ?? u[0]];
  const picture = createPicture((canvas) => { if (shot) drawFrame(canvas, shot, u, color, w, h); }, { width: w, height: h });
  return <Canvas style={{ width: w, height: h }}><Picture picture={picture} /></Canvas>;
}

export function StreetFilm({ photos, pickGallery, onClose, onAddPhoto, onAddVideo }: {
  photos: Photo[]; pickGallery: (max: number) => Promise<Source[]>; onClose: () => void;
  onAddPhoto: (jpeg: string, aspect: AspectId) => Promise<void>; onAddVideo: (video: { uri: string; width: number; height: number }) => Promise<void>;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [choosing, setChoosing] = useState<string[] | null>(null); // foto feed yang sedang dicentang
  const [marking, setMarking] = useState(false); // menunjuk ulang objek utama
  const [tab, setTab] = useState<Tab>('foto');
  const [ratio, setRatio] = useState<RatioId>('9:16');
  const [color, setColor] = useState(COLORS[0]);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [paused, setPaused] = useState(false);
  const [from, setFrom] = useState({ i: 0 });
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [result, setResult] = useState<Result | null>(null);
  const cache = useRef(new Map<Mask, { key: string; ready: Ready }>()).current;
  const locked = !!busy || progress !== null;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (result) setResult(null); else if (choosing) setChoosing(null); else if (marking) setMarking(false); else if (!locked) onClose();
      return true;
    });
    return () => sub.remove();
  });
  useEffect(() => () => cancelFilm(), []);

  const H = heightOf(ratio);
  // Bentuk dan warna hanya dihitung ulang untuk foto atau ukuran yang berubah.
  const list = useMemo(() => items.map((it, i) => {
    const old = cache.get(it.mask);
    if (old?.key === ratio) return old.ready;
    const shape = shapeOf(it.image, it.mask, H);
    const r = ready(shape, bake(it.image, shape, it.tone, i + 1, PREVIEW));
    cache.set(it.mask, { key: ratio, ready: r });
    return r;
  }), [items, ratio]);
  const frames = useMemo(() => timeline(list.map((r) => r.shape)), [list]);

  const add = async (sources: Source[]) => {
    setMessage('');
    let failed = 0;
    const wide: boolean[] = [];
    for (const [i, src] of sources.entries()) {
      setBusy(`Mencari objek utama, foto ${i + 1} dari ${sources.length}`);
      await pause();
      try {
        const image = decode(src.jpeg);
        const mask = await findSubject(image, segment);
        const item = { id: src.id, uri: `data:image/jpeg;base64,${src.jpeg}`, image, mask, tone: toneOf(image) };
        setItems((l) => [...l, item]);
        wide.push(image.width() > image.height() * 1.1);
      } catch (e) { console.warn('Street Film:', e); failed++; if (i === 0) setMessage(e instanceof Error ? e.message : 'Foto tidak bisa dibuka'); }
    }
    if (failed && failed < sources.length) setMessage(`${failed} foto tidak bisa dibuka`);
    // Kumpulan yang kebanyakan mendatar lebih bagus di 3:2 daripada dipotong tegak.
    if (!items.length && wide.filter(Boolean).length > wide.length / 2) setRatio('3:2');
    setBusy('');
    setPaused(false);
  };
  const room = MAX_PHOTOS - items.length;
  const fromGallery = async () => {
    try { const got = await pickGallery(room); if (got.length) await add(got); } catch (e) { setBusy(''); setMessage('Galeri tidak bisa membuka foto itu.'); console.warn(e); }
  };
  const fromFeed = async (ids: string[]) => {
    setChoosing(null);
    const out: Source[] = [];
    for (const id of ids) out.push({ id: `${id}-${Date.now()}`, jpeg: await storage.read(photos.find((p) => p.id === id)!.src) });
    await add(out);
  };

  const at = items.findIndex((x) => x.id === selected);
  const show = (id: string) => { const i = items.findIndex((x) => x.id === id); setSelected(id === selected ? null : id); setMarking(false); setPaused(true); setFrom({ i: holdAt(i) }); };
  const move = (by: number) => { const l = [...items]; l.splice(at + by, 0, ...l.splice(at, 1)); setItems(l); setFrom({ i: holdAt(at + by) }); };
  const drop = () => { setItems(items.filter((x) => x.id !== selected)); setSelected(null); setMarking(false); setFrom({ i: 0 }); };

  const w = Math.floor(Math.min(area.w, (area.h * W) / H));
  const h = Math.floor((w * H) / W);
  const mark = async (x: number, y: number) => {
    const it = items[at];
    setBusy('Mencari objek yang ditunjuk');
    await pause();
    try {
      const [px, py] = toPhoto(list[at].shape, it.image, x, y);
      const mask = await subjectAt(it.image, px, py, segment);
      setItems(items.map((q) => (q === it ? { ...q, mask } : q)));
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Objek tidak ditemukan'); }
    setBusy('');
  };

  const make = async () => {
    setPaused(true); setSelected(null); setMarking(false); setMessage(''); setProgress(0);
    await pause();
    try {
      const shots = list.map((r, i) => ({ photo: () => bake(items[i].image, r.shape, items[i].tone, i + 1, W).encodeToBase64(ImageFormat.JPEG, 95), mask: r.shape.mask, far: r.shape.far }));
      return await exportFilm({
        width: W, height: H, grid: [list[0].shape.gw, list[0].shape.gh], fps: 30, colors: [...rgb(CREAM), ...rgb(color.hex)],
        vertex: VERTEX, fragment: FRAGMENT, shots, frames,
      }, setProgress);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Video gagal dibuat');
      return null;
    } finally { setProgress(null); }
  };
  const saveVideo = async () => {
    const v = await make();
    if (!v) return;
    if (Platform.OS !== 'web') { try { setMessage(await saveFile(v.uri)); } catch { setMessage('Video gagal disimpan ke galeri'); } }
    setResult({ kind: 'video', ...v });
  };
  const saveStill = async (id: StillId) => {
    const i = at >= 0 ? at : 0;
    setBusy('Membuat foto'); setMessage('');
    await pause();
    try {
      const shape = list[i].shape;
      const jpeg = frameJpeg(ready(shape, bake(items[i].image, shape, items[i].tone, i + 1, W)), stillFrame(id, shape), color.hex);
      if (Platform.OS !== 'web') setMessage(await saveToGallery(jpeg));
      setResult({ kind: 'foto', uri: `data:image/jpeg;base64,${jpeg}`, mime: 'image/jpeg' });
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Foto gagal dibuat'); }
    setBusy('');
  };
  const toFeed = async (r: Result) => {
    setBusy('Memasukkan ke feed');
    await pause();
    try {
      if (r.kind === 'video') await onAddVideo({ uri: r.uri, width: W, height: H }); else if (ratio !== '3:2') await onAddPhoto(r.uri.split(',')[1], ratio);
    } catch (e) { console.warn('Street Film ke feed:', e); setMessage('Hasil gagal dimasukkan ke feed'); setBusy(''); }
  };

  if (result) {
    const ext = result.kind === 'foto' ? 'jpg' : result.mime === 'video/mp4' ? 'mp4' : 'webm';
    return (
      <View style={s.screen}>
        <View style={s.bar}>
          <Button title="Kembali" icon="chevron-left" disabled={!!busy} onPress={() => { setResult(null); setMessage(''); }} />
          <View style={s.actions}>
            {canShare && result.kind === 'video' && <IconButton icon="share-2" label="Bagikan" onPress={() => { shareFile(result.uri, result.mime).catch(() => {}); }} />}
            {Platform.OS === 'web' && <Button title="Unduh" kind="soft" onPress={() => { download(result.uri, ext).then(setMessage, (e: Error) => setMessage(e.message)); }} />}
            {(result.kind === 'foto' ? ratio !== '3:2' : ratio === '9:16') && <Button title="Masukkan ke feed" kind="solid" disabled={!!busy} onPress={() => toFeed(result)} />}
          </View>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width - 32, h: e.nativeEvent.layout.height })}>
          {result.kind === 'foto' ? <Image source={{ uri: result.uri }} style={{ width: w, height: h }} resizeMode="contain" accessibilityLabel="Hasil foto" />
            : Platform.OS === 'web' ? <View style={{ width: w, height: h }}><VideoResult uri={result.uri} /></View>
              : w > 0 && <Player ready={list} frames={frames} color={color.hex} w={w} h={h} paused={false} from={from} />}
        </View>
        <View style={{ padding: 16 }}>
          <Note>{busy || message || (ext === 'webm' ? 'Browser ini membuat file WebM yang belum tentu diterima Instagram. Aplikasi Android membuat MP4.' : 'Tambahkan musik saat mengunggah di Instagram.')}</Note>
        </View>
      </View>
    );
  }

  if (choosing) {
    const still = photos.filter((p) => !p.video);
    return (
      <View style={s.screen}>
        <View style={s.bar}>
          <Button title="Batal" onPress={() => setChoosing(null)} />
          <Button title={choosing.length ? `Pakai ${choosing.length} foto` : 'Pilih foto'} kind="solid" disabled={!choosing.length} onPress={() => { fromFeed(choosing); }} />
        </View>
        <ScrollView contentContainerStyle={s.grid}>
          {still.map((p, i) => {
            const n = choosing.indexOf(p.id);
            return (
              <Press key={p.id} outer={s.cell} accessibilityLabel={`Pilih foto feed ${i + 1}`} accessibilityState={{ selected: n >= 0 }}
                onPress={() => setChoosing(n >= 0 ? choosing.filter((x) => x !== p.id) : choosing.length < room ? [...choosing, p.id] : choosing)}>
                <Image source={{ uri: storage.uri(p.thumb) }} style={s.cellImage} />
                {n >= 0 && <View style={s.badge}><Text style={s.badgeText}>{n + 1}</Text></View>}
              </Press>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  const hint = marking ? 'Ketuk objek utama di foto' : selected ? `Foto ${at + 1} dari ${items.length}`
    : items.length === 1 ? 'Tambah minimal satu foto lagi untuk video' : items.length ? `${items.length} foto, ${secondsFor(items.length).toFixed(0)} detik` : '';
  return (
    <View style={s.screen}>
      <View style={s.bar}>
        <Button title="Template" icon="chevron-left" disabled={locked} onPress={onClose} />
        <Button title="Simpan video" kind="solid" disabled={locked || items.length < 2} onPress={saveVideo} />
      </View>
      <View style={s.stage} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {items.length === 0 ? (
          <View style={s.empty}>
            <Text style={s.title}>Street Film</Text>
            {busy ? <><ActivityIndicator color={C.green} /><Note>{busy}</Note></> : (
              <>
                <Text style={{ textAlign: 'center' }}><Note>Pilih 2 sampai {MAX_PHOTOS} foto. Paling bagus kalau tiap foto punya satu objek yang jelas, misalnya orang, kendaraan, atau benda.</Note></Text>
                <Button title="Pilih dari galeri" icon="image" kind="solid" onPress={fromGallery} />
                {photos.some((p) => !p.video) && <Button title="Pilih dari feed" icon="grid" kind="soft" onPress={() => setChoosing([])} />}
              </>
            )}
          </View>
        ) : w > 0 && (
          <Pressable style={{ width: w, height: h }} disabled={locked} accessibilityLabel={marking ? 'Tunjuk objek utama' : paused ? 'Putar pratinjau' : 'Jeda pratinjau'}
            onPress={(e) => {
              const n = e.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
              if (marking) mark((n.locationX ?? n.offsetX ?? 0) / w, (n.locationY ?? n.offsetY ?? 0) / h);
              else { setSelected(null); setPaused(!paused); }
            }}>
            <View pointerEvents="none">
              <Player ready={list} frames={frames} color={color.hex} w={w} h={h} paused={paused || locked} from={from} fixed={marking && at >= 0 ? { shot: at, u: checkFrame } : undefined} />
            </View>
            {paused && !locked && !selected && <View style={s.play} pointerEvents="none"><Icon name="play" size={26} color="#fff" style={{ marginLeft: 4 }} /></View>}
          </Pressable>
        )}
      </View>
      <Text style={s.message} accessibilityLiveRegion="polite" numberOfLines={2}>{(items.length > 0 && busy) || message || hint}</Text>

      {items.length > 0 && (
        <>
          <View style={s.panel}>
            {progress !== null ? (
              <View style={s.body}>
                <Row><Note>Membuat video, biarkan aplikasi terbuka</Note><Text style={s.value}>{Math.round(progress * 100)}%</Text></Row>
                <View style={s.track}><View style={[s.fill, { width: `${progress * 100}%` }]} /></View>
                <View style={{ alignItems: 'flex-start' }}><Button title="Batalkan" onPress={cancelFilm} /></View>
              </View>
            ) : tab === 'foto' ? (
              <View style={{ paddingTop: 14, gap: 12 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
                  {items.map((it, i) => (
                    <Press key={it.id} accessibilityLabel={`Foto ${i + 1}`} accessibilityState={{ selected: it.id === selected }} disabled={locked} onPress={() => show(it.id)}
                      style={[s.thumbRing, it.id === selected && { borderColor: C.green }]}>
                      <Image source={{ uri: it.uri }} style={s.thumb} />
                    </Press>
                  ))}
                </ScrollView>
                {selected && at >= 0 ? (
                  <View style={s.tools}>
                    <IconButton icon="arrow-left" label="Geser ke kiri" disabled={locked || at === 0} onPress={() => move(-1)} />
                    <IconButton icon="arrow-right" label="Geser ke kanan" disabled={locked || at === items.length - 1} onPress={() => move(1)} />
                    <Button title={marking ? 'Selesai menunjuk' : 'Tunjuk objek'} icon="crosshair" kind={marking ? 'soft' : 'outline'} disabled={locked} onPress={() => setMarking(!marking)} />
                    <IconButton icon="trash-2" label="Keluarkan foto" disabled={locked} onPress={drop} />
                  </View>
                ) : (
                  <View style={s.tools}>
                    <Button title="Galeri" icon="plus" kind="soft" disabled={locked || room <= 0} onPress={fromGallery} />
                    {photos.some((p) => !p.video) && <Button title="Feed" icon="plus" kind="soft" disabled={locked || room <= 0} onPress={() => setChoosing([])} />}
                  </View>
                )}
                {!selected && <View style={{ paddingHorizontal: 16 }}><Note>Ketuk foto untuk mengurutkan atau memperbaiki objeknya.</Note></View>}
              </View>
            ) : tab === 'ukuran' ? (
              <View style={s.body}>
                <View style={s.wrap}>{RATIOS.map((r) => <Chip key={r.id} title={r.name} active={ratio === r.id} onPress={() => { if (!locked) setRatio(r.id); }} />)}</View>
              </View>
            ) : tab === 'warna' ? (
              <View style={s.body}>
                <View style={{ flexDirection: 'row', gap: 20 }}>
                  {COLORS.map((c) => (
                    <Press key={c.id} accessibilityLabel={`Warna ${c.name}`} accessibilityState={{ selected: c === color }} onPress={() => setColor(c)} style={{ alignItems: 'center', gap: 6 }}>
                      <View style={[s.swatchRing, c === color && { borderColor: C.green }]}><View style={[s.swatch, { backgroundColor: c.hex }]} /></View>
                      <Text style={[s.swatchName, c === color && { color: C.green, fontFamily: F.bold }]}>{c.name}</Text>
                    </Press>
                  ))}
                </View>
                <Note>Warna siluet saat foto berganti.</Note>
              </View>
            ) : (
              <View style={s.body}>
                <Note>Simpan foto {at >= 0 ? at + 1 : 1} sebagai gambar. Pilih foto lain di tab Foto.</Note>
                <View style={s.wrap}>{STILLS.map((x) => <Button key={x.id} title={x.name} kind="outline" disabled={locked} onPress={() => saveStill(x.id)} />)}</View>
              </View>
            )}
          </View>
          <Tabs items={TABS} value={tab} onChange={(t) => { if (!locked) { setTab(t); setMarking(false); } }} />
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.card },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stage: { flex: 1, marginHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  empty: { maxWidth: 320, alignItems: 'center', gap: 16 },
  title: { fontFamily: F.title, fontSize: 34, color: C.ink },
  play: { position: 'absolute', alignSelf: 'center', top: '50%', marginTop: -30, width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(23,35,29,0.6)', alignItems: 'center', justifyContent: 'center' },
  message: { fontFamily: F.text, fontSize: 14, color: C.dim, textAlign: 'center', paddingVertical: 8, paddingHorizontal: 16, minHeight: 34 },
  panel: { height: PANEL - 50, backgroundColor: C.paper, borderTopLeftRadius: R.l, borderTopRightRadius: R.l, overflow: 'hidden' },
  body: { paddingHorizontal: 16, paddingTop: 18, gap: 14 },
  strip: { paddingHorizontal: 14, gap: 4 },
  thumbRing: { padding: 2, borderRadius: 18, borderWidth: 2, borderColor: 'transparent' },
  thumb: { width: 60, height: 76, borderRadius: 14, backgroundColor: C.line },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatchRing: { padding: 3, borderRadius: 32, borderWidth: 2, borderColor: 'transparent' },
  swatch: { width: 48, height: 48, borderRadius: 24 },
  swatchName: { fontFamily: F.text, fontSize: 14, color: C.dim },
  value: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.line },
  fill: { height: 8, backgroundColor: C.green },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 13, paddingBottom: 24 },
  cell: { width: '33.333%', padding: 3 },
  cellImage: { width: '100%', aspectRatio: 0.75, borderRadius: 16, backgroundColor: C.line },
  badge: { position: 'absolute', right: 8, top: 8, minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: C.green },
  badgeText: { fontFamily: F.bold, fontSize: 14, color: '#fff' },
});
