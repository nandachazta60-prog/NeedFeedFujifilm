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
  midTint: [number, number, number]; // warna nada tengah
  highTint: [number, number, number];
  bands: { red: Band; yellow: Band; green: Band; cyan: Band; blue: Band; magenta: Band };
  mono: number; // 1 = hitam putih
  monoMix: [number, number, number]; // bobot R, G, B
  grain: number;
  gain: number; // flash: naiknya terang, dalam stop
  fall: number; // flash: gelapnya pinggir, 0..1
  glow: number; // pendar di bagian terang, hanya foto
  scan: number; // garis dan geser warna pita video, hanya foto
  leak: number; // cahaya bocor di pinggir, hanya foto
};

export type Preset = {
  id: string;
  name: string;
  note: string;
  group: 'semua' | 'fuji' | 'kamera' | 'ricoh' | 'flash' | 'klasik' | 'mono';
  label: [string, string]; // warna label kotak film
  look: Look;
};

const flat: Band = [0, 1, 0];
const base: Look = {
  contrast: 0, toe: 0, shoulder: 0, sat: 1,
  black: [0, 0, 0], white: [1, 1, 1],
  shadowTint: [0, 0, 0], midTint: [0, 0, 0], highTint: [0, 0, 0],
  bands: { red: flat, yellow: flat, green: flat, cyan: flat, blue: flat, magenta: flat },
  mono: 0, monoMix: [0.3, 0.59, 0.11], grain: 0,
  gain: 0, fall: 0, glow: 0, scan: 0, leak: 0,
};
const look = (l: Partial<Look>): Look => ({ ...base, ...l });

