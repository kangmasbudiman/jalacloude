import { verifyWebhook, ZenySignatureError } from "@/lib/zeny";
import { serviceClient, settleTopup } from "@/lib/server/wallet-admin";

/**
 * POST /api/zeny/webhook
 * Didaftarkan di Dashboard Zeny → Developers → Webhooks (event: payment.paid).
 *
 * Alur: verifikasi tanda tangan (body mentah) → cocokkan paymentLinkReference
 * dengan ID wallet_transactions → pastikan nominal diterima cukup → ubah status
 * top-up dari "pending" ke "success" (settleTopup). Update bersyarat (status =
 * pending) membuat event duplikat/retry aman diproses ulang. Top-up dari alur
 * "Top-up & Bayar VPS" sekaligus dicatat sebagai pembelian.
 */
export async function POST(request: Request) {
  const raw = await request.text();

  let event;
  try {
    event = verifyWebhook(raw, request.headers);
  } catch (e) {
    if (e instanceof ZenySignatureError) {
      console.warn("zeny/webhook: ditolak —", e.message);
      return Response.json({ error: e.message }, { status: 400 });
    }
    return Response.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  // Event lain diabaikan tapi tetap dibalas 2xx supaya tidak di-retry
  if (event.type !== "payment.paid") {
    return Response.json({ received: true, ignored: event.type });
  }

  const payment = event.data.object;
  const reference = payment.paymentLinkReference ?? payment.reference;
  if (!reference || !/^[0-9a-f-]{36}$/i.test(reference)) {
    console.warn("zeny/webhook: reference tidak dikenali:", reference, "event", event.id);
    return Response.json({ received: true, ignored: "unknown_reference" });
  }

  const admin = serviceClient();
  if (!admin) {
    // 503 → Zeny akan mencoba lagi setelah konfigurasi diperbaiki
    return Response.json({ error: "Supabase belum dikonfigurasi." }, { status: 503 });
  }

  const { data: tx, error: txError } = await admin
    .from("wallet_transactions")
    .select("id, kind, amount, status")
    .eq("id", reference)
    .maybeSingle();
  if (txError) {
    console.error("zeny/webhook: gagal membaca transaksi:", txError.message);
    return Response.json({ error: "Gagal membaca transaksi." }, { status: 500 });
  }
  if (!tx || tx.kind !== "topup") {
    console.warn("zeny/webhook: transaksi tidak ditemukan untuk reference", reference);
    return Response.json({ received: true, ignored: "transaction_not_found" });
  }
  if (tx.status === "success") {
    return Response.json({ received: true, duplicate: true });
  }

  const diterima = Number(payment.amountReceived?.value ?? payment.amount?.value ?? 0);
  if (!(diterima >= Number(tx.amount))) {
    console.error(
      `zeny/webhook: nominal kurang untuk ${tx.id} — diterima ${diterima}, tagihan ${tx.amount}`,
    );
    return Response.json({ received: true, ignored: "amount_mismatch" });
  }

  try {
    await settleTopup(admin, tx.id, { payment_id: payment.id ?? null });
  } catch (e) {
    console.error("zeny/webhook:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Gagal menyimpan pembayaran." }, { status: 500 });
  }

  return Response.json({ received: true, transactionId: tx.id });
}
