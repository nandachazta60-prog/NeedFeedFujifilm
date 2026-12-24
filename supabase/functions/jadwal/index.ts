import { createClient } from '@supabase/supabase-js';

// Dua pemanggil: aplikasi (header x-kode) dan petugas cron (header x-petugas).
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const IG = 'https://graph.instagram.com';
const VERSI = 'v24.0';
const TERLAMBAT = 3 * 3600_000; // lewat dari ini tidak diposting diam-diam
const MAKS_COBA = 10; // satu percobaan per menit

type Post = {
  id: string; jenis: 'foto' | 'reel'; caption: string; waktu: string; berkas: string; cover: string | null;
  status: string; container_id: string | null; percobaan: number;
};
class Galat extends Error { constructor(pesan: string, public kode = 400) { super(pesan); } }

const balas = (isi: unknown, status = 200) => Response.json(isi, { status });
const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
function cek<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}

async function kodeBenar(kode: string | null) {
  const benar = Deno.env.get('KODE_AKSES') ?? '';
  if (benar.length < 12) throw new Galat('Kode akses di server belum diisi atau kurang dari 12 karakter', 503);
  return !!kode && (await hash(kode)) === (await hash(benar));
}

async function token() {
  const awal = Deno.env.get('IG_TOKEN')?.trim();
  if (!awal) throw new Galat('Akun Instagram belum disambungkan', 503);
  const sidik = await hash(awal);
  const akun = cek(await db.from('akun').select().single());
  if (akun.sidik === sidik) {
    const tersimpan = cek(await db.rpc('baca_token'));
    if (tersimpan) return { nilai: tersimpan as string, sidik, disegarkan: akun.disegarkan as string };
  }
  cek(await db.rpc('simpan_token', { token: awal, sidik_baru: sidik }));
  return { nilai: awal, sidik, disegarkan: new Date().toISOString() };
}

