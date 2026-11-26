import { createClient } from "@supabase/supabase-js";
import {
  createDynamicQris,
  createMayarInvoice,
  mayarConfigured,
  MayarError,
} from "@/lib/mayar";

/**
 * POST /api/mayar/checkout
 * Body: { transactionId: string, mobile: string }
 * Header: Authorization: Bearer <access_token Supabase milik user>
 *
 * Membuat (atau memakai ulang) invoice Mayar + QRIS dinamis untuk satu
 * transaksi dompet milik user yang sedang login. Idempoten: bila link sudah
 * pernah dibuat, disimpan di kolom wallet_transactions.payment_link/payment_qr.
 */
export async function POST(request: Request) {
  const token = (request.headers.get("authorization") ?? "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  if (!token) {
    return Response.json(
      { error: "Sesi tidak valid — silakan login ulang." },
      { status: 401 },
    );
  }

  let body: { transactionId?: string; mobile?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Body tidak valid." }, { status: 400 });
  }

  const transactionId = body.transactionId?.trim();
  const mobile = body.mobile?.replace(/[^\d+]/g, "").trim();
  if (!transactionId) {
    return Response.json({ error: "transactionId wajib diisi." }, { status: 400 });
  }
  if (!mobile || !/^(\+62|62|0)8\d{6,13}$/.test(mobile)) {
    return Response.json(
      { error: "Nomor WhatsApp tidak valid (mis. 081234567890)." },
      { status: 400 },
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return Response.json(
      { error: "Supabase belum dikonfigurasi di server." },
      { status: 503 },
    );
  }

  // Klien dengan JWT user → RLS tetap membatasi hanya transaksi miliknya
  const sb = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  // Ambil transaksi + identitas user (RLS memastikan milik sendiri)
  const { data: tx, error: txError } = await sb
    .from("wallet_transactions")
    .select("*")
    .eq("id", transactionId)
    .maybeSingle();
  if (txError || !tx) {
    return Response.json(
      { error: "Transaksi tidak ditemukan." },
      { status: 404 },
    );
  }

  // Idempoten — jangan buat invoice Mayar dobel untuk transaksi yang sama
  const existingLink = (tx as { payment_link?: string | null }).payment_link;
  const existingQr = (tx as { payment_qr?: string | null }).payment_qr;
  if (existingLink) {
    return Response.json({ link: existingLink, qr: existingQr ?? null });
  }

  if (!mayarConfigured()) {
    return Response.json(
      {
        error:
          "Mayar belum dikonfigurasi. Isi MAYAR_API_KEY (dan opsional MAYAR_API_URL) " +
          "di Environment Variables Vercel, lalu Redeploy. Untuk testing sandbox pakai https://api.mayar.io/hl/v2.",
      },
      { status: 503 },
    );
  }

  const { data: userData } = await sb.auth.getUser(token);
  const meta = (userData?.user?.user_metadata ?? {}) as Record<string, string | undefined>;
  const name = meta.full_name ?? userData?.user?.email ?? "Pelanggan";
  const email = userData?.user?.email ?? "pelanggan@jalacloud.id";
  const amount = Number(tx.amount);
  const expiredAt = new Date(Date.now() + 3 * 86_400_000).toISOString();

  try {
    // Invoice checkout (QRIS/VA/e-wallet/outlet) + QRIS dinamis (nominal pas)
    const [invoice, qris] = await Promise.all([
      createMayarInvoice({
        name,
        email,
        mobile,
        description: `Pembayaran ${tx.description} — Jala Cloud`,
        expiredAt,
        items: [
          { quantity: 1, rate: amount, description: String(tx.description ?? "Layanan Jala Cloud") },
        ],
        extraData: { transactionId: tx.id },
      }),
      createDynamicQris(amount).catch(() => null), // QRIS opsional — link tetap tampil
    ]);

    // Simpan ke transaksi bila kolomnya ada (abaikan bila migrasi belum dijalankan)
    const { error: updateError } = await sb
      .from("wallet_transactions")
      .update({ payment_link: invoice.link, payment_qr: qris?.url ?? null })
      .eq("id", tx.id);
    if (updateError) {
      console.warn("mayar/checkout: gagal menyimpan payment_link:", updateError.message);
    }

    return Response.json({ link: invoice.link, qr: qris?.url ?? null });
  } catch (e) {
    if (e instanceof MayarError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    console.error("mayar/checkout:", e);
    return Response.json(
      { error: "Gagal membuat pembayaran Mayar. Coba lagi." },
      { status: 502 },
    );
  }
}
