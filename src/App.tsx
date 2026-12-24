import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { Gabarito_500Medium } from '@expo-google-fonts/gabarito/500Medium';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import Feather from '@expo/vector-icons/Feather';
import { Skia } from '@shopify/react-native-skia';
import { Asset } from 'expo-asset';
import { useFonts } from 'expo-font';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { newEdit, type Clip, type Edit, type Frame, type Photo } from './edit';
import { Editor } from './Editor';
import { Feed } from './Feed';
import { Home } from './Home';
import { NavBar, type Page } from './NavBar';
import { ReelEditor } from './ReelEditor';
import { decode, renderJpeg, setTypeface } from './render';
import { Schedule } from './Schedule';
import { canSchedule } from './server';
import { Soon } from './Soon';
import * as storage from './storage';
import { C } from './theme';
import { Toast } from './ui';
import * as video from './video';

const SAMPLES = [
  require('../assets/samples/kopi.jpg'),
  require('../assets/samples/kucing.jpg'),
  require('../assets/samples/roket.jpg'),
];
const MAX_EDGE = 4096; // batas tekstur yang aman di HP
let counter = 0;
const newId = () => `${Date.now().toString(36)}-${counter++}`;
const pause = () => new Promise((r) => setTimeout(r, 0));

async function makeThumb(id: string, src: string, edit: Edit) {
  const thumb = `${id}-${newId()}.jpg`; // nama baru tiap kali, agar gambar lama tidak tersangkut di cache
  await storage.put(thumb, renderJpeg(decode(await storage.read(src)), edit, 480, 88));
  return thumb;
}

/** Luruskan orientasi, kecilkan bila perlu, lalu simpan salinan milik aplikasi. */
async function importPhoto(uri: string, w: number, h: number): Promise<Photo> {
  const job = ImageManipulator.manipulate(uri);
  if (Math.max(w, h) > MAX_EDGE) job.resize(w >= h ? { width: MAX_EDGE } : { height: MAX_EDGE });
  const out = await (await job.renderAsync()).saveAsync({ base64: true, compress: 0.95, format: SaveFormat.JPEG });
  const id = newId();
  const src = `${id}.jpg`;
  try {
    await storage.put(src, out.base64!.replace(/^data:[^,]+,/, ''));
    const edit = newEdit();
    return { id, src, edit, thumb: await makeThumb(id, src, edit) };
  } catch (e) {
    await storage.remove(src);
    throw e;
  }
}

type Picked = { uri: string; width: number; height: number; type?: string; file?: Blob; fileName?: string | null };

async function importVideo(a: Picked): Promise<Photo> {
  const id = newId();
  const ext = /\.(\w{2,4})$/.exec(a.fileName ?? a.uri)?.[1]?.toLowerCase() ?? 'mp4';
  const file = `${id}.${ext}`;
  const src = `${id}.jpg`;
  try {
    await storage.putFile(file, a);
    const { width, height, duration } = await video.info(storage.fileUri(file));
    await storage.put(src, await video.frame(storage.fileUri(file), 0, 1920));
    const edit: Edit = { ...newEdit(), aspect: '9:16' };
    const clip: Clip = { file, width, height, duration, start: 0, end: Math.min(duration, 90), cover: 0, muted: false };
    return { id, src, edit, thumb: await makeThumb(id, src, edit), video: clip };
  } catch (e) {
    await storage.remove(file);
    await storage.remove(src);
    throw e;
  }
}

/** File bawaan aplikasi. Di Android rilis, gambar hanya berupa nama resource sehingga harus disalin dulu. */
async function bundled(module: number) {
  const a = Asset.fromModule(module);
  if (Platform.OS === 'android' && !a.localUri?.includes(':')) a.downloaded = false;
  await a.downloadAsync();
  return { uri: a.localUri ?? a.uri, width: a.width ?? 0, height: a.height ?? 0 };
}

/** Huruf untuk teks di foto dan video. Tetap Archivo supaya foto lama tidak berubah. */
async function loadTypeface() {
  const { uri } = await bundled(Archivo_700Bold);
  const face = Skia.Typeface.MakeFreeTypeFaceFromData(await Skia.Data.fromURI(uri));
  if (!face) throw new Error('Huruf tidak bisa dibaca');
  setTypeface(face);
}