async function ig(jalur: string, isi?: Record<string, string>) {
  const { nilai } = await token();
  const r = await fetch(`${IG}/${VERSI}/${jalur}`, {
    method: isi ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${nilai}`, ...(isi && { 'Content-Type': 'application/json' }) },
    body: isi && JSON.stringify(isi),
    signal: AbortSignal.timeout(40_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error?.error_user_msg ?? j.error?.message ?? `Instagram menjawab ${r.status}`);
  return j;
}
const profil = () => ig('me?fields=user_id,username') as Promise<{ user_id: string; username: string }>;

/** Kunci Instagram berlaku 60 hari dan diperpanjang tiap minggu. */
async function segarkan() {
  const t = await token();
  if (Date.now() - Date.parse(t.disegarkan) < 7 * 86400_000) return;
  const r = await fetch(`${IG}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(t.nilai)}`);
  const j = await r.json().catch(() => ({}));
  if (j.access_token) cek(await db.rpc('simpan_token', { token: j.access_token, sidik_baru: t.sidik }));
  else cek(await db.from('akun').update({ galat: j.error?.message ?? 'Kunci Instagram gagal diperpanjang' }).eq('satu', true));
}

const tautan = async (path: string) => cek(await db.storage.from('antrean').createSignedUrl(path, 6 * 3600))!.signedUrl;
const hapusBerkas = async (p: Pick<Post, 'berkas' | 'cover'>) => {
  cek(await db.storage.from('antrean').remove([p.berkas, ...(p.cover ? [p.cover] : [])]));
};

async function kerjakan(p: Post) {
  const simpan = async (isi: Record<string, unknown>) => { cek(await db.from('posts').update(isi).eq('id', p.id)); };
  try {
    if (Date.now() - Date.parse(p.waktu) > TERLAMBAT) {
      await simpan({ status: 'gagal', galat: 'Jadwalnya terlewat karena server tidak aktif. Atur waktu baru.', kunci_sampai: null });
      return;
    }
    const { user_id } = await profil();
    let id = p.container_id;
    if (!id) {
      const isi: Record<string, string> = p.jenis === 'foto'
        ? { image_url: await tautan(p.berkas), caption: p.caption }
        : { media_type: 'REELS', video_url: await tautan(p.berkas), caption: p.caption, ...(p.cover && { cover_url: await tautan(p.cover) }) };
      id = (await ig(`${user_id}/media`, isi)).id as string;
      await simpan({ container_id: id });
    }
    const { status_code, status } = await ig(`${id}?fields=status_code,status`);
    if (status_code === 'ERROR' || status_code === 'EXPIRED') {
      await simpan({ container_id: null });
      throw new Error(status || 'Instagram menolak file ini');
    }
    // PUBLISHED berarti percobaan sebelumnya sebenarnya berhasil, jadi jangan diposting lagi.
    if (status_code !== 'PUBLISHED') {
      if (status_code !== 'FINISHED' || Date.parse(p.waktu) > Date.now()) { await simpan({ kunci_sampai: null }); return; }
      const media = await ig(`${user_id}/media_publish`, { creation_id: id });
      const info = await ig(`${media.id}?fields=permalink`).catch(() => ({}));
      await simpan({ status: 'terposting', tautan: info.permalink ?? null, galat: null, kunci_sampai: null });
    } else {
      await simpan({ status: 'terposting', galat: null, kunci_sampai: null });
    }
    await hapusBerkas(p).catch((e) => console.error('hapus berkas', e.message));
  } catch (e) {
    const coba = p.percobaan + 1;
    const pesan = e instanceof Error ? e.message : String(e);
    console.error(p.id, pesan);
    await simpan({ percobaan: coba, galat: pesan, status: coba >= MAKS_COBA ? 'gagal' : 'terjadwal', kunci_sampai: null });
  }
}

async function bersihkan() {
  const hari = (n: number) => new Date(Date.now() - n * 86400_000).toISOString();
  const lama: Post[] = [
    ...cek(await db.from('posts').select().eq('status', 'mengunggah').lt('dibuat', hari(1)))!,
    ...cek(await db.from('posts').select().eq('status', 'gagal').lt('waktu', hari(30)))!,
  ];
  for (const p of lama) { await hapusBerkas(p); cek(await db.from('posts').delete().eq('id', p.id)); }
  cek(await db.from('posts').delete().eq('status', 'terposting').lt('waktu', hari(90)));
}

const waktuSah = (w: unknown) => {
  const t = typeof w === 'string' ? Date.parse(w) : NaN;
  if (!(t > Date.now() + 60_000)) throw new Galat('Pilih waktu yang belum lewat');
  if (t > Date.now() + 180 * 86400_000) throw new Galat('Jadwal paling jauh 6 bulan');
  return new Date(t).toISOString();
};
const captionSah = (c: unknown) => {
  const s = typeof c === 'string' ? c.trim() : '';
  if ([...s].length > 2200) throw new Galat('Caption paling panjang 2.200 karakter');
  if ((s.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 30) throw new Galat('Paling banyak 30 tagar');
  return s;
};
const KOLOM = 'id, jenis, caption, waktu, status, galat, tautan, percobaan';

// deno-lint-ignore no-explicit-any
const aksi: Record<string, (b: any) => Promise<unknown>> = {
  async akun() {
    const { username } = await profil();
    const { galat } = cek(await db.from('akun').select('galat').single())!;
    return { username, galat };
  },
  daftar: async () => cek(await db.from('posts').select(KOLOM).neq('status', 'mengunggah').order('waktu', { ascending: false }).limit(100)),
  async buat(b) {
    const reel = b.jenis === 'reel';
    if (!reel && b.jenis !== 'foto') throw new Galat('Jenis posting tidak dikenal');
    const id = crypto.randomUUID();
    const berkas = `${id}/${reel ? 'video.mp4' : 'foto.jpg'}`;
    const cover = reel ? `${id}/cover.jpg` : null;
    const isi = { id, jenis: b.jenis, caption: captionSah(b.caption), waktu: waktuSah(b.waktu), berkas, cover };
    cek(await db.from('posts').insert(isi));
    const unggah = async (p: string) => cek(await db.storage.from('antrean').createSignedUploadUrl(p))!.signedUrl;
    return { id, berkas: await unggah(berkas), cover: cover && (await unggah(cover)) };
  },
  async siap({ id }) {
    const p = cek(await db.from('posts').select().eq('id', id).eq('status', 'mengunggah').maybeSingle()) as Post | null;
    if (!p) throw new Galat('Jadwal tidak ditemukan', 404);
    const ada = cek(await db.storage.from('antrean').list(id))!.length;
    if (ada < (p.cover ? 2 : 1)) throw new Galat('File belum terunggah lengkap. Coba lagi.');
    return cek(await db.from('posts').update({ status: 'terjadwal', waktu: waktuSah(p.waktu) }).eq('id', id).select(KOLOM).single());
  },
  async ubah({ id, caption, waktu }) {
    const isi = { caption: captionSah(caption), waktu: waktuSah(waktu), status: 'terjadwal', container_id: null, percobaan: 0, galat: null };
    const p = cek(await db.from('posts').update(isi).eq('id', id).in('status', ['terjadwal', 'gagal'])
      .or(`kunci_sampai.is.null,kunci_sampai.lt.${new Date().toISOString()}`).select(KOLOM).maybeSingle());
    if (!p) throw new Galat('Posting ini sedang diproses atau sudah terposting', 409);
    return p;
  },
  async hapus({ id }) {
    const p = cek(await db.from('posts').delete().eq('id', id)
      .or(`kunci_sampai.is.null,kunci_sampai.lt.${new Date().toISOString()}`).select().maybeSingle()) as Post | null;
    if (!p) throw new Galat('Posting ini sedang diproses. Coba sebentar lagi.', 409);
    if (p.status !== 'terposting') await hapusBerkas(p);
    return { ok: true };
  },
};

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') throw new Galat('Gunakan POST', 405);
    const b = await req.json().catch(() => ({}));
    const petugas = req.headers.get('x-petugas');
    if (petugas) {
      if (!cek(await db.rpc('cek_petugas', { kunci: petugas }))) throw new Galat('Ditolak', 401);
      if (b.aksi === 'harian') { await bersihkan(); await segarkan(); return balas({ ok: true }); }
      if (b.aksi === 'jalan') {
        const antrean = cek(await db.rpc('ambil_antrean')) as Post[];
        await Promise.all(antrean.map(kerjakan));
        return balas({ dikerjakan: antrean.length });
      }
    } else if (!(await kodeBenar(req.headers.get('x-kode')))) throw new Galat('Kode akses salah', 401);
    if (!Object.hasOwn(aksi, b.aksi)) throw new Galat('Perintah tidak dikenal');
    return balas(await aksi[b.aksi](b));
  } catch (e) {
    if (e instanceof Galat) return balas({ galat: e.message }, e.kode);
    console.error(e);
    return balas({ galat: e instanceof Error ? e.message : 'Server bermasalah' }, 500);
  }
});
