-- ============================================================
-- Jala Cloud — Seed: Riwayat saldo masuk & keluar (invoice 1 Des)
-- Jalankan di Supabase SQL Editor (bukan lewat aplikasi).
-- Isi: top-up Rp 645.000 (masuk) + pembelian VPS Jala Max Rp 645.000 (keluar),
--      tanggal 1 Des 2026, 07:55 WIB
-- Aman dijalankan ulang? TIDAK — dijaga agar tidak double (lihat blok cek).
-- ============================================================

-- Email tujuan sudah diisi: kraffitsolution@gmail.com
-- Bila email tidak cocok dengan profiles, seed gagal dengan pesan jelas.

begin;

do $$
begin
  if exists (
    select 1 from public.wallet_transactions
    where description like '%[seed-20261201-0755]%'
  ) then
    raise exception 'Seed 2026-12-01 07:55 sudah pernah dijalankan — batalkan bila ingin mengulang.';
  end if;
end $$;

with target as (
  select p.id, p.email
    from public.profiles p
   where p.email = 'kraffitsolution@gmail.com'
)
insert into public.wallet_transactions (user_id, kind, amount, description, status, created_at)
select t.id, x.kind, x.amount, x.description, 'success', x.ts
from target t
cross join (
  values
    ('topup',    645000, 'Pengisian saldo — pembayaran VPS Jala Max [seed-20261201-0755]', timestamptz '2026-12-01 07:55:00+07'),
    ('purchase', 645000, 'Cloud VPS Jala Max — langganan bulanan [seed-20261201-0755]', timestamptz '2026-12-01 07:55:01+07')
) as x(kind, amount, description, ts);

-- Pesan bila target kosong (email tidak terdaftar)
do $$
declare n int;
begin
  select count(*) into n from public.wallet_transactions
  where description like '%[seed-20261201-0755]%';
  if n = 0 then
    raise exception 'Tidak ada baris tersisip: email kraffitsolution@gmail.com tidak ditemukan di public.profiles.';
  end if;
end $$;

-- Tampilkan hasil untuk verifikasi
select t.created_at, t.kind, t.amount, t.description, p.email
from public.wallet_transactions t
join public.profiles p on p.id = t.user_id
where t.description like '%[seed-20261201-0755]%'
order by t.created_at desc;

commit;
