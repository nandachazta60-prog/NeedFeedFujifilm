// Kotak film Fuji: hijau di luar, dan abu-abu netral di sekitar foto agar mata tidak salah menilai warna.
export const C = {
  card: '#DADDDC',
  paper: '#F7F9F8',
  ink: '#14201B',
  dim: '#515C57',
  line: '#B9C0BD',
  green: '#00693F',
  leaf: '#BFE3CF', // teks kedua di atas hijau
  red: '#B3261E',
};
export const F = { text: 'Archivo_500Medium', bold: 'Archivo_700Bold', title: 'Archivo_800ExtraBold' };
export const PANEL = 256; // tinggi panel alat di editor

/** Tinta gelap atau putih, mana yang lebih terbaca di atas warna itu. */
export function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? C.ink : '#FFFFFF';
}
