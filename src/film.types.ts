export type FilmJob = {
  width: number; height: number; grid: [number, number]; fps: number; colors: number[]; // krem lalu warna siluet, 0..1
  vertex: string; fragment: string;
  shots: { photo: () => string; mask: Uint8Array; far: Uint8Array }[]; // foto JPEG base64, dua tekstur RGBA
  frames: Float32Array; // 12 angka per bingkai
};
