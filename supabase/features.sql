-- ============================================================
-- Jala Cloud — Migrasi: Dukungan (tiket), Affiliate, Pesanan Layanan
-- Jalankan SETELAH schema.sql, roles-invoices.sql, secure-wallet.sql.
--
-- Pola keamanan sama dengan dompet: client HANYA membaca miliknya sendiri,
-- semua penulisan lewat API server (service role):
--   /api/support, /api/affiliate, /api/services
-- ============================================================

-- ── 1) Tiket dukungan ─────────────────────────────────────────
create table if not exists public.support_tickets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  subject     text not null,
  category    text not null default 'umum',
  status      text not null default 'open' check (status in ('open', 'answered', 'closed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.support_messages (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references public.support_tickets (id) on delete cascade,
  author_id   uuid references auth.users (id) on delete set null,
  is_admin    boolean not null default false,
  body        text not null,
  created_at  timestamptz not null default now()
);

create index if not exists support_tickets_user_idx on public.support_tickets (user_id);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id);

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists "support_tickets_read" on public.support_tickets;
create policy "support_tickets_read"
  on public.support_tickets for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "support_messages_read" on public.support_messages;
create policy "support_messages_read"
  on public.support_messages for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.support_tickets t
      where t.id = ticket_id and t.user_id = auth.uid()
    )
  );

-- ── 2) Affiliate / referral ───────────────────────────────────
-- Kode referral unik per akun (terisi otomatis untuk akun lama & baru)
alter table public.profiles
  add column if not exists referral_code text
    default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  add column if not exists referred_by uuid references public.profiles (id) on delete set null,
  add column if not exists referred_at timestamptz;

update public.profiles
set referral_code = upper(substr(md5(gen_random_uuid()::text), 1, 8))
where referral_code is null;

create unique index if not exists profiles_referral_code_key on public.profiles (referral_code);
create index if not exists profiles_referred_by_idx on public.profiles (referred_by);

-- Komisi dicatat sebagai top-up sukses dengan referral_from = akun yang diajak.
-- Index unik → satu akun yang diajak hanya menghasilkan satu komisi.
alter table public.wallet_transactions
  add column if not exists referral_from uuid references auth.users (id) on delete set null;
create unique index if not exists wallet_transactions_referral_once
  on public.wallet_transactions (referral_from)
  where referral_from is not null;

-- ── 3) Pesanan layanan (diproses manual oleh admin) ────────────
create table if not exists public.service_orders (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  category        text not null,
  product         text not null,
  price           bigint not null check (price > 0),
  label           text not null,
  notes           text,
  status          text not null default 'pending'
                    check (status in ('pending', 'active', 'cancelled')),
  -- info akses yang diisi admin (host, user, port, dsb.) — tampil ke pemilik
  access_info     text,
  purchase_tx_id  uuid references public.wallet_transactions (id) on delete set null,
  next_due_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists service_orders_user_idx on public.service_orders (user_id);

alter table public.service_orders enable row level security;

drop policy if exists "service_orders_read" on public.service_orders;
create policy "service_orders_read"
  on public.service_orders for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
