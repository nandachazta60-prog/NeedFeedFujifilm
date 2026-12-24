import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

function temp(base64: string) {
  const f = new File(Paths.cache, `selaras-${Date.now()}.jpg`);
  f.create();
  f.write(base64, { encoding: 'base64' });
  return f;
}

/** Simpan ke galeri. Mengembalikan pesan untuk pengguna. */
export async function saveToGallery(base64: string): Promise<string> {
  const { granted } = await requestPermissionsAsync(true);
  if (!granted) return 'Izinkan akses galeri di Pengaturan HP, lalu simpan lagi.';
  const f = temp(base64);
  try { await Asset.create(f.uri); } finally { f.delete(); }
  return 'Tersimpan di galeri';
}

export async function share(base64: string) {
  if (!(await isAvailableAsync())) throw new Error('Berbagi tidak tersedia di perangkat ini');
  await shareAsync(temp(base64).uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg' });
}
export const canShare = true;
export const download = async (_: string): Promise<string> => '';
