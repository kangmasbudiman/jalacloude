import { adminFromRequest, serviceClient } from "@/lib/server/wallet-admin";

/**
 * Hapus riwayat transaksi dompet (khusus admin).
 *   POST { action: "delete", id }
 *
 * Hanya transaksi yang belum lunas (pending/rejected) yang boleh dihapus,
 * karena saldo dihitung dari transaksi berstatus success.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const admin = serviceClient();
  if (!admin) {
    return Response.json({ error: "Konfigurasi Supabase server belum lengkap." }, { status: 500 });
  }
  const user = await adminFromRequest(request, admin);
  if (!user) return Response.json({ error: "Akses ditolak." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as { action?: string; id?: string };
  if (body.action !== "delete" || !body.id || !UUID.test(body.id)) {
    return Response.json({ error: "Parameter tidak valid." }, { status: 400 });
  }

  const { data, error } = await admin
    .from("wallet_transactions")
    .delete()
    .eq("id", body.id)
    .in("status", ["pending", "rejected"])
    .select("id");
  if (error) {
    return Response.json({ error: `Gagal menghapus: ${error.message}` }, { status: 500 });
  }
  if (!data || data.length === 0) {
    return Response.json(
      { error: "Transaksi tidak ditemukan atau sudah lunas (tidak bisa dihapus)." },
      { status: 409 },
    );
  }
  return Response.json({ ok: true });
}
