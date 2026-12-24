import { File, Paths, UploadType } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { type Photo } from './edit';
import { decode, reelJob, renderJpeg } from './render';
import * as storage from './storage';
import { exportVideo, frame } from './video';

/** Penghubung ke server posting (supabase/functions/jadwal). Kunci Instagram hanya ada di server. */
export const canSchedule = true;
export const DEFAULT_SERVER = process.env.EXPO_PUBLIC_SELARAS_SERVER ?? '';
export type Connection = { server: string; kode: string };
export type Post = {
  id: string; jenis: 'foto' | 'reel'; caption: string; waktu: string;
  status: 'terjadwal' | 'terposting' | 'gagal'; galat: string | null; tautan: string | null; percobaan: number;
};
export class ServerError extends Error { constructor(message: string, public status: number) { super(message); } }

const KEY = 'server-posting';
export async function loadConnection(): Promise<Connection | null> {
  try { return JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null'); } catch { return null; }
}
export const saveConnection = (c: Connection) => SecureStore.setItemAsync(KEY, JSON.stringify(c));
export const forgetConnection = () => SecureStore.deleteItemAsync(KEY);

async function call<T>(c: Connection, aksi: string, body: object = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(c.server, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-kode': c.kode }, body: JSON.stringify({ aksi, ...body }),
    });
  } catch { throw new ServerError('Server tidak bisa dihubungi. Periksa internet Anda.', 0); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ServerError(j.galat ?? `Server menjawab ${r.status}`, r.status);
  return j;
}
export const account = (c: Connection) => call<{ username: string; galat: string | null }>(c, 'akun');
export const list = (c: Connection) => call<Post[]>(c, 'daftar');
export const change = (c: Connection, id: string, caption: string, waktu: Date) => call<Post>(c, 'ubah', { id, caption, waktu: waktu.toISOString() });
export const remove = (c: Connection, id: string) => call(c, 'hapus', { id });

const LIMIT = 50 * 1024 * 1024; // batas unggahan server
const MAX_SECONDS = 180;

/** Foto terjadwal dipotong ke rasio yang diterima Instagram untuk posting otomatis: 4:5 sampai 1.91:1. */
const postEdit = (p: Photo) => (p.edit.aspect === '1:1' ? p.edit : { ...p.edit, aspect: '4:5' as const });
export const changesCrop = (p: Photo) => !p.video && p.edit.aspect !== '1:1' && p.edit.aspect !== '4:5';

export const preview = async (p: Photo) =>
  `data:image/jpeg;base64,${renderJpeg(decode(await storage.read(p.src)), p.video ? p.edit : postEdit(p), 720, 85)}`;

function temp(base64: string) {
  const f = new File(Paths.cache, `kirim-${Date.now()}.jpg`);
  f.create();
  f.writeSync(base64, { encoding: 'base64' });
  return f;
}
async function send(url: string, file: File, type: string, onProgress?: (v: number) => void) {
  const r = await file.upload(url, {
    httpMethod: 'PUT', uploadType: UploadType.BINARY_CONTENT, headers: { 'Content-Type': type },
    onProgress: (e) => { if (e.totalBytes > 0) onProgress?.(e.bytesSent / e.totalBytes); },
  }).catch(() => { throw new Error('Unggahan terputus. Periksa internet lalu coba lagi.'); });
  if (r.status >= 300) throw new Error(`File ditolak server (${r.status}). Coba lagi.`);
}

/** Buat hasil akhir, unggah, lalu masukkan ke antrean. */
export async function schedule(c: Connection, p: Photo, caption: string, waktu: Date, tell: (step: string) => void) {
  const made: File[] = [];
  let id = '';
  try {
    if (p.video) {
      const seconds = p.video.end - p.video.start;
      if (seconds < 3) throw new Error('Reels minimal 3 detik. Perpanjang durasinya dulu.');
      if (seconds > MAX_SECONDS) throw new Error('Reels terjadwal paling lama 3 menit. Potong videonya dulu.');
      const uri = storage.fileUri(p.video.file);
      // Sisakan ruang untuk suara dan lonjakan encoder agar file tetap di bawah 50 MB.
      const bitrate = Math.min(8_000_000, Math.floor((42 * 8 * 1024 * 1024) / seconds) - 200_000);
      const video = await exportVideo({ ...reelJob(uri, p.video, p.edit), bitrate }, (v) => tell(`Membuat video ${Math.round(v * 100)}%`));
      made.push(new File(video.uri));
      made.push(temp(renderJpeg(decode(await frame(uri, p.video.cover, 4096)), p.edit, 1080, 92)));
      if (made[0].size > LIMIT) throw new Error('Videonya masih di atas 50 MB. Potong lebih pendek.');
    } else {
      tell('Menyiapkan foto');
      made.push(temp(renderJpeg(decode(await storage.read(p.src)), postEdit(p), 1440, 92)));
    }
    const slot = await call<{ id: string; berkas: string; cover: string | null }>(
      c, 'buat', { jenis: p.video ? 'reel' : 'foto', caption, waktu: waktu.toISOString() });
    id = slot.id;
    await send(slot.berkas, made[0], p.video ? 'video/mp4' : 'image/jpeg', (v) => tell(`Mengunggah ${Math.round(v * 100)}%`));
    if (slot.cover) await send(slot.cover, made[1], 'image/jpeg');
    tell('Menyimpan jadwal');
    return await call<Post>(c, 'siap', { id });
  } catch (e) {
    if (id) await remove(c, id).catch(() => {});
    throw e;
  } finally {
    made.forEach((f) => { if (f.exists) f.delete(); });
  }
}
