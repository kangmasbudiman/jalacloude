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

-- Perpanjangan kini lewat /api/vps (service role) — lihat secure-services.sql
-- (user tidak lagi boleh mengubah next_due_at sendiri)
