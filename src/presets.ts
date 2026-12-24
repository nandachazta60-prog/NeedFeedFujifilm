/** Geser satu keluarga warna: hue (derajat), sat (pengali), light (tambah/kurang). */
type Band = [hue: number, sat: number, light: number];

export type Look = {
  contrast: number; // -1..1, kurva S di sekitar abu-abu tengah
  toe: number; // >0 bayangan lebih pekat, <0 bayangan lebih terbuka
  shoulder: number; // >0 highlight lebih lembut
  sat: number;
  black: [number, number, number]; // warna titik hitam
  white: [number, number, number]; // warna titik putih
  shadowTint: [number, number, number];
  highTint: [number, number, number];
  bands: { red: Band; yellow: Band; green: Band; cyan: Band; blue: Band; magenta: Band };
  mono: number; // 1 = hitam putih
  monoMix: [number, number, number]; // bobot R, G, B
  grain: number;
};

export type Preset = {
  id: string;
  name: string;
  note: string;
  label: [string, string]; // warna label kotak film
  look: Look;
};

const flat: Band = [0, 1, 0];
const base: Look = {
  contrast: 0, toe: 0, shoulder: 0, sat: 1,
  black: [0, 0, 0], white: [1, 1, 1],
  shadowTint: [0, 0, 0], highTint: [0, 0, 0],
  bands: { red: flat, yellow: flat, green: flat, cyan: flat, blue: flat, magenta: flat },
  mono: 0, monoMix: [0.3, 0.59, 0.11], grain: 0,
};
const look = (l: Partial<Look>): Look => ({ ...base, ...l });

// Racikan sendiri yang meniru karakter tiap film, bukan profil resmi Fujifilm atau Kodak.
export const PRESETS: Preset[] = [
  {
    id: 'original', name: 'Asli', note: 'Tanpa preset',
    label: ['#8C9290', '#C9CDCB'], look: base,
  },
  {
    id: 'classic-neg', name: 'Classic Negative', note: 'Hangat, merah menonjol, bayangan kehijauan',
    label: ['#1F6B4A', '#D9482B'],
    look: look({
      contrast: 0.38, toe: 0.1, shoulder: 0.25, sat: 0.86,
      black: [0.035, 0.05, 0.042], white: [0.985, 0.972, 0.94],
      shadowTint: [-0.018, 0.016, 0.0], highTint: [0.022, 0.008, -0.03],
      bands: {
        red: [3, 1.18, -0.015], yellow: [4, 0.88, 0], green: [14, 0.72, -0.03],
        cyan: [-8, 0.75, -0.02], blue: [-14, 0.78, -0.02], magenta: [8, 0.9, 0],
      },
      grain: 0.1,
    }),
  },
  {
    id: 'classic-chrome', name: 'Classic Chrome', note: 'Warna kalem, bayangan tegas',
    label: ['#5E6B73', '#B5653A'],
    look: look({
      contrast: 0.22, toe: 0.38, shoulder: 0.2, sat: 0.72,
      white: [0.985, 0.985, 0.975], shadowTint: [-0.006, 0, 0.008], highTint: [0.008, 0.003, -0.008],
      bands: {
        red: [5, 0.92, -0.025], yellow: [-4, 0.9, -0.01], green: [-10, 0.78, -0.035],
        cyan: [-6, 0.85, -0.03], blue: [-9, 0.88, -0.045], magenta: [6, 0.8, -0.01],
      },
    }),
  },
  {
    id: 'kodachrome-64', name: 'Kodachrome 64', note: 'Merah dan kuning kaya, biru dalam',
    label: ['#F2B705', '#C8201D'],
    look: look({
      contrast: 0.42, toe: 0.28, shoulder: 0.12, sat: 0.98,
      black: [0.012, 0.008, 0.006], white: [1, 0.99, 0.965],
      shadowTint: [0.006, -0.002, -0.004], highTint: [0.016, 0.007, -0.016],
      bands: {
        red: [-3, 1.22, -0.03], yellow: [-6, 1.12, 0], green: [-8, 0.8, -0.04],
        cyan: [2, 0.92, -0.04], blue: [-9, 0.98, -0.045], magenta: [-6, 1, -0.02],
      },
      grain: 0.05,
    }),
  },
  {
    id: 'reggies-portra', name: "Reggie's Portra", note: 'Cerah dan hangat, kulit lembut',
    label: ['#E9A15B', '#7C5AA6'],
    look: look({
      contrast: 0.1, toe: -0.18, shoulder: 0.42, sat: 0.88,
      black: [0.03, 0.026, 0.022], white: [1, 0.985, 0.95],
      shadowTint: [0.004, 0.004, -0.004], highTint: [0.03, 0.014, -0.028],
      bands: {
        red: [6, 0.95, 0.02], yellow: [-4, 0.95, 0.012], green: [-12, 0.72, 0.005],
        cyan: [-10, 0.78, 0.01], blue: [-10, 0.8, 0.01], magenta: [10, 0.85, 0.01],
      },
      grain: 0.07,
    }),
  },
  {
    id: 'nostalgic-neg', name: 'Nostalgic Negative', note: 'Highlight kekuningan, bayangan kaya warna',
    label: ['#C98A2B', '#6B3A22'],
    look: look({
      contrast: 0.12, toe: 0.12, shoulder: 0.38, sat: 0.96,
      black: [0.03, 0.018, 0.014], white: [0.995, 0.965, 0.885],
      shadowTint: [0.014, 0.002, -0.006], highTint: [0.045, 0.02, -0.055],
      bands: {
        red: [5, 1.08, -0.01], yellow: [-7, 1.08, 0], green: [-16, 0.8, -0.015],
        cyan: [-12, 0.72, 0], blue: [-10, 0.75, -0.01], magenta: [12, 0.9, 0],
      },
      grain: 0.05,
    }),
  },
  {
    id: 'astia', name: 'Astia', note: 'Lembut, halus untuk potret',
    label: ['#D98FA3', '#4E8FB8'],
    look: look({
      contrast: 0.02, toe: -0.1, shoulder: 0.32, sat: 1.04,
      white: [1, 0.995, 0.99], highTint: [0.01, 0.0, 0.002],
      bands: {
        red: [2, 0.94, 0.02], yellow: [-2, 0.96, 0.01], green: [2, 1.06, 0],
        cyan: [0, 1.06, 0], blue: [2, 1.08, -0.005], magenta: [0, 1, 0.01],
      },
    }),
  },
  {
    id: 'monochrome', name: 'Monochrome', note: 'Hitam putih netral dan halus',
    label: ['#2B2E2D', '#A9AEAC'],
    look: look({ contrast: 0.12, shoulder: 0.15, mono: 1 }),
  },
  {
    id: 'tmax-400', name: 'Kodak T-Max 400', note: 'Hitam putih kontras, butiran halus',
    label: ['#F2B705', '#1D1F1E'],
    look: look({
      contrast: 0.45, toe: 0.2, shoulder: 0.1, mono: 1,
      monoMix: [0.4, 0.44, 0.16], black: [0.015, 0.015, 0.015], grain: 0.2,
    }),
  },
];

export const presetById = (id: string) => PRESETS.find((p) => p.id === id) ?? PRESETS[0];
