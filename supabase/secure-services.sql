-- ============================================================
-- Jala Cloud — Migrasi: Kunci tabel VPS & domain
-- Jalankan SETELAH schema.sql, duedates.sql, renewals.sql, domains.sql
-- dan secure-wallet.sql.
-- Buka Supabase Dashboard → SQL Editor → paste → Run
--
-- Sebelumnya user bisa (lewat Supabase client di browser):
--   • membuat baris VPS sendiri tanpa membayar
--   • memajukan next_due_at / mengganti paket VPS tanpa membayar
--   • membuat domain / memajukan expires_at / mengubah DNS sendiri
-- Setelah migrasi ini:
--   • pesan & perpanjang VPS hanya lewat /api/vps (potong saldo di server)
--   • user hanya boleh: start/stop (kolom status) & hapus VPS miliknya,
--     serta toggle auto_renew / privacy_protection domain miliknya
--   • admin & server (service role) tetap bebas mengelola semuanya
-- ============================================================

-- ── vps_servers ─────────────────────────────────────────────
revoke insert, update, delete on public.vps_servers from anon, authenticated;
grant update (status) on public.vps_servers to authenticated;
grant delete on public.vps_servers to authenticated;

drop policy if exists "vps_servers_user_all" on public.vps_servers;
drop policy if exists "vps_servers_user_read" on public.vps_servers;
drop policy if exists "vps_servers_user_update" on public.vps_servers;
drop policy if exists "vps_servers_user_delete" on public.vps_servers;
create policy "vps_servers_user_read"
  on public.vps_servers for select to authenticated
  using (auth.uid() = user_id);
create policy "vps_servers_user_update"   -- hanya kolom status (lihat GRANT di atas)
  on public.vps_servers for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "vps_servers_user_delete"
  on public.vps_servers for delete to authenticated
  using (auth.uid() = user_id);
-- (policy "vps_servers_admin_read" dari duedates.sql tetap berlaku)

-- ── domains ─────────────────────────────────────────────────
revoke insert, update, delete on public.domains from anon, authenticated;
grant update (auto_renew, privacy_protection) on public.domains to authenticated;

drop policy if exists "domains_user_all" on public.domains;
drop policy if exists "domains_user_read" on public.domains;
drop policy if exists "domains_user_update" on public.domains;
create policy "domains_user_read"
  on public.domains for select to authenticated
  using (auth.uid() = user_id);
create policy "domains_user_update"       -- hanya auto_renew & privacy_protection
  on public.domains for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── domain_dns_records ──────────────────────────────────────
-- Dashboard hanya menampilkan DNS; perubahan dikelola admin.
revoke insert, update, delete on public.domain_dns_records from anon, authenticated;

drop policy if exists "domain_dns_user_all" on public.domain_dns_records;
drop policy if exists "domain_dns_user_read" on public.domain_dns_records;
create policy "domain_dns_user_read"
  on public.domain_dns_records for select to authenticated
  using (
    exists (
      select 1 from public.domains d
      where d.id = domain_id and d.user_id = auth.uid()
    )
  );
