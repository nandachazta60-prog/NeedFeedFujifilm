import { requireNativeModule } from 'expo';
import { File } from 'expo-file-system';
import type { ExportJob, VideoInfo } from './video.types';

const native = requireNativeModule('SelarasVideo');

export const info = (uri: string): Promise<VideoInfo> => native.info(uri);
export const frame = (uri: string, seconds: number, maxEdge: number): Promise<string> => native.frame(uri, seconds, maxEdge);

export async function exportVideo(job: ExportJob, onProgress: (v: number) => void) {
  const sub = native.addListener('onProgress', (e: { value: number }) => onProgress(e.value));
  try {
    const { lut, ...options } = job;
    const uri: string = await native.export(options, lut);
    return { uri, mime: 'video/mp4', dispose: () => new File(uri).delete() };
  } finally {
    sub.remove();
  }
}
export const cancelExport = () => { native.cancel(); };
