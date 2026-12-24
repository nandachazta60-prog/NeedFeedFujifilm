import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, BackHandler, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { type Photo } from './edit';
import {
  account, change, changesCrop, DEFAULT_SERVER, forgetConnection, list, loadConnection, preview, remove, saveConnection, schedule,
  ServerError, type Connection, type Post,
} from './server';
import * as storage from './storage';
import { C, F } from './theme';
import { Button, Note } from './ui';
import { dayText, timeText, When } from './When';

type View_ = { at: 'daftar' } | { at: 'pilih' } | { at: 'tulis'; photo?: Photo; post?: Post };
const text = (e: unknown) => (e instanceof Error ? e.message : 'Terjadi kesalahan');

/** Besok pukul 19.00, atau jadwal lama bila belum lewat. */
function firstTime(post?: Post) {
  if (post && Date.parse(post.waktu) > Date.now()) return new Date(post.waktu);
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(19, 0, 0, 0);
  return d;
}

export function Schedule({ photos, onClose }: { photos: Photo[]; onClose: () => void }) {
  const [conn, setConn] = useState<Connection | null>();
  const [view, setView] = useState<View_>({ at: 'daftar' });
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [message, setMessage] = useState('');
  const locked = useRef(false); // sedang mengunggah, jangan keluar

  useEffect(() => { loadConnection().then(setConn); }, []);

  const load = useCallback(async () => {
    if (!conn) return;
    try { setPosts(await list(conn)); setMessage(''); } catch (e) { setMessage(text(e)); setPosts((p) => p ?? []); }
    try {
      const a = await account(conn);
      setName(a.username);
      setProblem(a.galat ? `Kunci Instagram bermasalah: ${a.galat}` : '');
    } catch (e) { setProblem(text(e)); }
  }, [conn]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (view.at !== 'daftar') return;
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load, view.at]);

  const back = () => {
    if (locked.current) return;
    if (view.at === 'daftar') onClose(); else setView({ at: 'daftar' });
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  if (conn === undefined) return <View style={s.screen} />;
  if (!conn) return <Connect onClose={onClose} onReady={(c) => { saveConnection(c); setConn(c); }} />;
  if (view.at === 'tulis') {
    return (
      <Compose
        key={view.photo?.id ?? view.post?.id} conn={conn} photo={view.photo} post={view.post} onBack={back}
        lock={(v) => { locked.current = v; }} onDone={() => { setView({ at: 'daftar' }); load(); }}
      />
    );
  }
  if (view.at === 'pilih') {
    return (
      <View style={s.screen}>
        <View style={s.bar}><Button title="Kembali" icon="chevron-left" onPress={back} /></View>
        <ScrollView contentContainerStyle={s.body}>
          <Text style={s.title} accessibilityRole="header">Pilih dari feed</Text>
          {photos.length === 0 && <Note>Feed masih kosong. Tambahkan foto atau video dulu.</Note>}
          <View style={s.grid}>
            {photos.map((p, i) => (
              <Pressable key={p.id} style={s.tile} accessibilityRole="button" accessibilityLabel={`${p.video ? 'Reels' : 'Foto'} ${i + 1}`}
                onPress={() => setView({ at: 'tulis', photo: p })}>
                <Image source={{ uri: storage.uri(p.thumb) }} style={s.fill} resizeMode="cover" />
                {p.video && <Text style={s.badge}>Reels</Text>}
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
    );
  }

  const waiting = posts?.filter((p) => p.status !== 'terposting').sort((a, b) => a.waktu.localeCompare(b.waktu)) ?? [];
  const posted = posts?.filter((p) => p.status === 'terposting') ?? [];
  const disconnect = () => Alert.alert('Putuskan server?', 'Jadwal di server tetap jalan. Untuk melihatnya lagi, masukkan kode akses.', [
    { text: 'Batal', style: 'cancel' },
    { text: 'Putuskan', style: 'destructive', onPress: () => { forgetConnection(); setConn(null); setPosts(null); setName(''); setProblem(''); } },
  ]);
  return (
    <View style={s.screen}>
      <View style={s.bar}>
        <Button title="Kembali" icon="chevron-left" onPress={back} />
        <Button title="Jadwalkan" kind="solid" icon="plus" onPress={() => setView({ at: 'pilih' })} />
      </View>
      <ScrollView contentContainerStyle={s.body}>
        <View>
          <Text style={s.title} accessibilityRole="header">Jadwal</Text>
          {name !== '' && <Note>Posting ke @{name}</Note>}
        </View>
        {(message || problem) !== '' && <Text style={s.warn} accessibilityLiveRegion="polite">{message || problem}</Text>}
        {!posts ? <ActivityIndicator color={C.ink} /> : waiting.length === 0 && (
          <Note>Belum ada yang dijadwalkan. Tekan Jadwalkan untuk memilih foto atau Reels dari feed.</Note>
        )}
        {waiting.map((p) => <Item key={p.id} post={p} onPress={() => setView({ at: 'tulis', post: p })} />)}
        {posted.length > 0 && <Text style={s.section}>Sudah terposting</Text>}
        {posted.map((p) => <Item key={p.id} post={p} onPress={p.tautan ? () => { Linking.openURL(p.tautan!); } : undefined} />)}
        <View style={{ alignItems: 'flex-start', marginLeft: -12 }}><Button title="Putuskan server" onPress={disconnect} /></View>
      </ScrollView>
    </View>
  );
}

function Item({ post, onPress }: { post: Post; onPress?: () => void }) {
  const d = new Date(post.waktu);
  return (
    <Pressable style={s.item} onPress={onPress} disabled={!onPress} accessibilityRole="button">
      <Text style={s.itemTitle}>{dayText(d)}, {timeText(d)}</Text>
      <Text style={s.itemText} numberOfLines={2}>{post.jenis === 'reel' ? 'Reels' : 'Foto'}. {post.caption || 'Tanpa caption'}</Text>
      {post.galat && post.status !== 'terposting' && (
        <Text style={s.warn}>{post.status === 'gagal' ? 'Gagal' : 'Akan dicoba lagi'}: {post.galat}</Text>
      )}
    </Pressable>
  );
}

function Connect({ onClose, onReady }: { onClose: () => void; onReady: (c: Connection) => void }) {
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [kode, setKode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const connect = async () => {
    const c = { server: server.trim(), kode: kode.trim() };
    if (!DEFAULT_SERVER && !/^https:\/\//.test(c.server)) { setMessage('Alamat server harus diawali https://'); return; }
    setBusy(true); setMessage('');
    try { await list(c); onReady(c); } catch (e) {
      setMessage(e instanceof ServerError && e.status === 401 ? 'Kode akses salah. Periksa huruf besar dan kecilnya.' : text(e));
    }
    setBusy(false);
  };
  return (
    <View style={s.screen}>
      <View style={s.bar}><Button title="Kembali" icon="chevron-left" onPress={onClose} /></View>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <Text style={s.title} accessibilityRole="header">Sambungkan server</Text>
        <Note>Server Anda yang memposting pada jamnya, jadi HP boleh mati. Kode akses adalah kode yang Anda buat sendiri di Supabase.</Note>
        {!DEFAULT_SERVER && (
          <TextInput style={s.input} value={server} onChangeText={setServer} placeholder="Alamat server" accessibilityLabel="Alamat server"
            placeholderTextColor={C.dim} autoCapitalize="none" autoCorrect={false} inputMode="url" />
        )}
        <TextInput style={s.input} value={kode} onChangeText={setKode} placeholder="Kode akses" accessibilityLabel="Kode akses"
          placeholderTextColor={C.dim} autoCapitalize="none" autoCorrect={false} secureTextEntry onSubmitEditing={connect} />
        {message !== '' && <Text style={s.warn} accessibilityLiveRegion="polite">{message}</Text>}
        <View style={{ alignItems: 'flex-start' }}><Button title={busy ? 'Menyambungkan' : 'Sambungkan'} kind="solid" disabled={busy || !kode.trim()} onPress={connect} /></View>
      </ScrollView>
    </View>
  );
}

function Compose({ conn, photo, post, onBack, onDone, lock }: {
  conn: Connection; photo?: Photo; post?: Post; onBack: () => void; onDone: () => void; lock: (v: boolean) => void;
}) {
  const [caption, setCaption] = useState(post?.caption ?? '');
  const [when, setWhen] = useState(() => firstTime(post));
  const [image, setImage] = useState('');
  const [step, setStep] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => { if (photo) preview(photo).then(setImage).catch((e) => setMessage(text(e))); }, [photo]);

  const run = async (job: () => Promise<unknown>, first: string) => {
    lock(true); setStep(first); setMessage('');
    try { await job(); lock(false); onDone(); } catch (e) { lock(false); setStep(''); setMessage(text(e)); }
  };
  const save = () => {
    if (when.getTime() < Date.now() + 2 * 60_000) { setMessage('Pilih waktu paling cepat 2 menit dari sekarang.'); return; }
    run(() => (photo ? schedule(conn, photo, caption, when, setStep) : change(conn, post!.id, caption, when)), photo ? 'Menyiapkan' : 'Menyimpan');
  };
  const cancel = () => Alert.alert('Hapus jadwal ini?', 'Foto atau video di feed Anda tidak ikut terhapus.', [
    { text: 'Batal', style: 'cancel' },
    { text: 'Hapus', style: 'destructive', onPress: () => { run(() => remove(conn, post!.id), 'Menghapus'); } },
  ]);
  const reel = photo ? !!photo.video : post?.jenis === 'reel';
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={s.bar}>
        <Button title="Kembali" icon="chevron-left" disabled={!!step} onPress={onBack} />
        <Button title={photo ? 'Jadwalkan' : 'Simpan'} kind="solid" icon={photo ? 'calendar' : 'check'} disabled={!!step} onPress={save} />
      </View>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <Text style={s.title} accessibilityRole="header">{photo ? (reel ? 'Jadwalkan Reels' : 'Jadwalkan foto') : 'Ubah jadwal'}</Text>
        {(step || message) !== '' && (
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }} accessibilityLiveRegion="polite">
            {step !== '' && <ActivityIndicator color={C.ink} />}
            <Text style={[s.warn, step !== '' && { color: C.ink }]}>{step ? `${step}. Biarkan aplikasi terbuka.` : message}</Text>
          </View>
        )}
        <View style={{ gap: 8, alignItems: 'flex-start' }}><Text style={s.label}>Waktu posting</Text><When value={when} onChange={(d) => { if (!step) setWhen(d); }} /></View>
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Caption</Text>
          <TextInput style={[s.input, s.caption]} value={caption} onChangeText={setCaption} multiline maxLength={2200} editable={!step}
            accessibilityLabel="Caption" placeholder="Tulis caption dan tagar" placeholderTextColor={C.dim} />
        </View>
        {photo && (
          <>
            {changesCrop(photo) && <Note>Posting otomatis Instagram menerima foto paling tinggi 4:5, jadi foto ini dipotong seperti di bawah. Di feed Anda ukurannya tidak berubah.</Note>}
            {image ? <Image source={{ uri: image }} style={[s.preview, { aspectRatio: reel ? 9 / 16 : photo.edit.aspect === '1:1' ? 1 : 4 / 5 }]} accessibilityLabel="Hasil yang akan diposting" /> : null}
          </>
        )}
        {post && <View style={{ alignItems: 'flex-start', marginLeft: -12 }}><Button title="Hapus jadwal" kind="danger" icon="trash-2" disabled={!!step} onPress={cancel} /></View>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.card },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 6 },
  body: { paddingHorizontal: 16, paddingBottom: 32, gap: 16 },
  title: { fontFamily: F.title, fontSize: 34, color: C.ink },
  section: { fontFamily: F.bold, fontSize: 18, color: C.ink, marginTop: 8 },
  label: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  warn: { flexShrink: 1, fontFamily: F.text, fontSize: 15, lineHeight: 21, color: C.red },
  item: { gap: 3, padding: 18, backgroundColor: C.paper, borderRadius: 24 },
  itemTitle: { fontFamily: F.bold, fontSize: 17, color: C.ink },
  itemText: { fontFamily: F.text, fontSize: 15, lineHeight: 21, color: C.dim },
  input: { minHeight: 48, paddingHorizontal: 16, backgroundColor: C.paper, borderRadius: 18, fontFamily: F.text, fontSize: 16, color: C.ink },
  caption: { minHeight: 120, paddingVertical: 12, textAlignVertical: 'top' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, borderRadius: 20, overflow: 'hidden' },
  tile: { width: '32.8%', aspectRatio: 3 / 4 },
  fill: { flex: 1, backgroundColor: C.line },
  badge: { position: 'absolute', right: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: C.ink, color: '#fff', fontFamily: F.bold, fontSize: 12 },
  preview: { width: '100%', maxWidth: 320, borderRadius: 20, backgroundColor: C.line },
});
