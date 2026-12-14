import { balanceOf, serviceClient, userFromRequest } from "@/lib/server/wallet-admin";
import { findServiceCategory, findServiceProduct } from "@/lib/services";

/**
 * Pesanan layanan (VPS NAT, Pods, App, Database, Storage, Email).
 * Header: Authorization: Bearer <access_token Supabase>
 *
 * Pelanggan:
 *   GET  /api/services                               → pesanan milik sendiri
 *   POST { action: "order", category, product, label, fields }  → potong saldo, status "pending"
 *   POST { action: "renew", id }                     → potong saldo, jatuh tempo +30 hari
 * Admin:
 *   GET  /api/services                               → semua pesanan + nama pelanggan
 *   POST { action: "activate", id, access_info }     → status "active", jatuh tempo +30 hari
 *   POST { action: "update_access", id, access_info }
 *   POST { action: "cancel", id, refund }            → status "cancelled" (+ saldo dikembalikan)
 *
 * Harga diambil dari katalog di server (src/lib/services.ts).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEKS_AMAN = /^[^\u0000-\u001f]*$/;

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function rp(n: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID").format(n)}`;
}

async function context(request: Request) {
  const admin = serviceClient();
  if (!admin) {
    return Response.json({ error: "Konfigurasi Supabase server belum lengkap." }, { status: 500 });
  }
  const user = await userFromRequest(request);
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  const { data } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return { admin, userId: user.id, isAdmin: data?.role === "admin" };
}

/** Potong saldo: kembalikan id transaksi pembelian, atau Response error */
async function charge(
  admin: NonNullable<ReturnType<typeof serviceClient>>,
  userId: string,
  price: number,
  description: string,
): Promise<string | Response> {
  const saldo = await balanceOf(admin, userId).catch(() => null);
  if (saldo === null) return Response.json({ error: "Gagal memeriksa saldo." }, { status: 500 });
  if (saldo < price) {
    return Response.json(
      { error: `Saldo tidak cukup. Sisa saldo: ${rp(saldo)} — silakan isi saldo terlebih dahulu.` },
      { status: 402 },
    );
  }
  const { data, error } = await admin
    .from("wallet_transactions")
    .insert({ user_id: userId, kind: "purchase", amount: price, description, status: "success" })
    .select("id")
    .single();
  if (error || !data) {
    return Response.json(
      { error: `Gagal memotong saldo: ${error?.message ?? "tidak diketahui"}` },
      { status: 500 },
    );
  }
  return data.id as string;
}