// Racikan sendiri yang meniru karakter tiap film, bukan profil resmi pembuatnya.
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
    id: 'ricoh-flash', group: 'ricoh', name: 'Ricoh GR Flash', note: 'Subjek terang, latar hitam, warna kalem',
    label: ['#17181A', '#E8452C'],
    look: look({ gain: 1.05, fall: 0.72, contrast: 0.36, toe: 0.56, shoulder: 0.42, sat: 0.86, white: [0.945, 0.945, 0.94], shadowTint: [0.001, -0.001, 0.004], midTint: [0.000, 0.003, -0.028], highTint: [-0.002, 0.001, 0.001], bands: { red: [0, 1, -0.025], yellow: [-9, 0.88, -0.01], green: [6, 0.6, 0.01], cyan: [-8, 0.6, -0.01], blue: [-6, 0.62, -0.03], magenta: [8, 0.8, -0.01] }, grain: 0.24 }),
  },
  {
    id: 'ricoh-flash-malam', group: 'ricoh', name: 'Ricoh Flash Malam', note: 'Latar hampir hitam, warna dingin',
    label: ['#0C1626', '#7FB2E8'],
    look: look({ gain: 1.75, fall: 0.86, contrast: 0.56, toe: 0.58, shoulder: 0.04, sat: 0.9, white: [0.975, 0.99, 1], shadowTint: [-0.012, 0.0, 0.02], highTint: [-0.012, 0.002, 0.014], bands: { red: [-2, 1.08, -0.01], yellow: [-4, 0.9, 0], green: [8, 0.78, -0.05], cyan: [4, 0.95, -0.05], blue: [-2, 1.02, -0.055], magenta: [0, 0.95, 0] }, grain: 0.18 }),
  },
  {
    id: 'ricoh-flash-negatif', group: 'ricoh', name: 'Ricoh Flash Negatif', note: 'Flash terang dengan warna film pudar',
    label: ['#C9788A', '#17181A'],
    look: look({ gain: 1.5, fall: 0.6, contrast: 0.26, toe: 0.16, shoulder: 0.22, sat: 0.84, black: [0.036, 0.03, 0.036], white: [0.992, 0.98, 0.965], shadowTint: [0.004, -0.004, 0.01], highTint: [0.018, 0.002, -0.006], bands: { red: [-2, 1.08, 0.01], yellow: [-6, 0.92, 0.01], green: [14, 0.74, -0.01], cyan: [-6, 0.86, 0], blue: [-8, 0.88, -0.01], magenta: [0, 1.02, 0.01] }, grain: 0.14 }),
  },
  {
    id: 'mono-flash', group: 'ricoh', name: 'Ricoh Flash B&W', note: 'Kontras keras gaya foto jalanan',
    label: ['#0F1110', '#FFFFFF'],
    look: look({ gain: 1.55, fall: 0.66, contrast: 0.68, toe: 0.36, shoulder: 0.02, mono: 1, monoMix: [0.42, 0.48, 0.1], grain: 0.34 }),
  },
  {
    id: 'gr-positive', group: 'ricoh', name: 'GR Positive Film', note: 'Jenuh dan kontras, biru pekat',
    label: ['#1E2A44', '#E8452C'],
    look: look({ contrast: 0.42, toe: 0.3, shoulder: 0.12, sat: 1.04, shadowTint: [-0.008, 0, 0.012], highTint: [0.012, 0.004, -0.012], bands: { red: [-2, 1.14, -0.025], yellow: [-5, 1.04, 0], green: [6, 0.86, -0.045], cyan: [4, 1.0, -0.045], blue: [-4, 1.08, -0.05], magenta: [0, 1, -0.01] } }),
  },
  {
    id: 'gr-negative', group: 'ricoh', name: 'GR Negative Film', note: 'Lembut, sedikit magenta dan pudar',
    label: ['#C9788A', '#5F8F86'],
    look: look({ contrast: 0.06, toe: -0.12, shoulder: 0.34, sat: 0.84, black: [0.045, 0.036, 0.042], white: [0.985, 0.972, 0.955], shadowTint: [0.006, -0.006, 0.01], highTint: [0.018, 0.004, -0.008], bands: { red: [-2, 1.0, 0.01], yellow: [-6, 0.9, 0.01], green: [14, 0.74, 0], cyan: [-6, 0.84, 0], blue: [-8, 0.86, 0], magenta: [0, 1.02, 0.01] }, grain: 0.08 }),
  },
  {
    id: 'gr-retro', group: 'ricoh', name: 'GR Retro', note: 'Kuning tua, seperti cetakan lama',
    label: ['#B98A3E', '#5A4030'],
    look: look({ contrast: 0.02, toe: -0.08, shoulder: 0.36, sat: 0.7, black: [0.07, 0.052, 0.04], white: [0.98, 0.945, 0.855], shadowTint: [0.012, 0.002, -0.006], highTint: [0.02, 0.008, -0.03], grain: 0.1 }),
  },
  {
    id: 'gr-cinema-yellow', group: 'ricoh', name: 'GR Cinema Yellow', note: 'Film malam bernuansa kuning',
    label: ['#D9A521', '#23312E'],
    look: look({ contrast: 0.2, toe: 0.12, shoulder: 0.32, sat: 0.8, black: [0.02, 0.028, 0.022], white: [0.99, 0.965, 0.875], shadowTint: [-0.008, 0.006, -0.002], highTint: [0.04, 0.02, -0.05], bands: { red: [6, 1.02, 0], yellow: [-4, 1.08, 0], green: [-14, 0.8, -0.02], cyan: [-10, 0.8, -0.02], blue: [-12, 0.78, -0.02], magenta: [10, 0.85, 0] } }),
  },
  {
    id: 'gr-cinema-green', group: 'ricoh', name: 'GR Cinema Green', note: 'Film malam bernuansa hijau',
    label: ['#3E7F63', '#13231E'],
    look: look({ contrast: 0.24, toe: 0.16, shoulder: 0.3, sat: 0.76, black: [0.012, 0.032, 0.026], white: [0.955, 0.99, 0.945], shadowTint: [-0.022, 0.014, 0.004], highTint: [-0.012, 0.018, -0.014], bands: { red: [6, 0.98, 0], yellow: [8, 0.9, 0], green: [8, 0.95, -0.015], cyan: [-8, 0.92, -0.02], blue: [-16, 0.8, -0.02], magenta: [8, 0.8, 0] } }),
  },
  {
    id: 'gr-cross', group: 'ricoh', name: 'GR Cross Process', note: 'Warna meleset, hijau dan kuning keras',
    label: ['#A5C435', '#3A2B6B'],
    look: look({ contrast: 0.46, toe: 0.05, shoulder: 0.1, sat: 1.05, black: [0.0, 0.02, 0.07], white: [0.99, 1, 0.86], shadowTint: [-0.03, 0.006, 0.04], highTint: [0.02, 0.03, -0.06], bands: { red: [-6, 1.1, 0], yellow: [8, 1.1, 0], green: [-8, 1.08, 0], cyan: [-12, 1, -0.02], blue: [-10, 1.02, -0.03], magenta: [-8, 1.05, 0] } }),
  },
  {
    id: 'gr-bleach', group: 'ricoh', name: 'GR Bleach Bypass', note: 'Perak, keras, hampir tanpa warna',
    label: ['#6D7577', '#E5E9E8'],
    look: look({ contrast: 0.58, toe: 0.2, shoulder: 0.1, sat: 0.34, white: [0.985, 0.992, 0.988], shadowTint: [-0.004, 0.002, 0.006], grain: 0.12 }),
  },
  {
    id: 'gr-hibw', group: 'ricoh', name: 'GR Hi-Contrast B&W', note: 'Hitam putih jalanan, pekat dan kasar',
    label: ['#0F1110', '#F4F6F5'],
    look: look({ contrast: 0.86, toe: 0.42, shoulder: 0, mono: 1, monoMix: [0.4, 0.5, 0.1], grain: 0.42 }),
  },
  {
    id: 'gr-softmono', group: 'ricoh', name: 'GR Soft Monotone', note: 'Hitam putih lembut, abu-abu panjang',
    label: ['#7C8481', '#D5DAD8'],
    look: look({ contrast: -0.08, toe: -0.12, shoulder: 0.3, mono: 1, black: [0.035, 0.037, 0.038], white: [0.975, 0.975, 0.965], grain: 0.08 }),
  },
  {
    id: 'fuji-flash', group: 'flash', name: 'Fuji Flash', note: 'Flash kamera film, hijau di bayangan',
    label: ['#0B8A4B', '#F3F6EF'],
    look: look({ gain: 1.2, fall: 0.5, contrast: 0.34, toe: 0.16, shoulder: 0.2, sat: 0.96, black: [0.02, 0.04, 0.032], white: [0.995, 0.992, 0.96], shadowTint: [-0.022, 0.018, 0.004], highTint: [0.012, 0.006, -0.012], bands: { red: [3, 1.16, 0], yellow: [3, 0.92, 0], green: [12, 0.86, -0.02], cyan: [-6, 0.86, -0.02], blue: [-12, 0.86, -0.02], magenta: [6, 0.95, 0] }, grain: 0.16 }),
  },
  {
    id: 'canon-gx-flash', group: 'flash', name: 'Canon G7 X Flash', note: 'Kulit cerah merona, pendar lembut',
    label: ['#C8202F', '#F7C9BF'],
    look: look({ gain: 1.5, fall: 0.34, glow: 0.42, contrast: 0.2, toe: 0.1, shoulder: 0.22, sat: 1.06, white: [1, 0.992, 0.982], highTint: [0.02, 0.004, 0.0], bands: { red: [1, 1.06, 0.025], yellow: [-6, 0.95, 0.02], green: [4, 0.95, 0], cyan: [0, 1.02, 0], blue: [2, 1.08, -0.01], magenta: [-2, 1.08, 0.015] } }),
  },
  {
    id: 'digicam-flash', group: 'flash', name: 'Digicam 2000', note: 'CCD kamera saku, sejuk dan tajam',
    label: ['#8FA3B5', '#2F6FD0'],
    look: look({ gain: 1.35, fall: 0.46, glow: 0.3, contrast: 0.36, toe: 0.2, shoulder: 0, sat: 1.0, white: [0.985, 0.995, 1], shadowTint: [-0.006, -0.002, 0.02], highTint: [-0.014, 0.002, 0.016], bands: { red: [-4, 1.08, 0], yellow: [-2, 1, 0], green: [-4, 1.02, 0], cyan: [4, 1.1, 0], blue: [6, 1.16, -0.015], magenta: [-6, 1.08, 0] }, grain: 0.12 }),
  },
  {
    id: 'contax-flash', group: 'flash', name: 'Contax T2 Flash', note: 'Hangat, bersih, bayangan dalam',
    label: ['#B9A06A', '#2A2622'],
    look: look({ gain: 1.1, fall: 0.5, glow: 0.12, contrast: 0.36, toe: 0.24, shoulder: 0.24, sat: 0.98, white: [1, 0.988, 0.955], highTint: [0.022, 0.01, -0.02], bands: { red: [3, 1.08, 0], yellow: [-5, 1.04, 0.005], green: [-6, 0.82, -0.02], cyan: [-4, 0.88, -0.02], blue: [-8, 0.9, -0.03], magenta: [4, 0.95, 0] }, grain: 0.09 }),
  },
  {
    id: 'kodak-flash', group: 'flash', name: 'Kodak Sekali Pakai', note: 'Kamera pesta, kuning dan berbutir',
    label: ['#F2B705', '#1D3F8F'],
    look: look({ gain: 1.3, fall: 0.6, contrast: 0.26, toe: 0.02, shoulder: 0.2, sat: 1.04, black: [0.04, 0.034, 0.03], white: [1, 0.98, 0.915], shadowTint: [0.006, 0.006, -0.004], highTint: [0.032, 0.016, -0.036], bands: { red: [4, 1.12, 0], yellow: [-4, 1.12, 0], green: [-6, 0.92, 0], cyan: [-8, 0.9, 0], blue: [-8, 0.96, -0.01], magenta: [6, 1, 0] }, grain: 0.3 }),
  },
  {
    id: 'olympus-flash', group: 'flash', name: 'Olympus mju Flash', note: 'Kontras lembut, biru kehijauan',
    label: ['#2C6C8C', '#D9DED9'],
    look: look({ gain: 1.1, fall: 0.54, contrast: 0.28, toe: 0.14, shoulder: 0.24, sat: 0.88, black: [0.018, 0.03, 0.036], white: [0.99, 0.99, 0.965], shadowTint: [-0.018, 0.006, 0.016], highTint: [0.01, 0.004, -0.008], bands: { red: [3, 1.05, 0], yellow: [0, 0.94, 0], green: [10, 0.84, -0.01], cyan: [-4, 0.95, -0.01], blue: [-10, 0.92, -0.01], magenta: [4, 0.92, 0] }, grain: 0.18 }),
  },
  {
    id: 'polaroid-flash', group: 'flash', name: 'Polaroid Flash', note: 'Pudar, krem, pinggiran redup',
    label: ['#EFE3CC', '#6FA3B5'],
    look: look({ gain: 1.15, fall: 0.42, glow: 0.24, contrast: 0.0, toe: -0.2, shoulder: 0.34, sat: 0.8, black: [0.075, 0.072, 0.09], white: [0.99, 0.965, 0.895], shadowTint: [-0.004, 0.006, 0.014], highTint: [0.022, 0.01, -0.024], bands: { red: [5, 1.0, 0.01], yellow: [-4, 0.95, 0.01], green: [10, 0.8, 0.01], cyan: [-6, 0.95, 0.01], blue: [-14, 0.9, 0.01], magenta: [8, 0.92, 0.01] }, grain: 0.1 }),
  },
  {
    id: 'cam-x', group: 'kamera', name: 'X Klasik', note: 'Putih lembut, merah muda, bayangan cokelat',
    label: ['#B9BEC1', '#FF6B45'],
    look: look({ contrast: 0.1, toe: -0.12, shoulder: 0.06, sat: 0.86, black: [0.012, 0.012, 0.01], white: [0.985, 0.98, 0.975], shadowTint: [-0.017, 0.006, -0.010], midTint: [0.052, -0.011, -0.044], highTint: [0.019, -0.005, -0.008], bands: { red: [6, 1.14, 0], yellow: [-6, 0.96, -0.01], green: [10, 0.66, -0.03], cyan: [-6, 0.6, -0.02], blue: [-12, 0.62, -0.03], magenta: [14, 0.86, 0] }, fall: 0.2, glow: 0.42, grain: 0.2 }),
  },
  {
    id: 'cam-slr', group: 'kamera', name: 'SLR 35', note: 'Lensa lama, warna dalam dan berbutir',
    label: ['#2C2F32', '#C4C8CB'],
    look: look({ contrast: 0.34, toe: 0.18, shoulder: 0.26, sat: 0.94, black: [0.026, 0.022, 0.024], white: [1, 0.985, 0.945], shadowTint: [-0.004, 0.002, 0.012], highTint: [0.026, 0.01, -0.026], bands: { red: [2, 1.1, -0.01], yellow: [-5, 1.02, 0], green: [-8, 0.84, -0.03], cyan: [-6, 0.9, -0.02], blue: [-6, 0.94, -0.03], magenta: [4, 0.95, 0] }, fall: 0.3, glow: 0.22, grain: 0.22 }),
  },
  {
    id: 'cam-super8', group: 'kamera', name: 'Super 8', note: 'Film rumahan, hangat dan bocor cahaya',
    label: ['#C4532F', '#FFC542'],
    look: look({ contrast: 0.12, toe: -0.04, shoulder: 0.34, sat: 0.84, black: [0.075, 0.048, 0.04], white: [0.99, 0.95, 0.85], shadowTint: [0.014, 0.0, -0.004], highTint: [0.036, 0.014, -0.044], bands: { red: [5, 1.08, 0], yellow: [-6, 1.05, 0], green: [-14, 0.72, 0], cyan: [-14, 0.72, 0], blue: [-14, 0.7, 0], magenta: [10, 0.9, 0] }, fall: 0.42, glow: 0.2, leak: 0.85, grain: 0.36 }),
  },
  {
    id: 'cam-vhs', group: 'kamera', name: 'VHS', note: 'Pita video, garis dan warna bergeser',
    label: ['#24272A', '#3E9A74'],
    look: look({ contrast: 0.08, toe: -0.16, shoulder: 0.12, sat: 0.92, black: [0.06, 0.062, 0.085], white: [0.955, 0.965, 0.97], shadowTint: [-0.01, 0.0, 0.024], highTint: [0.004, 0.006, -0.004], bands: { red: [-6, 1.16, 0], yellow: [-4, 0.95, 0], green: [6, 0.92, 0], cyan: [4, 1.02, 0], blue: [6, 1.12, 0], magenta: [-4, 1.12, 0] }, fall: 0.16, glow: 0.26, scan: 1, grain: 0.24 }),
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
  { id: 'semua', name: 'Semua' }, { id: 'kamera', name: 'Kamera klasik' }, { id: 'ricoh', name: 'Ricoh' }, { id: 'flash', name: 'Flash' }, { id: 'fuji', name: 'Fujifilm' },
  { id: 'klasik', name: 'Film klasik' }, { id: 'mono', name: 'Hitam putih' },
] as const;
export type GroupId = (typeof GROUPS)[number]['id'];

export const presetById = (id: string) => PRESETS.find((p) => p.id === id) ?? PRESETS[0];
