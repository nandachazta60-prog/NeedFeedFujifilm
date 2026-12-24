export const ASPECTS = [
  { id: '3:4', ratio: 3 / 4, hint: 'Feed' },
  { id: '4:5', ratio: 4 / 5, hint: 'Feed' },
  { id: '1:1', ratio: 1, hint: 'Kotak' },
  { id: '9:16', ratio: 9 / 16, hint: 'Cover Reels' },
] as const;
export type AspectId = (typeof ASPECTS)[number]['id'];
export const ratioOf = (id: AspectId) => ASPECTS.find((a) => a.id === id)!.ratio;

export const ADJUSTMENTS = [
  { id: 'exposure', name: 'Cahaya', min: -100 },
  { id: 'contrast', name: 'Kontras', min: -100 },
  { id: 'highlights', name: 'Highlight', min: -100 },
  { id: 'shadows', name: 'Bayangan', min: -100 },
  { id: 'temp', name: 'Suhu', min: -100 },
  { id: 'tint', name: 'Tint', min: -100 },
  { id: 'saturation', name: 'Saturasi', min: -100 },
  { id: 'fade', name: 'Pudar', min: 0 },
  { id: 'grain', name: 'Grain', min: 0 },
  { id: 'vignette', name: 'Vignette', min: 0 },
] as const;
export type AdjustId = (typeof ADJUSTMENTS)[number]['id'];

export type Edit = {
  preset: string;
  strength: number; // 0..100
  adjust: Record<AdjustId, number>;
  aspect: AspectId;
  rotation: 0 | 1 | 2 | 3;
  zoom: number; // 1..3
  cx: number; // 0..1, posisi potongan
  cy: number;
};

export const newEdit = (preset = 'classic-neg'): Edit => ({
  preset,
  strength: 100,
  adjust: {
    exposure: 0, contrast: 0, highlights: 0, shadows: 0, temp: 0,
    tint: 0, saturation: 0, fade: 0, grain: 0, vignette: 0,
  },
  aspect: '3:4', rotation: 0, zoom: 1, cx: 0.5, cy: 0.5,
});

export type Photo = { id: string; src: string; thumb: string; edit: Edit };

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
