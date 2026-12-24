create extension if not exists pg_cron;
create extension if not exists pg_net;

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  jenis text not null check (jenis in ('foto', 'reel')),
  caption text not null default '' check (char_length(caption) <= 2200),
  waktu timestamptz not null,
  berkas text not null,
  cover text,
  status text not null default 'mengunggah' check (status in ('mengunggah', 'terjadwal', 'terposting', 'gagal')),
  container_id text,
  percobaan int not null default 0,
  galat text,
  tautan text,
  kunci_sampai timestamptz,
  dibuat timestamptz not null default now()
);
create index posts_antrean on public.posts (waktu) where status = 'terjadwal';

-- Hanya fungsi server yang boleh menyentuh tabel ini. Tidak ada policy, jadi kunci publik tidak bisa apa-apa.
alter table public.posts enable row level security;
revoke all on public.posts from anon, authenticated;
grant all on public.posts to service_role;

-- Bucket tertutup. Instagram mengambil file lewat tautan bertanda tangan yang kedaluwarsa.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('antrean', 'antrean', false, 52428800, array['image/jpeg', 'video/mp4']);

create table public.akun (
  satu boolean primary key default true check (satu),
  sidik text,            -- sidik jari kunci yang diisi pengguna, untuk tahu bila kunci diganti
  disegarkan timestamptz,
  galat text
);
insert into public.akun default values;
alter table public.akun enable row level security;
revoke all on public.akun from anon, authenticated;
grant all on public.akun to service_role;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'kunci_petugas');

create function public.cek_petugas(kunci text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'kunci_petugas' and decrypted_secret = kunci)
$$;

create function public.baca_token() returns text
language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'token_instagram'
$$;

create function public.simpan_token(token text, sidik_baru text) returns void
language plpgsql security definer set search_path = '' as $$
declare lama uuid;
begin
  select id into lama from vault.secrets where name = 'token_instagram';
  if lama is null then perform vault.create_secret(token, 'token_instagram');
  else perform vault.update_secret(lama, token); end if;
  update public.akun set sidik = sidik_baru, disegarkan = now(), galat = null where satu;
end $$;

-- Ambil pekerjaan dan kunci lima menit, supaya dua petugas tidak memposting hal yang sama.
create function public.ambil_antrean() returns setof public.posts
language sql security definer set search_path = '' as $$
  update public.posts set kunci_sampai = now() + interval '5 minutes'
  where id in (
    select id from public.posts
    where status = 'terjadwal' and waktu <= now() + interval '10 minutes'
      and (kunci_sampai is null or kunci_sampai < now())
    order by waktu limit 3 for update skip locked
  ) returning *
$$;

revoke all on function public.cek_petugas(text), public.baca_token(), public.simpan_token(text, text), public.ambil_antrean()
  from public, anon, authenticated;
grant execute on function public.cek_petugas(text), public.baca_token(), public.simpan_token(text, text), public.ambil_antrean()
  to service_role;
