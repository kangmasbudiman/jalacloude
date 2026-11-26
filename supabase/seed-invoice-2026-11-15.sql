-- ============================================================
-- Jala Cloud — Seed: Riwayat saldo masuk & keluar (invoice 15 Nov)
-- Jalankan di Supabase SQL Editor (bukan lewat aplikasi).
-- Isi: top-up Rp 350.000 + pembelian Jala Mini Rp 350.000,
--      tanggal 15 Nov 2026, 19:54 WIB ("07:54 PM")
-- Aman dijalankan ulang? TIDAK — dijaga agar tidak double (lihat blok cek).
-- ============================================================

-- LANGKAH WAJIB: ganti ISI_EMAIL di bawah dengan email akun yang mau diisi,
-- contoh: select 'budi@mail.com' as email
-- Bila dibiarkan 'ISI_EMAIL', seed memakai SATU-SATUNYA admin di profiles,
-- dan gagal dengan pesan jelas bila admin-nya lebih dari satu.

begin;

do $$
begin
  if exists (
    select 1 from public.wallet_transactions
    where description like '%[seed-20261115-1954]%'
  ) then
    raise exception 'Seed 2026-11-15 19:54 sudah pernah dijalankan — batalkan bila ingin mengulang.';
  end if;
end $$;

with cfg as (
  select 'ISI_EMAIL'::text as email
),
target as (
  -- jalur 1: email yang diisi manual
  select p.id, p.email
    from public.profiles p, cfg
   where p.email = cfg.email
  union all
  -- jalur 2: email tidak diisi → gunakan satu-satunya admin
  select p.id, p.email
    from public.profiles p, cfg
   where cfg.email = 'ISI_EMAIL'
     and p.role = 'admin'
     and (select count(*) from public.profiles where role = 'admin') = 1
)
insert into public.wallet_transactions (user_id, kind, amount, description, status, created_at)
select t.id, x.kind, x.amount, x.description, 'success', x.ts
from target t
cross join (
  values
    ('topup',    350000, 'Pengisian saldo — pembayaran Invoice Jala Mini [seed-20261115-1954]', timestamptz '2026-11-15 19:54:00+07'),
    ('purchase', 350000, 'Cloud VPS Jala Mini — invoice jatuh tempo 15 Nov 2026 [seed-20261115-1954]', timestamptz '2026-11-15 19:54:00+07')
) as x(kind, amount, description, ts);

-- Pesan bila target kosong (email salah / admin > 1)
do $$
declare n int;
begin
  select count(*) into n from public.wallet_transactions
  where description like '%[seed-20261115-1954]%';
  if n = 0 then
    raise exception 'Tidak ada baris tersisip: email tidak cocok atau admin lebih dari satu — isi ISI_EMAIL dengan email akun tujuan.';
  end if;
end $$;

-- Tampilkan hasil untuk verifikasi
select t.created_at, t.kind, t.amount, t.description, p.email
from public.wallet_transactions t
join public.profiles p on p.id = t.user_id
where t.description like '%[seed-20261115-1954]%'
order by t.kind;

commit;
