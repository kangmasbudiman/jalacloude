import { createClient } from "@supabase/supabase-js";

/**
 * POST /api/invoice/mark-paid
 * Header: Authorization: Bearer <access_token Supabase milik user>
 *
 * Dipanggil otomatis setelah `purchase()` berhasil. Mencari invoice milik user
 * yang masih "sent" dengan nominal sama dengan pembayaran terakhir, lalu
 * menandainya "paid". Tidak menerima invoiceId dari klien — user tidak bisa
 * menandai sembarang invoice lunas tanpa transaksi pembayaran yang cocok.
 */
export async function POST(request: Request) {
  const token = (request.headers.get("authorization") ?? "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  if (!token) {
    return Response.json({ error: "Sesi tidak valid." }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) {
    return Response.json({ error: "Supabase belum dikonfigurasi." }, { status: 503 });
  }

  // Klien dengan JWT user → RLS membatasi transaksi yang bisa dibaca
  const sb = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: authError } = await sb.auth.getUser(token);
  const user = userData?.user;
  if (authError || !user) {
    return Response.json({ error: "Sesi tidak valid — silakan login ulang." }, { status: 401 });
  }

  // Hanya pembayaran yang baru saja terjadi (5 menit terakhir)
  const sejak = new Date(Date.now() - 5 * 60_000).toISOString();
  const { data: txs } = await sb
    .from("wallet_transactions")
    .select("amount, description")
    .eq("kind", "purchase")
    .eq("status", "success")
    .gte("created_at", sejak)
    .order("created_at", { ascending: false })
    .limit(1);
  const tx = txs?.[0];
  if (!tx) return Response.json({ marked: null });

  const amount = Number(tx.amount);
  const plan = String(tx.description ?? "").match(/Jala (Mini|Pro|Max)/)?.[0] ?? null;

  // Service role dipakai hanya untuk UPDATE status invoice (client tidak punya hak update)
  const admin = createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: invoices, error: listError } = await admin
    .from("invoices")
    .select("id, description")
    .eq("client_id", user.id)
    .eq("status", "sent")
    .eq("amount", amount)
    .order("issued_at", { ascending: false })
    .limit(50);
  if (listError) {
    console.error("mark-paid: gagal memuat invoice:", listError.message);
    return Response.json({ error: listError.message }, { status: 500 });
  }

  const calon = invoices ?? [];
  const cocokPlan = plan
    ? calon.find((i) => String(i.description ?? "").toLowerCase().includes(plan.toLowerCase()))
    : undefined;
  const target = cocokPlan ?? calon[0];
  if (!target) return Response.json({ marked: null });

  const { error: updateError } = await admin
    .from("invoices")
    .update({ status: "paid" })
    .eq("id", target.id)
    .eq("status", "sent");
  if (updateError) {
    console.error("mark-paid: gagal mengubah status:", updateError.message);
    return Response.json({ error: updateError.message }, { status: 500 });
  }

  return Response.json({ marked: target.id });
}
