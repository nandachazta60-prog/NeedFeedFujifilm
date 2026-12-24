import { Canvas, Picture, createPicture, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { canShare, download, saveFile, saveToGallery, shareFile } from './deliver';
import { clamp, type Clip, type Edit, type Photo } from './edit';
import { AdjustPanel, PresetPanel, Row, Tabs, TextPanel, Zoom, type TabItem } from './panels';
import { cover, decode, drawOverlay, reelJob, renderJpeg, shrink } from './render';
import { Stage, VideoResult } from './Stage';
import * as storage from './storage';
import { C, F, PANEL, R } from './theme';
import { Timeline, type Playhead } from './Timeline';
import { Button, Confirm, IconButton, Note } from './ui';
import { cancelExport, exportVideo, frame } from './video';

type Tab = 'durasi' | 'preset' | 'atur' | 'teks' | 'cover';
const TABS: TabItem<Tab>[] = [['durasi', 'Durasi', 'scissors'], ['preset', 'Preset', 'film'], ['atur', 'Atur', 'sliders'], ['teks', 'Teks', 'type'], ['cover', 'Cover', 'image']];
const RATIO = 9 / 16;
type Result = { kind: 'video' | 'cover'; uri: string; mime: string };

export function ReelEditor({ photo, onDone, onDelete }: {
  photo: Photo & { video: Clip }; onDone: (edit: Edit, video: Clip) => void; onDelete: () => void;
}) {
  const [edit, setEdit] = useState(photo.edit);
  const [clip, setClip] = useState(photo.video);
  const [tab, setTab] = useState<Tab>('durasi');
  const [paused, setPaused] = useState(true);
  const playhead = useRef<Playhead>({ t: clip.start, show: () => {} }).current;
  const [seek, setSeek] = useState({ t: clip.start, n: 0 });
  const [image, setImage] = useState<SkImage>();
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const uri = storage.fileUri(clip.file);

  useEffect(() => {
    storage.read(photo.src).then((b) => setImage(shrink(decode(b), 600))).catch(() => {});
  }, [photo.src]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (progress === null) onDone(edit, clip);
      return true;
    });
    return () => sub.remove();
  });
  useEffect(() => () => cancelExport(), []);

  const w = Math.floor(Math.min(area.w, area.h * RATIO));
  const h = Math.floor(w / RATIO);
  const overlay = useMemo(
    () => (w > 0 ? createPicture((canvas) => drawOverlay(canvas, edit, w, h), { width: w, height: h }) : null),
    [edit.text, edit.adjust.vignette, edit.preset, edit.strength, w, h],
  );

  const setTime = (t: number) => { playhead.t = t; playhead.show(t); };
  const goTo = (t: number) => { setTime(t); setSeek((s) => ({ t, n: s.n + 1 })); };
  const changeTab = (next: Tab) => {
    setTab(next);
    if (next === 'cover') { setPaused(true); goTo(clip.cover); }
  };
  const changeClip = (patch: Partial<Clip>, at: number) => {
    setPaused(true);
    setClip((c) => ({ ...c, ...patch }));
    goTo(at);
  };

  const from = useRef({ cx: 0.5, cy: 0.5 });
  const pan = usePanGesture({
    runOnJS: true, disableReanimated: true, minDistance: 8,
    onActivate: () => { from.current = { cx: edit.cx, cy: edit.cy }; },
    onUpdate: (e) => {
      const { spareX, spareY } = cover(clip, edit, w, h);
      setEdit((v) => ({
        ...v,
        cx: spareX > 1 ? clamp(from.current.cx - e.translationX / spareX, 0, 1) : v.cx,
        cy: spareY > 1 ? clamp(from.current.cy - e.translationY / spareY, 0, 1) : v.cy,
      }));
    },
  });

  const makeVideo = async (send: (r: { uri: string; mime: string }) => Promise<string | void>) => {
    setPaused(true); setMessage(''); setProgress(0);
    try {
      const made = await exportVideo(reelJob(uri, clip, edit), setProgress);
      if (Platform.OS === 'web') setResult({ kind: 'video', uri: made.uri, mime: made.mime });
      else setMessage((await send(made)) || '');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Video gagal dibuat');
    }
    setProgress(null);
  };
  const saveCover = async () => {
    setMessage('Menyimpan cover');
    try {
      const jpeg = renderJpeg(decode(await frame(uri, clip.cover, 4096)), edit, 1080, 95);
      if (Platform.OS === 'web') setResult({ kind: 'cover', uri: `data:image/jpeg;base64,${jpeg}`, mime: 'image/jpeg' });
      if (Platform.OS === 'web') setMessage('');
      else setMessage(await saveToGallery(jpeg));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Cover gagal dibuat');
    }
  };

  if (result) {
    const ext = result.kind === 'cover' ? 'jpg' : result.mime === 'video/mp4' ? 'mp4' : 'webm';
    return (
      <View style={s.screen}>
        <View style={s.bar}>
          <Button title="Tutup" onPress={() => { setResult(null); setMessage(''); }} />
          <Button title="Unduh" kind="solid" onPress={() => { download(result.uri, ext).then(setMessage, (e: Error) => setMessage(e.message)); }} />
        </View>
        <View style={{ flex: 1 }}>
          {result.kind === 'video' ? <VideoResult uri={result.uri} />
            : <Image source={{ uri: result.uri }} style={{ flex: 1 }} resizeMode="contain" accessibilityLabel="Cover Reels" />}
        </View>
        <View style={{ padding: 16 }}>
          <Note>{message || (ext === 'webm' ? 'Browser ini membuat file WebM yang belum tentu diterima Instagram. Aplikasi Android membuat MP4.' : 'Unduh, lalu unggah lewat Instagram.')}</Note>
        </View>
      </View>
    );
  }

  const busy = progress !== null;
  return (
    <View style={s.screen}>
      <View style={s.bar}>
        <Button title="Selesai" icon="chevron-left" disabled={busy} onPress={() => onDone(edit, clip)} />
        <View style={s.actions}>
          <IconButton icon="trash-2" label="Hapus Reels" disabled={busy} onPress={() => { setPaused(true); setAsking(true); }} />
          {canShare && <IconButton icon="share-2" label="Bagikan" disabled={busy} onPress={() => makeVideo((r) => shareFile(r.uri, r.mime))} />}
          <Button title="Simpan video" kind="solid" disabled={busy} onPress={() => makeVideo((r) => saveFile(r.uri))} />
        </View>
      </View>

      <View style={s.stage} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {w > 0 && (
          <GestureDetector gesture={pan}>
            <Pressable
              style={{ width: w, height: h, backgroundColor: C.line, overflow: 'hidden' }} disabled={busy}
              accessibilityRole="button" accessibilityLabel={paused ? 'Putar video' : 'Jeda video'} onPress={() => setPaused(!paused)}
            >
              <Stage key={`${w}x${h}`} uri={uri} video={clip} edit={edit} width={w} height={h} start={clip.start} end={clip.end}
                paused={paused || busy} muted={clip.muted} seek={seek} onTime={setTime} />
              {overlay && <Canvas style={{ position: 'absolute', width: w, height: h }} pointerEvents="none"><Picture picture={overlay} /></Canvas>}
              {paused && !busy && tab !== 'cover' && tab !== 'teks' && <View style={s.play} pointerEvents="none"><View style={s.triangle} /></View>}
            </Pressable>
          </GestureDetector>
        )}
      </View>
      <Text style={s.message} accessibilityLiveRegion="polite" numberOfLines={2}>
        {message || (tab === 'cover' ? 'Geser strip untuk memilih cover' : 'Ketuk untuk memutar, geser untuk mengatur posisi')}
      </Text>

      <View style={s.panel}>
        {busy ? (
          <View style={s.body}>
            <Row><Note>Membuat video, biarkan aplikasi terbuka</Note><Text style={s.value}>{Math.round(progress * 100)}%</Text></Row>
            <View style={s.track}><View style={[s.fill, { width: `${progress * 100}%` }]} /></View>
            <View style={{ alignItems: 'flex-start' }}><Button title="Batalkan" onPress={() => { cancelExport(); if (Platform.OS !== 'web') setProgress(null); }} /></View>
          </View>
        ) : (
          <>
            {tab === 'durasi' && (
              <View style={s.body}>
                <Timeline uri={uri} clip={clip} mode="potong" playhead={playhead} onChange={changeClip} />
                <Zoom edit={edit} onChange={setEdit} />
                <View style={{ alignItems: 'flex-start', marginLeft: -8 }}>
                  <Button title={clip.muted ? 'Nyalakan suara' : 'Matikan suara'} icon={clip.muted ? 'volume-x' : 'volume-2'} onPress={() => setClip((c) => ({ ...c, muted: !c.muted }))} />
                </View>
              </View>
            )}
            {tab === 'preset' && <PresetPanel image={image} edit={edit} onChange={setEdit} />}
            {tab === 'atur' && <AdjustPanel edit={edit} onChange={setEdit} hide={['grain']} />}
            {tab === 'teks' && <TextPanel edit={edit} onChange={setEdit} />}
            {tab === 'cover' && (
              <View style={s.body}>
                <Timeline uri={uri} clip={clip} mode="cover" playhead={playhead} onChange={changeClip} />
                <View style={{ alignItems: 'flex-start', marginTop: 8 }}><Button title="Simpan cover sebagai foto" onPress={saveCover} /></View>
              </View>
            )}
          </>
        )}
      </View>
      <Tabs items={TABS} value={tab} onChange={(t) => { if (!busy) changeTab(t); }} />
      <Confirm open={asking} title="Hapus Reels ini dari feed?" note="Video asli di galeri HP tidak ikut terhapus." action="Hapus Reels" onCancel={() => setAsking(false)} onConfirm={onDelete} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.card },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 6 },
  stage: { flex: 1, marginHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  play: { position: 'absolute', alignSelf: 'center', top: '50%', marginTop: -30, width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(24,33,29,0.6)', alignItems: 'center', justifyContent: 'center' },
  triangle: { marginLeft: 5, borderLeftWidth: 20, borderTopWidth: 12, borderBottomWidth: 12, borderLeftColor: '#fff', borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  message: { fontFamily: F.text, fontSize: 14, color: C.dim, textAlign: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  panel: { height: PANEL, paddingTop: 4, backgroundColor: C.paper, borderTopLeftRadius: R.l, borderTopRightRadius: R.l, overflow: 'hidden' },
  body: { paddingHorizontal: 16, paddingTop: 16 },
  value: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.line, marginVertical: 14 },
  fill: { height: 8, backgroundColor: C.green },
});
