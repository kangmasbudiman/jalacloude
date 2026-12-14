import { balanceOf, serviceClient, userFromRequest } from "@/lib/server/wallet-admin";

/** Batas atas nominal per transaksi (Rp 100 juta) — cegah input tak wajar */
const MAKS_NOMINAL = 100_000_000;

/**
 * POST /api/wallet — catat transaksi dompet milik user yang login.
 *
 * Aturan keamanan (server yang menentukan, bukan client):
 * - topup   → SELALU "pending". Jadi "success" hanya lewat webhook Zeny
 *             (/api/zeny/webhook) atau konfirmasi admin (/api/admin/topup).
 *             `purchaseDescription` opsional: setelah top-up lunas, webhook
 *             otomatis mencatat pembelian ini (alur "Top-up & Bayar VPS").
 * - purchase → "success" hanya bila saldo (dihitung di server) mencukupi.
 */
export async function POST(request: Request) {
  const admin = serviceClient();
  if (!admin) {
    return Response.json({ error: "Konfigurasi Supabase server belum lengkap." }, { status: 500 });
  }
  const user = await userFromRequest(request);
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as {
    kind?: string;
    amount?: number;
    description?: string;
    purchaseDescription?: string;
  };
  const amount = Math.round(Number(body.amount));
  const description = String(body.description ?? "").trim().slice(0, 300);
  if (
    (body.kind !== "topup" && body.kind !== "purchase") ||
    !(amount > 0 && amount <= MAKS_NOMINAL) ||
    !description
  ) {
    return Response.json({ error: "Data transaksi tidak valid." }, { status: 400 });
  }

  if (body.kind === "purchase") {
    const saldo = await balanceOf(admin, user.id).catch(() => null);
    if (saldo === null) {
      return Response.json({ error: "Gagal memeriksa saldo." }, { status: 500 });
    }
    if (saldo < amount) {
      return Response.json(
        {
          error: `Saldo tidak cukup. Sisa saldo: Rp ${new Intl.NumberFormat("id-ID").format(saldo)} — silakan isi saldo terlebih dahulu.`,
        },
        { status: 402 },
      );
    }
  }

  const row: Record<string, unknown> = {
    user_id: user.id,
    kind: body.kind,
    amount,
    description,
    status: body.kind === "topup" ? "pending" : "success",
  };
  const purchaseDescription = String(body.purchaseDescription ?? "").trim().slice(0, 300);
  if (body.kind === "topup" && purchaseDescription) {
    row.purchase_description = purchaseDescription;
  }

  const { data, error } = await admin.from("wallet_transactions").insert(row).select("id").single();
  if (error) {
    return Response.json({ error: `Gagal menyimpan transaksi: ${error.message}` }, { status: 500 });
  }
  return Response.json({ id: (data as { id: string }).id });
}