export default function App() {
  const [fontsReady, fontError] = useFonts({ Gabarito_500Medium, Gabarito_700Bold, Gabarito_800ExtraBold, ...Feather.font });
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [page, setPage] = useState<Page>('beranda');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [undo, setUndo] = useState<Record<string, Edit> | null>(null);
  const latest = useRef<Photo[]>([]);

  const commit = (next: Photo[]) => {
    latest.current = next;
    setPhotos(next);
    storage.saveState(JSON.stringify(next)).catch(() => setMessage('Perubahan belum tersimpan karena penyimpanan penuh.'));
  };

  useEffect(() => {
    (async () => {
      let saved: Photo[] = [];
      try {
        await loadTypeface().catch((e) => { console.warn('Huruf teks:', e); setMessage('Huruf untuk teks gagal dimuat. Buka ulang aplikasi.'); });
        await storage.init();
        saved = JSON.parse((await storage.loadState()) ?? '[]');
      } catch { setMessage('Feed tersimpan tidak bisa dibaca.'); }
      latest.current = saved;
      setPhotos(saved);
    })();
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 5000);
    return () => clearTimeout(t);
  }, [message]);

  const importAll = async (list: Picked[]) => {
    setPage('feed');
    let failed = 0;
    for (const [i, a] of list.entries()) {
      setBusy(`Memproses ${i + 1} dari ${list.length}`);
      await pause();
      try {
        const item = a.type === 'video' ? await importVideo(a) : await importPhoto(a.uri, a.width, a.height);
        commit([item, ...latest.current]);
      } catch (e) { console.warn('Impor gagal:', e); failed++; }
    }
    setBusy('');
    if (failed) setMessage(`${failed} file tidak bisa dibuka. Coba simpan ulang sebagai JPEG atau MP4 lalu tambahkan lagi.`);
  };

  const add = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, orderedSelection: true, quality: 1,
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (!r.canceled) await importAll(r.assets as Picked[]);
    } catch (e) {
      console.warn('Galeri gagal:', e);
      setMessage('Galeri tidak bisa membuka file itu. Coba pilih file lain.');
    }
  };
  const samples = async () => {
    try { await importAll(await Promise.all(SAMPLES.map(bundled))); } catch { setMessage('Foto contoh tidak bisa dibuka.'); }
  };

  const reEdit = async (edits: Record<string, Edit>) => {
    const ids = Object.keys(edits);
    try {
      for (const [i, id] of ids.entries()) {
        const p = latest.current.find((x) => x.id === id);
        if (!p) continue;
        setBusy(`Mewarnai foto ${i + 1} dari ${ids.length}`);
        await pause();
        const thumb = await makeThumb(id, p.src, edits[id]);
        commit(latest.current.map((x) => (x.id === id ? { ...x, edit: edits[id], thumb } : x)));
        await storage.remove(p.thumb);
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Foto gagal diproses');
    }
    setBusy('');
  };
  const editAll = async (list: Photo[], patch: Partial<Edit>) => {
    const before = Object.fromEntries(list.map((p) => [p.id, p.edit]));
    await reEdit(Object.fromEntries(list.map((p) => [p.id, { ...p.edit, ...patch }])));
    setUndo(before);
  };
  const presetAll = (preset: string) => editAll(latest.current, { preset });
  const frameAll = (frame?: Frame) => editAll(latest.current.filter((p) => !p.video), { frame });

  const finishReel = async (p: Photo & { video: Clip }, edit: Edit, clip: Clip) => {
    setOpenId(null);
    if (JSON.stringify([edit, clip]) === JSON.stringify([p.edit, p.video])) return;
    setUndo(null);
    if (clip.cover !== p.video.cover) {
      setBusy('Mengambil cover');
      try {
        const src = `${p.id}-${newId()}.jpg`;
        await storage.put(src, await video.frame(storage.fileUri(clip.file), clip.cover, 1920));
        commit(latest.current.map((x) => (x.id === p.id ? { ...x, src, video: clip } : x)));
        await storage.remove(p.src);
      } catch { setMessage('Cover tidak bisa diambil dari video.'); }
    } else {
      commit(latest.current.map((x) => (x.id === p.id ? { ...x, video: clip } : x)));
    }
    await reEdit({ [p.id]: edit });
  };
  const removePhotos = (ids: string[]) => {
    setOpenId(null);
    setUndo(null);
    const gone = latest.current.filter((x) => ids.includes(x.id));
    commit(latest.current.filter((x) => !ids.includes(x.id)));
    gone.flatMap((p) => [p.src, p.thumb, p.video?.file]).forEach((f) => { if (f) storage.remove(f); });
    if (gone.length > 1) setMessage(`${gone.length} item dihapus dari feed`);
  };

  const open = photos?.find((p) => p.id === openId);
  const home = !open && !scheduling;
  // Tombol kembali Android: dari halaman lain ke Beranda dulu, baru keluar.
  useEffect(() => {
    if (!home || page === 'beranda') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setPage('beranda'); return true; });
    return () => sub.remove();
  }, [home, page]);
  const openItem = (id: string) => { if (!busy) setOpenId(id); };
  const onSchedule = canSchedule ? () => setScheduling(true) : undefined;
  const nav = <NavBar page={page} onPage={setPage} onAdd={add} busy={!!busy} />;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.card }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: C.card }}>
          {!photos || !(fontsReady || fontError) ? <View /> : open?.video ? (
            <ReelEditor
              key={open.id} photo={{ ...open, video: open.video }}
              onDone={(edit, clip) => finishReel({ ...open, video: open.video! }, edit, clip)}
              onDelete={() => removePhotos([open.id])}
            />
          ) : open ? (
            <Editor
              key={open.id} photo={open}
              onDone={(edit) => {
                setOpenId(null);
                if (JSON.stringify(edit) !== JSON.stringify(open.edit)) { setUndo(null); reEdit({ [open.id]: edit }); }
              }}
              onDelete={() => removePhotos([open.id])}
            />
          ) : scheduling ? (
            <Schedule photos={photos} onClose={() => setScheduling(false)} />
          ) : page === 'feed' ? (
            <Feed
              photos={photos} busy={busy} canUndo={!!undo} nav={nav} onOpen={openItem}
              onMove={(from, to) => { const n = [...latest.current]; n.splice(to, 0, ...n.splice(from, 1)); commit(n); }}
              onPresetAll={presetAll} onFrameAll={frameAll} onDelete={removePhotos} onUndo={() => { const u = undo; setUndo(null); if (u) reEdit(u); }}
              onSchedule={onSchedule}
            />
          ) : (
            <>
              <View style={{ flex: 1 }}>
                {page === 'beranda' ? <Home photos={photos} busy={!!busy} onAdd={add} onSamples={samples} onOpen={openItem} onFeed={() => setPage('feed')} onSchedule={onSchedule} /> : <Soon page={page} />}
              </View>
              {nav}
            </>
          )}
          {home && photos && <Toast busy={busy} message={message} />}
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: open ? C.paper : C.card }} />
        </SafeAreaView>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