export async function GET(request: Request) {
  const ctx = await context(request);
  if (ctx instanceof Response) return ctx;

  let query = ctx.admin
    .from("service_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);
  if (!ctx.isAdmin) query = query.eq("user_id", ctx.userId);
  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let names: Record<string, string> = {};
  if (ctx.isAdmin && data?.length) {
    const { data: profiles } = await ctx.admin
      .from("profiles")
      .select("id, email, full_name")
      .in("id", [...new Set(data.map((o) => o.user_id))]);
    names = Object.fromEntries(
      (profiles ?? []).map((p) => [p.id, String(p.full_name || p.email || "Pelanggan")]),
    );
  }
  return Response.json({
    orders: (data ?? []).map((o) => ({ ...o, customer: names[o.user_id] ?? null })),
  });
}

export async function POST(request: Request) {
  const ctx = await context(request);
  if (ctx instanceof Response) return ctx;
  const { admin } = ctx;
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    id?: string;
    category?: string;
    product?: string;
    label?: string;
    fields?: Record<string, unknown>;
    access_info?: string;
    refund?: boolean;
  };
  const now = new Date();

  // ── Pesan baru ──────────────────────────────────────────────
  if (body.action === "order") {
    const found = findServiceProduct(String(body.category ?? ""), String(body.product ?? ""));
    if (!found) return Response.json({ error: "Produk tidak ditemukan." }, { status: 400 });
    const { category, product } = found;

    const label = String(body.label ?? "").trim();
    if (label.length < 1 || label.length > 80 || !TEKS_AMAN.test(label)) {
      return Response.json({ error: `${category.labelName} wajib diisi (1–80 karakter).` }, { status: 400 });
    }
    const notes: string[] = [];
    for (const f of category.fields) {
      const v = String(body.fields?.[f.key] ?? "").trim();
      if (f.required && !v) {
        return Response.json({ error: `${f.label} wajib diisi.` }, { status: 400 });
      }
      if (v.length > 200 || !TEKS_AMAN.test(v) || (f.options && v && !f.options.includes(v))) {
        return Response.json({ error: `${f.label} tidak valid.` }, { status: 400 });
      }
      if (v) notes.push(`${f.label}: ${v}`);
    }

    const { count } = await admin
      .from("service_orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.userId)
      .eq("status", "pending");
    if ((count ?? 0) >= 10) {
      return Response.json(
        { error: "Masih ada 10 pesanan yang sedang diproses. Tunggu sebagian aktif dulu." },
        { status: 429 },
      );
    }

    const txId = await charge(admin, ctx.userId, product.price, `${category.title} ${product.name} — ${label}`);
    if (txId instanceof Response) return txId;

    const { data: order, error } = await admin
      .from("service_orders")
      .insert({
        user_id: ctx.userId,
        category: category.slug,
        product: product.id,
        price: product.price,
        label,
        notes: notes.join("\n") || null,
        status: "pending",
        purchase_tx_id: txId,
      })
      .select()
      .single();
    if (error || !order) {
      await admin.from("wallet_transactions").delete().eq("id", txId);
      return Response.json({ error: `Gagal membuat pesanan: ${error?.message ?? "-"}` }, { status: 500 });
    }
    return Response.json({ order });
  }

  // ── Aksi atas pesanan yang sudah ada ────────────────────────
  if (!UUID.test(String(body.id ?? ""))) {
    return Response.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  const { data: order } = await admin.from("service_orders").select("*").eq("id", body.id).maybeSingle();
  if (!order || (!ctx.isAdmin && order.user_id !== ctx.userId)) {
    return Response.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  if (body.action === "renew") {
    if (order.user_id !== ctx.userId) {
      return Response.json({ error: "Hanya pemilik yang bisa memperpanjang." }, { status: 403 });
    }
    if (order.status !== "active") {
      return Response.json({ error: "Hanya layanan aktif yang bisa diperpanjang." }, { status: 409 });
    }
    const category = findServiceCategory(order.category);
    const txId = await charge(
      admin,
      ctx.userId,
      Number(order.price),
      `Perpanjangan ${category?.title ?? order.category} — ${order.label}`,
    );
    if (txId instanceof Response) return txId;
    const base = order.next_due_at ? new Date(order.next_due_at) : now;
    const { data, error } = await admin
      .from("service_orders")
      .update({ next_due_at: addDays(base > now ? base : now, 30).toISOString(), updated_at: now.toISOString() })
      .eq("id", order.id)
      .select()
      .single();
    if (error) {
      await admin.from("wallet_transactions").delete().eq("id", txId);
      return Response.json({ error: `Gagal memperpanjang: ${error.message}` }, { status: 500 });
    }
    return Response.json({ order: data });
  }

  // ── Aksi khusus admin ───────────────────────────────────────
  if (!ctx.isAdmin) return Response.json({ error: "Akses ditolak." }, { status: 403 });
  const access = String(body.access_info ?? "").trim().slice(0, 4000);

  if (body.action === "activate" || body.action === "update_access") {
    if (order.status === "cancelled") {
      return Response.json({ error: "Pesanan sudah dibatalkan." }, { status: 409 });
    }
    const patch: Record<string, unknown> = { access_info: access || null, updated_at: now.toISOString() };
    if (body.action === "activate") {
      patch.status = "active";
      if (!order.next_due_at) patch.next_due_at = addDays(now, 30).toISOString();
    }
    const { data, error } = await admin
      .from("service_orders")
      .update(patch)
      .eq("id", order.id)
      .select()
      .single();
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ order: data });
  }

  if (body.action === "cancel") {
    // Bersyarat → klik ganda tidak mengembalikan saldo dua kali
    const { data: updated, error } = await admin
      .from("service_orders")
      .update({ status: "cancelled", updated_at: now.toISOString() })
      .eq("id", order.id)
      .neq("status", "cancelled")
      .select("id");
    if (error) return Response.json({ error: error.message }, { status: 500 });
    if (!updated?.length) return Response.json({ error: "Pesanan sudah dibatalkan." }, { status: 409 });

    if (body.refund) {
      const category = findServiceCategory(order.category);
      const { error: refundError } = await admin.from("wallet_transactions").insert({
        user_id: order.user_id,
        kind: "topup",
        amount: Number(order.price),
        description: `Pengembalian dana ${category?.title ?? order.category} — ${order.label}`,
        status: "success",
        paid_at: now.toISOString(),
      });
      if (refundError) {
        return Response.json(
          { error: `Pesanan dibatalkan, tetapi refund gagal: ${refundError.message}` },
          { status: 500 },
        );
      }
    }
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Aksi tidak dikenal." }, { status: 400 });
}
