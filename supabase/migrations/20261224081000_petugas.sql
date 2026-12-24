-- Petugas berjalan tiap menit, dan hanya memanggil server bila ada yang harus dikerjakan.
create function public.panggil_petugas(isi jsonb) returns bigint
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'alamat_server'),
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-petugas', (select decrypted_secret from vault.decrypted_secrets where name = 'kunci_petugas')),
    body := isi,
    timeout_milliseconds := 140000
  )
$$;
revoke all on function public.panggil_petugas(jsonb) from public, anon, authenticated;

select cron.schedule('posting', '* * * * *', $$
  select public.panggil_petugas('{"aksi":"jalan"}') where exists (
    select 1 from public.posts where status = 'terjadwal' and waktu <= now() + interval '10 minutes'
      and (kunci_sampai is null or kunci_sampai < now()))
$$);
select cron.schedule('harian', '17 19 * * *', $$ select public.panggil_petugas('{"aksi":"harian"}') $$);
-- Setelah migrasi, isi alamat fungsi sekali:
-- select vault.create_secret('https://<ref>.supabase.co/functions/v1/jadwal', 'alamat_server');
