-- ============================================================
-- Jala Cloud — Pengaturan Invoice (admin panel)
-- Baris tunggal (id = 1) — diubah lewat /dashboard/settings
-- ============================================================

create table if not exists public.invoice_settings (
  id            int primary key default 1 check (id = 1),
  company_name  text not null default 'InData Indonesia',
  company_sub   text not null default 'CV Jaring Laba Laba',
  payee_line    text not null default 'PAYMENT TO CV JALA',
  bank_line     text not null default 'Mandiri 1100007267880',
  client_name   text not null default 'Rumah Sakit Royal Prima Jambi',
  sales_name    text not null default 'Ronel Daniel Ramdhani',
  contact_phone text not null default '+62 812-2138-6406',
  /** Logo terunggah (data URL base64) — bila kosong, fallback ke monogram SVG */
  logo_data     text,
  updated_at    timestamptz not null default now()
);

alter table public.invoice_settings enable row level security;

-- Semua user login boleh baca; hanya admin yang boleh ubah (butuh is_admin()
-- dari roles-invoices.sql — bila belum ada, jalankan secure-wallet.sql setelahnya)
drop policy if exists "invoice_settings_all" on public.invoice_settings;
drop policy if exists "invoice_settings_read" on public.invoice_settings;
create policy "invoice_settings_read"
  on public.invoice_settings
  for select
  to authenticated
  using (true);

-- Seed baris tunggal
insert into public.invoice_settings (id) values (1) on conflict (id) do nothing;
