// Abu-abu terang netral di sekitar foto agar mata tidak salah menilai warna. Hijau, jingga, dan kuning dari logo.
export const C = {
  card: '#ECEFEE',
  paper: '#FFFFFF',
  ink: '#17231D',
  dim: '#55615B',
  line: '#D2D8D5',
  green: '#00693F',
  mint: '#DCEFE4', // latar pilihan aktif
  leaf: '#C4E6D3', // teks kedua di atas hijau
  petal: '#FF6B45',
  sun: '#FFC542',
  red: '#B3261E',
};
export const F = { text: 'Gabarito_500Medium', bold: 'Gabarito_700Bold', title: 'Gabarito_800ExtraBold' };
export const R = { s: 12, m: 18, l: 28, full: 999 };
export const PANEL = 280; // tinggi panel alat di editor

/** Tinta gelap atau putih, mana yang lebih terbaca di atas warna itu. */
export function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? C.ink : '#FFFFFF';
}
