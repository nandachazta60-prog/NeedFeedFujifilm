import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

function temp(base64: string) {
  const f = new File(Paths.cache, `selaras-${Date.now()}.jpg`);
  f.create();
  f.writeSync(base64, { encoding: 'base64' });
  return f;
}

/** Simpan ke galeri. Mengembalikan pesan untuk pengguna. */
export async function saveFile(uri: string): Promise<string> {
  const { granted } = await requestPermissionsAsync(true);
  if (!granted) return 'Izinkan akses galeri di Pengaturan HP, lalu simpan lagi.';
  await Asset.create(uri);
  return 'Tersimpan di galeri';
}
export async function saveToGallery(base64: string): Promise<string> {
  const f = temp(base64);
  try { return await saveFile(f.uri); } finally { f.delete(); }
}

export async function shareFile(uri: string, mimeType: string) {
  if (!(await isAvailableAsync())) throw new Error('Berbagi tidak tersedia di perangkat ini');
  await shareAsync(uri, { mimeType, UTI: mimeType === 'video/mp4' ? 'public.mpeg-4' : 'public.jpeg' });
}
export const share = (base64: string) => shareFile(temp(base64).uri, 'image/jpeg');
export const canShare = true;
export const download = async (_: string, __ = ''): Promise<string> => '';
