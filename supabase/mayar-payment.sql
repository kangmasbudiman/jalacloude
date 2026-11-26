-- ============================================================
-- Jala Cloud — Migrasi: Pembayaran Online (Mayar)
-- Jalankan SETELAH schema.sql & invoice-settings.sql
-- Buka Supabase Dashboard → SQL Editor → paste → Run
-- ============================================================

-- 1) Link pembayaran statis Mayar (opsional, diisi lewat /dashboard/settings)
alter table public.invoice_settings
  add column if not exists mayar_link text;

-- 2) Link & QRIS dinamis per transaksi (dibuat otomatis oleh /api/mayar/checkout)
alter table public.wallet_transactions
  add column if not exists payment_link text,
  add column if not exists payment_qr text;
