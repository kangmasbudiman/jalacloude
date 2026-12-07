-- ============================================================
-- Jala Cloud — Perpanjangan VPS (jatuh tempo)
-- Jalankan di Supabase Dashboard → SQL Editor.
-- ============================================================

alter table public.vps_servers
  add column if not exists next_due_at timestamptz;

-- Isi nilai awal untuk server yang sudah ada (1 bulan dari tanggal dibuat)
update public.vps_servers
set next_due_at = created_at + interval '1 month'
where next_due_at is null;

-- Izinkan user update server miliknya (untuk perpanjangan next_due_at)
-- (policy vps_servers_user_all for all sudah ada di schema.sql)
