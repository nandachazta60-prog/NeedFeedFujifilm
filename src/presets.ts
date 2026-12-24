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
  group: 'semua' | 'fuji' | 'klasik' | 'mono';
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
    id: 'original', group: 'semua', name: 'Asli', note: 'Tanpa preset',
    label: ['#8C9290', '#C9CDCB'], look: base,
  },
  {
    id: 'classic-neg', group: 'fuji', name: 'Classic Negative', note: 'Hangat, merah menonjol, bayangan kehijauan',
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
    id: 'classic-chrome', group: 'fuji', name: 'Classic Chrome', note: 'Warna kalem, bayangan tegas',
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
    id: 'kodachrome-64', group: 'klasik', name: 'Kodachrome 64', note: 'Merah dan kuning kaya, biru dalam',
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
    id: 'reggies-portra', group: 'klasik', name: "Reggie's Portra", note: 'Cerah dan hangat, kulit lembut',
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
    id: 'nostalgic-neg', group: 'fuji', name: 'Nostalgic Negative', note: 'Highlight kekuningan, bayangan kaya warna',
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
    id: 'astia', group: 'fuji', name: 'Astia', note: 'Lembut, halus untuk potret',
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
    id: 'provia', group: 'fuji', name: 'Provia', note: 'Netral dan segar, cocok untuk apa saja',
    label: ['#1C5FA8', '#E8EDF0'],
    look: look({
      contrast: 0.18, toe: 0.06, shoulder: 0.15, sat: 1.06,
      bands: { ...base.bands, green: [-2, 1.02, -0.01], blue: [-2, 1.06, -0.015] },
    }),
  },
  {
    id: 'velvia', group: 'fuji', name: 'Velvia', note: 'Sangat jenuh, untuk alam dan langit',
    label: ['#6A2C91', '#F08A24'],
    look: look({
      contrast: 0.42, toe: 0.22, shoulder: 0.1, sat: 1.24,
      bands: {
        red: [-2, 1.12, -0.02], yellow: [-3, 1.1, 0], green: [-4, 1.14, -0.03],
        cyan: [0, 1.08, -0.025], blue: [-3, 1.14, -0.045], magenta: [4, 1.14, -0.02],
      },
    }),
  },
  {
    id: 'reala-ace', group: 'fuji', name: 'Reala Ace', note: 'Warna setia, gradasi halus',
    label: ['#2E8C8A', '#F4C54A'],
    look: look({
      contrast: 0.2, toe: 0.08, shoulder: 0.24, sat: 0.97,
      white: [1, 0.997, 0.988], highTint: [0.006, 0.003, -0.006],
      bands: { ...base.bands, red: [2, 1.02, 0], green: [4, 0.94, -0.005], blue: [-4, 0.96, -0.01] },
    }),
  },
  {
    id: 'pro-neg-hi', group: 'fuji', name: 'Pro Neg. Hi', note: 'Potret dengan kontras sedikit tegas',
    label: ['#A85A4A', '#E6CFC2'],
    look: look({
      contrast: 0.2, toe: 0.1, shoulder: 0.28, sat: 0.86, white: [0.995, 0.99, 0.98],
      bands: { ...base.bands, red: [3, 0.97, 0.008], yellow: [-2, 0.92, 0], green: [4, 0.85, -0.01], blue: [-4, 0.88, -0.01] },
    }),
  },
  {
    id: 'pro-neg-std', group: 'fuji', name: 'Pro Neg. Std', note: 'Potret paling lembut dan tenang',
    label: ['#D2A08C', '#8A9BA3'],
    look: look({
      contrast: -0.04, toe: -0.06, shoulder: 0.34, sat: 0.8,
      black: [0.012, 0.012, 0.014], white: [0.99, 0.985, 0.975],
      bands: { ...base.bands, red: [3, 0.95, 0.015], yellow: [-2, 0.9, 0.005], green: [4, 0.82, 0], blue: [-4, 0.85, 0] },
    }),
  },
  {
    id: 'eterna', group: 'fuji', name: 'Eterna', note: 'Sinematik, pudar dan teduh',
    label: ['#4A5D57', '#9DB0A5'],
    look: look({
      contrast: -0.14, toe: -0.14, shoulder: 0.42, sat: 0.68,
      black: [0.028, 0.032, 0.034], white: [0.965, 0.968, 0.95],
      shadowTint: [-0.006, 0.002, 0.006], highTint: [0.004, 0.006, -0.008],
      bands: { ...base.bands, red: [3, 0.95, 0], green: [8, 0.82, -0.01], cyan: [-4, 0.9, 0], blue: [-8, 0.86, -0.01] },
    }),
  },
  {
    id: 'eterna-bleach', group: 'fuji', name: 'Eterna Bleach Bypass', note: 'Kontras keras, warna nyaris hilang',
    label: ['#3C4245', '#C9D0D2'],
    look: look({
      contrast: 0.52, toe: 0.16, shoulder: 0.14, sat: 0.42,
      black: [0.012, 0.014, 0.016], white: [0.99, 0.992, 0.985], shadowTint: [-0.006, 0.0, 0.006],
      grain: 0.08,
    }),
  },
  {
    id: 'superia-400', group: 'klasik', name: 'Fuji Superia 400', note: 'Foto harian, hijau dan merah ceria',
    label: ['#0B8A4B', '#E4352B'],
    look: look({
      contrast: 0.26, toe: 0.06, shoulder: 0.24, sat: 1.02,
      black: [0.022, 0.034, 0.026], white: [0.995, 0.985, 0.955],
      shadowTint: [-0.012, 0.012, 0.002], highTint: [0.014, 0.004, -0.014],
      bands: {
        red: [2, 1.12, 0], yellow: [3, 0.98, 0], green: [10, 1.0, -0.015],
        cyan: [-4, 0.92, -0.01], blue: [-8, 0.95, -0.02], magenta: [4, 1.02, 0],
      },
      grain: 0.14,
    }),
  },
  {
    id: 'pro-400h', group: 'klasik', name: 'Fuji Pro 400H', note: 'Terang dan sejuk, hijau pastel',
    label: ['#7FBFA6', '#EFB6A8'],
    look: look({
      contrast: 0.04, toe: -0.2, shoulder: 0.44, sat: 0.84,
      black: [0.026, 0.032, 0.034], white: [0.99, 0.995, 0.985],
      shadowTint: [-0.006, 0.008, 0.008], highTint: [0.008, 0.004, -0.002],
      bands: {
        red: [4, 0.96, 0.02], yellow: [2, 0.86, 0.015], green: [18, 0.78, 0.03],
        cyan: [-8, 0.88, 0.03], blue: [-12, 0.85, 0.025], magenta: [4, 0.88, 0.02],
      },
      grain: 0.06,
    }),
  },
  {
    id: 'monochrome', group: 'mono', name: 'Monochrome', note: 'Hitam putih netral dan halus',
    label: ['#2B2E2D', '#A9AEAC'],
    look: look({ contrast: 0.12, shoulder: 0.15, mono: 1 }),
  },
  {
    id: 'acros', group: 'mono', name: 'Acros', note: 'Hitam pekat, detail halus',
    label: ['#111513', '#D8DCDA'],
    look: look({ contrast: 0.3, toe: 0.12, shoulder: 0.28, mono: 1, monoMix: [0.28, 0.58, 0.14], grain: 0.08 }),
  },
  {
    id: 'acros-ye', group: 'mono', name: 'Acros + Ye', note: 'Filter kuning, langit sedikit gelap',
    label: ['#111513', '#F2C21A'],
    look: look({ contrast: 0.32, toe: 0.12, shoulder: 0.26, mono: 1, monoMix: [0.42, 0.55, 0.03], grain: 0.08 }),
  },
  {
    id: 'acros-r', group: 'mono', name: 'Acros + R', note: 'Filter merah, langit dramatis',
    label: ['#111513', '#D3322A'],
    look: look({ contrast: 0.38, toe: 0.14, shoulder: 0.24, mono: 1, monoMix: [0.76, 0.22, 0.02], grain: 0.08 }),
  },
  {
    id: 'acros-g', group: 'mono', name: 'Acros + G', note: 'Filter hijau, kulit lebih tegas',
    label: ['#111513', '#2F9E5B'],
    look: look({ contrast: 0.3, toe: 0.12, shoulder: 0.26, mono: 1, monoMix: [0.1, 0.8, 0.1], grain: 0.08 }),
  },
  {
    id: 'sepia', group: 'mono', name: 'Sepia', note: 'Cokelat hangat foto lama',
    label: ['#6E4A2A', '#E3C79A'],
    look: look({
      contrast: 0.1, toe: -0.05, shoulder: 0.25, mono: 1,
      black: [0.085, 0.05, 0.025], white: [1, 0.945, 0.83], shadowTint: [0.02, 0.004, -0.014], highTint: [0.01, 0.0, -0.012],
    }),
  },
  {
    id: 'tmax-400', group: 'mono', name: 'Kodak T-Max 400', note: 'Hitam putih kontras, butiran halus',
    label: ['#F2B705', '#1D1F1E'],
    look: look({
      contrast: 0.45, toe: 0.2, shoulder: 0.1, mono: 1,
      monoMix: [0.4, 0.44, 0.16], black: [0.015, 0.015, 0.015], grain: 0.2,
    }),
  },
];

export const GROUPS = [
  { id: 'semua', name: 'Semua' }, { id: 'fuji', name: 'Fujifilm' }, { id: 'klasik', name: 'Film klasik' }, { id: 'mono', name: 'Hitam putih' },
] as const;
export type GroupId = (typeof GROUPS)[number]['id'];

export const presetById = (id: string) => PRESETS.find((p) => p.id === id) ?? PRESETS[0];
