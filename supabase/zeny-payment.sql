-- ============================================================
-- Jala Cloud — Migrasi: Pembayaran Online (Zeny)
-- Menggantikan mayar-payment.sql. Aman dijalankan walau migrasi Mayar
-- sudah/belum pernah dijalankan (semua pakai IF NOT EXISTS).
-- Jalankan SETELAH schema.sql & invoice-settings.sql
-- Buka Supabase Dashboard → SQL Editor → paste → Run
-- ============================================================

-- 1) Link pembayaran statis (opsional, diisi lewat /dashboard/settings).
--    Nama kolom tetap "mayar_link" agar data lama tidak hilang.
alter table public.invoice_settings
  add column if not exists mayar_link text;

-- 2) Data pembayaran per transaksi
alter table public.wallet_transactions
  add column if not exists payment_link    text,        -- URL checkout Zeny
  add column if not exists payment_link_id text,        -- pl_…
  add column if not exists payment_id      text,        -- pay_… (diisi webhook)
  add column if not exists paid_at         timestamptz, -- diisi webhook
  add column if not exists payment_qr      text;        -- lama (Mayar), tidak dipakai lagi
