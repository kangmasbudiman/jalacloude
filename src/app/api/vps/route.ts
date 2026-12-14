import { OS_OPTIONS, REGIONS, VPS_PLANS, findPlan } from "@/lib/plans";
import {
  balanceOf,
  markMatchingInvoicePaid,
  serviceClient,
  userFromRequest,
} from "@/lib/server/wallet-admin";

/**
 * POST /api/vps — aksi VPS yang memotong saldo, dijalankan atomik di server.
 * Header: Authorization: Bearer <access_token Supabase>
 *
 *   { action: "order", name, plan, os, region } → potong saldo + buat server
 *   { action: "renew", id }                     → potong saldo + perpanjang 30 hari
 *
 * Harga diambil dari VPS_PLANS di server (bukan dari client). Bila langkah
 * kedua gagal, pembelian dihapus lagi supaya saldo kembali.
 * Client tidak punya hak INSERT / ubah jatuh tempo (lihat secure-services.sql).
 */

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function randomIp(): string {
  return `10.20.${Math.floor(Math.random() * 40 + 1)}.${Math.floor(Math.random() * 250 + 1)}`;
}

/** Sama dengan getNextDueAt di vps-service (fallback bila next_due_at kosong) */
function nextDueOf(s: { next_due_at: string | null; created_at: string; due_day: number | null }): Date {
  if (s.next_due_at) return new Date(s.next_due_at);
  const next = addDays(new Date(s.created_at), 30);
  if (s.due_day) next.setDate(Math.min(s.due_day, 28));
  return next;
}

export async function POST(request: Request) {
  const admin = serviceClient();
  if (!admin) {
    return Response.json({ error: "Konfigurasi Supabase server belum lengkap." }, { status: 500 });
  }
  const user = await userFromRequest(request);
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    id?: string;
    name?: string;
    plan?: string;
    os?: string;
    region?: string;
  };

  // ── Hitung harga & siapkan aksi ─────────────────────────────
  let price: number;
  let description: string;
  let existing:
    | { id: string; user_id: string; name: string; plan: string; next_due_at: string | null; created_at: string; due_day: number | null }
    | null = null;

  if (body.action === "order") {
    const plan = VPS_PLANS.find((p) => p.name === body.plan);
    const name = String(body.name ?? "").trim();
    if (
      !plan ||
      !OS_OPTIONS.includes(String(body.os)) ||
      !REGIONS.includes(String(body.region)) ||
      !/^[^\u0000-\u001f]{1,63}$/.test(name)
    ) {
      return Response.json(
        { error: "Data server tidak valid (nama 1–63 karakter)." },
        { status: 400 },
      );
    }
    price = plan.price;
    description = `Pembelian VPS ${plan.name} — ${name}`;
  } else if (body.action === "renew") {
    const { data } = await admin
      .from("vps_servers")
      .select("id, user_id, name, plan, next_due_at, created_at, due_day")
      .eq("id", String(body.id ?? ""))
      .maybeSingle();
    if (!data || data.user_id !== user.id) {
      return Response.json({ error: "Server tidak ditemukan." }, { status: 404 });
    }
    existing = data;
    price = findPlan(data.plan).price;
    description = `Perpanjangan VPS ${data.plan} — ${data.name}`;
  } else {
    return Response.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  }

  // ── Cek saldo & potong ──────────────────────────────────────
  const saldo = await balanceOf(admin, user.id).catch(() => null);
  if (saldo === null) return Response.json({ error: "Gagal memeriksa saldo." }, { status: 500 });
  if (saldo < price) {
    return Response.json(
      {
        error: `Saldo tidak cukup. Sisa saldo: Rp ${new Intl.NumberFormat("id-ID").format(saldo)} — silakan isi saldo terlebih dahulu.`,
      },
      { status: 402 },
    );
  }
  const { data: purchase, error: purchaseError } = await admin
    .from("wallet_transactions")
    .insert({ user_id: user.id, kind: "purchase", amount: price, description, status: "success" })
    .select("id")
    .single();
  if (purchaseError || !purchase) {
    return Response.json(
      { error: `Gagal memotong saldo: ${purchaseError?.message ?? "tidak diketahui"}` },
      { status: 500 },
    );
  }
  const batalkan = () => admin.from("wallet_transactions").delete().eq("id", purchase.id);

  // ── Jalankan aksi ───────────────────────────────────────────
  let server: unknown;
  if (existing) {
    const base = nextDueOf(existing);
    const now = new Date();
    const nextDue = addDays(base > now ? base : now, 30);
    const { data, error } = await admin
      .from("vps_servers")
      .update({ next_due_at: nextDue.toISOString(), due_day: nextDue.getDate(), status: "running" })
      .eq("id", existing.id)
      .select()
      .single();
    if (error) {
      await batalkan();
      return Response.json({ error: `Gagal memperpanjang server: ${error.message}` }, { status: 500 });
    }
    server = data;
  } else {
    const nextDue = addDays(new Date(), 30);
    const { data, error } = await admin
      .from("vps_servers")
      .insert({
        user_id: user.id,
        name: String(body.name).trim(),
        plan: String(body.plan),
        os: String(body.os),
        region: String(body.region),
        ip: randomIp(),
        status: "running",
        due_day: nextDue.getDate(),
        next_due_at: nextDue.toISOString(),
      })
      .select()
      .single();
    if (error) {
      await batalkan();
      return Response.json({ error: `Gagal membuat server: ${error.message}` }, { status: 500 });
    }
    server = data;
  }

  await markMatchingInvoicePaid(admin, user.id, price, description).catch((e) =>
    console.warn("api/vps: gagal menandai invoice:", e instanceof Error ? e.message : e),
  );
  return Response.json({ server });
}
