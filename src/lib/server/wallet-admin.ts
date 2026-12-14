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

  await creditReferral(admin, tx.user_id, Number(tx.amount)).catch((e) =>
    console.warn("settleTopup: gagal memberi komisi:", e instanceof Error ? e.message : e),
  );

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

/** User yang login DAN ber-role admin. null = bukan admin / sesi tidak valid. */
export async function adminFromRequest(
  request: Request,
  admin: SupabaseClient,
): Promise<User | null> {
  const user = await userFromRequest(request);
  if (!user) return null;
  const { data } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return data?.role === "admin" ? user : null;
}

/** Persentase & batas komisi affiliate dari top-up pertama akun yang diajak */
export const KOMISI_PERSEN = 10;
export const KOMISI_MAKS = 100_000;

/**
 * Beri komisi ke pengajak saat akun yang diajak melunasi top-up.
 * Hanya sekali per akun yang diajak (dijaga index unik referral_from).
 */
export async function creditReferral(
  admin: SupabaseClient,
  userId: string,
  topupAmount: number,
): Promise<void> {
  const { data: profile } = await admin
    .from("profiles")
    .select("referred_by, email")
    .eq("id", userId)
    .maybeSingle();
  const referrer = profile?.referred_by as string | null | undefined;
  if (!referrer || referrer === userId) return;

  const komisi = Math.min(Math.floor((topupAmount * KOMISI_PERSEN) / 100), KOMISI_MAKS);
  if (komisi <= 0) return;

  const { error } = await admin.from("wallet_transactions").insert({
    user_id: referrer,
    kind: "topup",
    amount: komisi,
    description: `Komisi affiliate — ${maskEmail(String(profile?.email ?? ""))}`,
    status: "success",
    paid_at: new Date().toISOString(),
    referral_from: userId,
  });
  // 23505 = komisi untuk akun ini sudah pernah diberikan
  if (error && error.code !== "23505") {
    console.error("creditReferral:", error.message);
  }
}

/** a***@gmail.com */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "pengguna";
  return `${name.slice(0, 1)}***@${domain}`;
}
