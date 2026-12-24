export type VideoInfo = { width: number; height: number; duration: number };
export type ExportJob = {
  uri: string;
  start: number;
  end: number;
  muted: boolean;
  crop: [number, number, number, number];
  lut: Uint8Array;
  overlay: string; // PNG base64
  width: number;
  height: number;
  bitrate?: number; // bit per detik; kosong berarti pilihan perangkat
};
