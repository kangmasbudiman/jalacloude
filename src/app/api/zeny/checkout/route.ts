import { createClient } from "@supabase/supabase-js";
import { createPaymentLink, zenyConfigured, ZenyError } from "@/lib/zeny";

/**
 * POST /api/zeny/checkout
 * Body: { transactionId: string }
 * Header: Authorization: Bearer <access_token Supabase milik user>
 *
 * Membuat (atau memakai ulang) Payment Link Zeny untuk satu transaksi top-up
 * milik user yang sedang login. Idempoten: link disimpan di
 * wallet_transactions.payment_link, dan Idempotency-Key ke Zeny diturunkan
 * dari ID transaksi. Status lunas diisi oleh /api/zeny/webhook, bukan di sini.
 */
export async function POST(request: Request) {
  const token = (request.headers.get("authorization") ?? "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  if (!token) {
    return Response.json({ error: "Sesi tidak valid — silakan login ulang." }, { status: 401 });
  }

  let body: { transactionId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Body tidak valid." }, { status: 400 });
  }
  const transactionId = body.transactionId?.trim();
  if (!transactionId) {
    return Response.json({ error: "transactionId wajib diisi." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) {
    return Response.json({ error: "Supabase belum dikonfigurasi di server." }, { status: 503 });
  }

  // Klien dengan JWT user → RLS memastikan transaksi milik sendiri
  const sb = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: authError } = await sb.auth.getUser(token);
  if (authError || !userData?.user) {
    return Response.json({ error: "Sesi tidak valid — silakan login ulang." }, { status: 401 });
  }

  const { data: tx, error: txError } = await sb
    .from("wallet_transactions")
    .select("id, kind, amount, description, purchase_description, status, payment_link")
    .eq("id", transactionId)
    .maybeSingle();
  if (txError || !tx) {
    return Response.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
  }
  if (tx.kind !== "topup") {
    return Response.json(
      { error: "Pembayaran online hanya untuk tagihan top-up." },
      { status: 400 },
    );
  }
  if (tx.status !== "pending") {
    return Response.json(
      { error: tx.status === "success" ? "Tagihan ini sudah lunas." : "Tagihan ini tidak bisa dibayar." },
      { status: 409 },
    );
  }

  // Idempoten — jangan buat link dobel untuk transaksi yang sama
  if (tx.payment_link) {
    return Response.json({ link: tx.payment_link });
  }

  if (!zenyConfigured()) {
    return Response.json(
      {
        error:
          "Zeny belum dikonfigurasi. Isi ZENY_SECRET_KEY dan ZENY_API_URL " +
          "(salin dari Dashboard Zeny → Developers) di Environment Variables, lalu Redeploy.",
      },
      { status: 503 },
    );
  }

  const amount = Number(tx.amount);
  const origin = new URL(request.url).origin;

  try {
    const link = await createPaymentLink({
      // Judul singkat tanpa deskripsi tambahan: halaman Zeny sudah mengulang
      // judul ini di kalimat "Bayar dengan aman ke …", jadi teks lain jadi berulang.
      name: `Jala Cloud — ${judulTagihan(tx.purchase_description, tx.description)}`,
      amount,
      reference: tx.id,
      expiresAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      successRedirectUrl: `${origin}/invoice/${tx.id}`,
    });

    // Tulis lewat service role: kolom pembayaran tidak boleh diubah user sendiri
    const admin = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: updateError } = await admin
      .from("wallet_transactions")
      .update({ payment_link: link.url, payment_link_id: link.id })
      .eq("id", tx.id);
    if (updateError) {
      console.warn("zeny/checkout: gagal menyimpan payment_link:", updateError.message);
    }

    return Response.json({ link: link.url });
  } catch (e) {
    if (e instanceof ZenyError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    console.error("zeny/checkout:", e);
    return Response.json({ error: "Gagal membuat pembayaran Zeny. Coba lagi." }, { status: 502 });
  }
}

/** "Pembayaran VPS Jala Pro — langganan bulanan" → "VPS Jala Pro (1 bulan)"; selain itu "Top-up saldo" */
function judulTagihan(purchase: string | null, description: string | null): string {
  const plan = String(purchase ?? "").match(/Jala (Mini|Pro|Max)/)?.[0];
  if (plan) return `VPS ${plan} (1 bulan)`;
  if (purchase) return String(purchase).replace(/^Pembayaran\s+/i, "").slice(0, 80);
  return /top-?up/i.test(String(description ?? "")) || !description ? "Top-up saldo" : String(description).slice(0, 80);
}
