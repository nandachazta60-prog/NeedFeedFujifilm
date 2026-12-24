// Browser: hasil ditampilkan di layar (lihat Editor), jadi tidak ada galeri atau menu berbagi.
export const saveToGallery = async (_: string): Promise<string> => '';
export const share = async (_: string) => {};
export const canShare = false;

/** Unduh hasil. Di halaman claude.ai unduhan harus lewat izin platform. */
export async function download(dataUrl: string): Promise<string> {
  const filename = `selaras-${Date.now()}.jpg`;
  const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
  const data = new Blob([bytes], { type: 'image/jpeg' });
  const host = (window as any).claude;
  if (host?.use) {
    const downloads = await host.use('downloads');
    if (!downloads) return 'Unduhan tidak tersedia di sini. Tekan lama foto untuk menyimpannya.';
    try { await downloads.save({ filename, data }); return ''; } catch { return 'Foto belum diunduh.'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return '';
}
