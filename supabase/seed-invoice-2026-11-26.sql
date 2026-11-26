-- ============================================================
-- Jala Cloud — Seed: Riwayat saldo masuk & keluar (invoice 26 Nov)
-- Jalankan di Supabase SQL Editor (bukan lewat aplikasi).
-- Isi: top-up Rp 350.000 + pembelian Jala Mini Rp 350.000,
--      tanggal 26 Nov 2026, 19:54 WIB ("07:54 PM")
-- Aman dijalankan ulang? TIDAK — dijaga agar tidak double (lihat blok cek).
-- ============================================================

-- Email tujuan sudah diisi: kraffitsolution@gmail.com
-- Bila email tidak cocok dengan profiles, seed gagal dengan pesan jelas.

begin;

do $$
begin
  if exists (
    select 1 from public.wallet_transactions
    where description like '%[seed-20261126-1954]%'
  ) then
    raise exception 'Seed 2026-11-26 19:54 sudah pernah dijalankan — batalkan bila ingin mengulang.';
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
    ('topup',    350000, 'Pengisian saldo — pembayaran Invoice Jala Mini [seed-20261126-1954]', timestamptz '2026-11-26 19:54:00+07'),
    ('purchase', 350000, 'Cloud VPS Jala Mini — invoice jatuh tempo 26 Nov 2026 [seed-20261126-1954]', timestamptz '2026-11-26 19:54:00+07')
) as x(kind, amount, description, ts);

-- Pesan bila target kosong (email tidak terdaftar)
do $$
declare n int;
begin
  select count(*) into n from public.wallet_transactions
  where description like '%[seed-20261126-1954]%';
  if n = 0 then
    raise exception 'Tidak ada baris tersisip: email kraffitsolution@gmail.com tidak ditemukan di public.profiles.';
  end if;
end $$;

-- Tampilkan hasil untuk verifikasi
select t.created_at, t.kind, t.amount, t.description, p.email
from public.wallet_transactions t
join public.profiles p on p.id = t.user_id
where t.description like '%[seed-20261126-1954]%'
order by t.kind;

commit;
