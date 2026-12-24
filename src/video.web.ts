import { VideoPainter } from './painter.web';
import type { ExportJob, VideoInfo } from './video.types';

const once = (el: HTMLVideoElement, name: string) =>
  new Promise<void>((resolve, reject) => {
    const done = () => { clean(); resolve(); };
    const fail = () => { clean(); reject(new Error('Browser ini tidak bisa membuka video tersebut')); };
    const clean = () => { el.removeEventListener(name, done); el.removeEventListener('error', fail); };
    el.addEventListener(name, done);
    el.addEventListener('error', fail);
  });

async function open(uri: string) {
  const el = document.createElement('video');
  el.playsInline = true;
  el.muted = true;
  el.preload = 'auto';
  const ready = once(el, 'loadeddata');
  el.src = uri;
  el.load();
  await ready;
  return el;
}
async function seek(el: HTMLVideoElement, seconds: number) {
  const ready = once(el, 'seeked');
  el.currentTime = seconds;
  await ready;
}
const close = (el: HTMLVideoElement) => { el.pause(); el.removeAttribute('src'); el.load(); };

export async function info(uri: string): Promise<VideoInfo> {
  const el = await open(uri);
  // Rekaman browser kadang tidak mencatat durasi sampai dibaca sampai ujung.
  if (!Number.isFinite(el.duration)) await seek(el, 1e7);
  const out = { width: el.videoWidth, height: el.videoHeight, duration: Number.isFinite(el.duration) ? el.duration : el.currentTime };
  close(el);
  if (!out.width) throw new Error('File ini tidak berisi video');
  return out;
}

export async function frame(uri: string, seconds: number, maxEdge: number): Promise<string> {
  const el = await open(uri);
  await seek(el, Math.max(0.001, seconds));
  const k = Math.min(1, maxEdge / Math.max(el.videoWidth, el.videoHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(el.videoWidth * k);
  c.height = Math.round(el.videoHeight * k);
  c.getContext('2d')!.drawImage(el, 0, 0, c.width, c.height);
  close(el);
  return c.toDataURL('image/jpeg', 0.92).split(',')[1];
}

let stop: (() => void) | null = null;
export const cancelExport = () => stop?.();

/** Browser merekam sambil memutar, jadi lamanya sama dengan durasi video. */
export async function exportVideo(job: ExportJob, onProgress: (v: number) => void) {
  const types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const mime = typeof MediaRecorder === 'undefined' ? undefined : types.find((t) => MediaRecorder.isTypeSupported(t));
  if (!mime) throw new Error('Browser ini tidak bisa membuat video. Pakai aplikasi Android.');

  const el = await open(job.uri);
  const canvas = document.createElement('canvas');
  canvas.width = job.width;
  canvas.height = job.height;
  const painter = new VideoPainter(canvas);
  let audio: AudioContext | null = null;
  try {
    painter.setTable(job.lut);
    await painter.setOverlay(job.overlay);
    await seek(el, Math.max(0.001, job.start));
    painter.draw(el, job.crop);

    const stream = canvas.captureStream(30);
    if (!job.muted) {
      audio = new AudioContext();
      const out = audio.createMediaStreamDestination();
      el.muted = false;
      audio.createMediaElementSource(el).connect(out);
      stream.addTrack(out.stream.getAudioTracks()[0]);
      await audio.resume();
    }
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000, audioBitsPerSecond: 192_000 });
    const parts: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const finished = new Promise<void>((r) => { recorder.onstop = () => r(); });

    let cancelled = false;
    stop = () => { cancelled = true; };
    recorder.start(1000);
    await el.play();
    await new Promise<void>((resolve) => {
      const tick = () => {
        painter.draw(el, job.crop);
        onProgress(Math.min(1, (el.currentTime - job.start) / (job.end - job.start)));
        if (cancelled || el.ended || el.currentTime >= job.end) resolve();
        else requestAnimationFrame(tick);
      };
      tick();
    });
    el.pause();
    recorder.stop();
    await finished;
    if (cancelled) throw new Error('Dibatalkan');
    const uri = URL.createObjectURL(new Blob(parts, { type: mime.split(';')[0] }));
    return { uri, mime: mime.split(';')[0], dispose: () => URL.revokeObjectURL(uri) };
  } finally {
    stop = null;
    audio?.close();
    painter.dispose();
    close(el);
  }
}
