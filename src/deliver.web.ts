// Browser: hasil ditampilkan di layar (lihat Editor), jadi tidak ada galeri atau menu berbagi.
export const saveToGallery = async (_: string): Promise<string> => '';
export const share = async (_: string) => {};
export const saveFile = async (_: string): Promise<string> => '';
export const shareFile = async (_: string, __: string) => {};
export const canShare = false;

/** Unduh hasil. Di halaman claude.ai unduhan harus lewat izin platform. */
export async function download(url: string, extension = 'jpg'): Promise<string> {
  const filename = `selaras-${Date.now()}.${extension}`;
  const data = url.startsWith('data:')
    ? new Blob([Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })
    : await blobAt(url);
  const host = (window as any).claude;
  if (host?.use) {
    const downloads = await host.use('downloads');
    if (!downloads) return 'Unduhan tidak tersedia di sini. Tekan lama hasilnya untuk menyimpan.';
    try { await downloads.save({ filename, data }); return ''; } catch { return 'File belum diunduh.'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return '';
}

/** XHR, karena fetch ke blob: diblokir di sebagian halaman. */
const blobAt = (url: string) => new Promise<Blob>((resolve, reject) => {
  const x = new XMLHttpRequest();
  x.open('GET', url);
  x.responseType = 'blob';
  x.onload = () => resolve(x.response);
  x.onerror = () => reject(new Error('File hasil tidak bisa dibaca'));
  x.send();
});
