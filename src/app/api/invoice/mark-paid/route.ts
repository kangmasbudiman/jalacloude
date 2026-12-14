import { markMatchingInvoicePaid, serviceClient, userFromRequest } from "@/lib/server/wallet-admin";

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
  const admin = serviceClient();
  if (!admin) {
    return Response.json({ error: "Supabase belum dikonfigurasi." }, { status: 503 });
  }
  const user = await userFromRequest(request);
  if (!user) {
    return Response.json({ error: "Sesi tidak valid — silakan login ulang." }, { status: 401 });
  }

  // Hanya pembayaran yang baru saja terjadi (5 menit terakhir)
  const sejak = new Date(Date.now() - 5 * 60_000).toISOString();
  const { data: txs } = await admin
    .from("wallet_transactions")
    .select("amount, description")
    .eq("user_id", user.id)
    .eq("kind", "purchase")
    .eq("status", "success")
    .gte("created_at", sejak)
    .order("created_at", { ascending: false })
    .limit(1);
  const tx = txs?.[0];
  if (!tx) return Response.json({ marked: null });

  try {
    const marked = await markMatchingInvoicePaid(
      admin,
      user.id,
      Number(tx.amount),
      String(tx.description ?? ""),
    );
    return Response.json({ marked });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Gagal menandai invoice.";
    console.error("mark-paid:", msg);
    return Response.json({ error: msg }, { status: 500 });
  }
}
