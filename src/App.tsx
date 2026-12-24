import { Archivo_500Medium } from '@expo-google-fonts/archivo/500Medium';
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { Asset } from 'expo-asset';
import { useFonts } from 'expo-font';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { newEdit, type Edit, type Photo } from './edit';
import { Editor } from './Editor';
import { Feed } from './Feed';
import { decode, renderJpeg } from './render';
import * as storage from './storage';
import { C } from './theme';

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
  await storage.put(src, out.base64!.replace(/^data:[^,]+,/, ''));
  const edit = newEdit();
  return { id, src, edit, thumb: await makeThumb(id, src, edit) };
}

export default function App() {
  const [fontsReady, fontError] = useFonts({ Archivo_500Medium, Archivo_700Bold });
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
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

  const importAll = async (list: { uri: string; width: number; height: number }[]) => {
    let failed = 0;
    for (const [i, a] of list.entries()) {
      setBusy(`Memproses foto ${i + 1} dari ${list.length}`);
      await pause();
      try { commit([await importPhoto(a.uri, a.width, a.height), ...latest.current]); } catch { failed++; }
    }
    setBusy('');
    if (failed) setMessage(`${failed} foto tidak bisa dibuka. Coba simpan sebagai JPEG lalu tambahkan lagi.`);
  };

  const add = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsMultipleSelection: true, orderedSelection: true, quality: 1,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (!r.canceled) await importAll(r.assets);
  };
  const samples = async () => {
    const assets = await Promise.all(SAMPLES.map((m) => Asset.fromModule(m).downloadAsync()));
    await importAll(assets.map((a) => ({ uri: a.localUri ?? a.uri, width: a.width ?? 0, height: a.height ?? 0 })));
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
  const presetAll = async (preset: string) => {
    const before = Object.fromEntries(latest.current.map((p) => [p.id, p.edit]));
    await reEdit(Object.fromEntries(latest.current.map((p) => [p.id, { ...p.edit, preset }])));
    setUndo(before);
  };

  const open = photos?.find((p) => p.id === openId);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.card }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SafeAreaView style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
          {!photos || !(fontsReady || fontError) ? <View /> : open ? (
            <Editor
              key={open.id} photo={open}
              onDone={(edit) => {
                setOpenId(null);
                if (JSON.stringify(edit) !== JSON.stringify(open.edit)) { setUndo(null); reEdit({ [open.id]: edit }); }
              }}
              onDelete={() => {
                setOpenId(null);
                commit(latest.current.filter((p) => p.id !== open.id));
                storage.remove(open.src); storage.remove(open.thumb);
              }}
            />
          ) : (
            <Feed
              photos={photos} busy={busy} message={message} canUndo={!!undo}
              onAdd={add} onSamples={samples} onOpen={(id) => { if (!busy) setOpenId(id); }}
              onMove={(from, to) => { const n = [...latest.current]; n.splice(to, 0, ...n.splice(from, 1)); commit(n); }}
              onPresetAll={presetAll} onUndo={() => { const u = undo; setUndo(null); if (u) reEdit(u); }}
            />
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
