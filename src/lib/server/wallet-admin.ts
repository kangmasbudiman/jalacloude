/**
 * Helper server-only untuk transaksi dompet (service role).
 * Semua penulisan ke wallet_transactions WAJIB lewat sini / route handler —
 * client hanya punya hak baca (lihat supabase/secure-wallet.sql).
 */
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

export function serviceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return null;
  return createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Ambil user dari header Authorization: Bearer <JWT Supabase>. null = tidak valid. */
export async function userFromRequest(request: Request): Promise<User | null> {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return null;
  const sb = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await sb.auth.getUser(token);
  return error ? null : (data.user ?? null);
}

/** Saldo = Σ top-up sukses − Σ pembelian sukses (dihitung di server) */
export async function balanceOf(admin: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await admin
    .from("wallet_transactions")
    .select("kind, amount")
    .eq("user_id", userId)
    .eq("status", "success");
  if (error) throw new Error(`Gagal menghitung saldo: ${error.message}`);
  return (data ?? []).reduce(
    (acc, t) => acc + (t.kind === "topup" ? Number(t.amount) : -Number(t.amount)),
    0,
  );
}

/**
 * Tandai invoice "sent" milik user yang nominalnya sama sebagai "paid".
 * Prioritaskan invoice yang deskripsinya menyebut paket (Jala Mini/Pro/Max).
 */
export async function markMatchingInvoicePaid(
  admin: SupabaseClient,
  userId: string,
  amount: number,
  description: string,
): Promise<string | null> {
  const plan = description.match(/Jala (Mini|Pro|Max)/)?.[0] ?? null;
  const { data: invoices, error } = await admin
    .from("invoices")
    .select("id, description")
    .eq("client_id", userId)
    .eq("status", "sent")
    .eq("amount", amount)
    .order("issued_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`Gagal memuat invoice: ${error.message}`);

  const calon = invoices ?? [];
  const target =
    (plan
      ? calon.find((i) => String(i.description ?? "").toLowerCase().includes(plan.toLowerCase()))
      : undefined) ?? calon[0];
  if (!target) return null;

  const { error: updateError } = await admin
    .from("invoices")
    .update({ status: "paid" })
    .eq("id", target.id)
    .eq("status", "sent");
  if (updateError) throw new Error(`Gagal mengubah status invoice: ${updateError.message}`);
  return target.id as string;
}

/**
 * Lunaskan top-up "pending" → "success" (dipakai webhook Zeny & konfirmasi admin).
 * Update bersyarat → aman dipanggil berulang (retry webhook, klik ganda admin).
 * Bila top-up membawa `purchase_description` (alur "Top-up & Bayar VPS"),
 * pembelian dicatat otomatis dan invoice yang cocok ditandai lunas.
 * @returns true bila baris ini baru saja dilunaskan oleh panggilan ini.
 */
export async function settleTopup(
  admin: SupabaseClient,
  txId: string,
  extra: Record<string, unknown> = {},
): Promise<boolean> {
  const { data: updated, error } = await admin
    .from("wallet_transactions")
    .update({ status: "success", paid_at: new Date().toISOString(), ...extra })
    .eq("id", txId)
    .eq("kind", "topup")
    .eq("status", "pending")
    .select("id, user_id, amount, purchase_description");
  if (error) throw new Error(`Gagal melunaskan top-up: ${error.message}`);
  const tx = updated?.[0] as
    | { id: string; user_id: string; amount: number; purchase_description: string | null }
    | undefined;
  if (!tx) return false;

  if (tx.purchase_description) {
    const amount = Number(tx.amount);
    const { error: purchaseError } = await admin.from("wallet_transactions").insert({
      user_id: tx.user_id,
      kind: "purchase",
      amount,
      description: tx.purchase_description,
      status: "success",
    });
    if (purchaseError) {
      // Saldo tetap masuk; user bisa bayar manual dari saldo.
      console.error("settleTopup: gagal mencatat pembelian:", purchaseError.message);
      return true;
    }
    await markMatchingInvoicePaid(admin, tx.user_id, amount, tx.purchase_description).catch((e) =>
      console.warn("settleTopup: gagal menandai invoice:", e instanceof Error ? e.message : e),
    );
  }
  return true;
}
