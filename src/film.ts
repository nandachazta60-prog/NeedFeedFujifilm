import { requireNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import type { FilmJob } from './film.types';

const native = requireNativeModule('SelarasVideo');
const missing = 'Template ini belum tersedia di iPhone';

/** Peta objek utama 320x320 dari piksel RGBA berukuran sama. */
export async function segment(rgba: Uint8Array): Promise<Uint8Array> {
  if (!native.segment) throw new Error(missing);
  return native.segment(rgba);
}

export async function exportFilm(job: FilmJob, onProgress: (v: number) => void) {
  if (!native.film) throw new Error(missing);
  const files: File[] = [];
  const stamp = Date.now();
  const save = (name: string, data: string | Uint8Array) => {
    const f = new File(Paths.cache, `film-${stamp}-${name}`);
    f.create({ overwrite: true });
    if (typeof data === 'string') f.writeSync(data, { encoding: 'base64' }); else f.writeSync(data);
    files.push(f);
    return f.uri;
  };
  const sub = native.addListener('onProgress', (e: { value: number }) => onProgress(0.3 + 0.7 * e.value));
  try {
    const { shots, frames, ...options } = job;
    const saved = [];
    for (const [i, s] of shots.entries()) {
      saved.push({ photo: save(`${i}.jpg`, s.photo()), mask: save(`${i}.mask`, s.mask), far: save(`${i}.far`, s.far) });
      onProgress(((i + 1) / shots.length) * 0.3);
      await new Promise((r) => setTimeout(r, 0));
    }
    const uri: string = await native.film({ ...options, shots: saved }, new Uint8Array(frames.buffer, frames.byteOffset, frames.byteLength));
    return { uri, mime: 'video/mp4' };
  } finally {
    sub.remove();
    files.forEach((f) => { if (f.exists) f.delete(); });
  }
}
export const cancelFilm = () => { native.cancelFilm?.(); };
