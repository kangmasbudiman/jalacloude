-- ============================================================
-- Jala Cloud — Migrasi: Kunci dompet & pengaturan invoice
-- Jalankan SETELAH schema.sql, roles-invoices.sql, invoice-settings.sql,
-- admin-payments.sql dan zeny-payment.sql.
-- Buka Supabase Dashboard → SQL Editor → paste → Run
--
-- Sebelumnya user bisa (lewat Supabase client di browser):
--   • mengubah status top-up sendiri jadi "success" / mengubah nominal
--   • menghapus pembelian sendiri sehingga saldo "kembali"
--   • mengubah rekening & link bayar di invoice SEMUA pelanggan
-- Setelah migrasi ini semua penulisan saldo lewat API server (service role):
--   /api/wallet, /api/zeny/checkout, /api/zeny/webhook, /api/admin/topup
-- ============================================================

-- 1) wallet_transactions: user HANYA boleh membaca miliknya sendiri
drop policy if exists "wallet_transactions_user_all" on public.wallet_transactions;
drop policy if exists "wallet_transactions_user_read" on public.wallet_transactions;
create policy "wallet_transactions_user_read"
  on public.wallet_transactions
  for select
  to authenticated
  using (auth.uid() = user_id);
-- (policy "wallet_transactions_admin_read" dari admin-payments.sql tetap berlaku)

-- 2) Alur "Top-up & Bayar VPS": pembelian yang dicatat otomatis setelah top-up lunas
alter table public.wallet_transactions
  add column if not exists purchase_description text,
  add column if not exists paid_at timestamptz;

-- 3) invoice_settings: semua user login boleh baca, hanya admin yang boleh ubah
drop policy if exists "invoice_settings_all" on public.invoice_settings;
drop policy if exists "invoice_settings_read" on public.invoice_settings;
drop policy if exists "invoice_settings_admin_write" on public.invoice_settings;
create policy "invoice_settings_read"
  on public.invoice_settings
  for select
  to authenticated
  using (true);
create policy "invoice_settings_admin_write"
  on public.invoice_settings
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
