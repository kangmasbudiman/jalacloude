import { supabase } from "@/lib/supabase";
import { currentUserId, isDemoMode, lsGet, lsSet } from "@/lib/common";

export type WalletTransaction = {
  id: string;
  user_id: string;
  /** topup = isi saldo, purchase = pembelian/pemakaian */
  kind: "topup" | "purchase";
  /** selalu positif; arah ditentukan oleh kind */
  amount: number;
  description: string;
  status: string;
  created_at: string;
  /** Link checkout Zeny (dinamis, dibuat lewat /api/zeny/checkout) */
  payment_link?: string | null;
  /** @deprecated peninggalan Mayar, tidak dipakai lagi */
  payment_qr?: string | null;
  /** Top-up "Top-up & Bayar VPS": pembelian yang dicatat otomatis setelah lunas */
  purchase_description?: string | null;
};

function uid(): string {
  return crypto.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function lsAll(): WalletTransaction[] {
  return lsGet<WalletTransaction[]>("wallet", []);
}

function lsSave(all: WalletTransaction[]) {
  lsSet("wallet", all);
}

/** Saldo saat ini = total top-up − total pembelian */
export async function getBalance(): Promise<number> {
  const txs = await listTransactions();
  return txs.reduce(
    (acc, t) => acc + (t.status === "success" ? (t.kind === "topup" ? t.amount : -t.amount) : 0),
    0,
  );
}

/** Daftar transaksi (terbaru dulu) */
export async function listTransactions(): Promise<WalletTransaction[]> {
  if (isDemoMode || !supabase) {
    return lsAll();
  }
  const { data, error } = await supabase
    .from("wallet_transactions")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("listTransactions:", error.message);
    throw new Error("Gagal memuat transaksi. Pastikan skema SQL sudah dijalankan.");
  }
  return (data ?? []) as WalletTransaction[];
}

/** Satu transaksi berdasarkan id (untuk halaman invoice) */
export async function getTransaction(id: string): Promise<WalletTransaction | null> {
  if (isDemoMode || !supabase) {
    return lsAll().find((t) => t.id === id) ?? null;
  }
  const { data, error } = await supabase
    .from("wallet_transactions")
    .select("*")
    .eq("id", id)
    .single();
  if (error) return null;
  return data as WalletTransaction;
}

/** Nomor invoice yang stabil dari transaksi (INV-YYYYMMDD-XXXX) */
export function invoiceNumber(t: WalletTransaction): string {
  const d = new Date(t.created_at);
  const ymd = [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("");
  return `INV-${ymd}-${t.id.replace(/-/g, "").slice(0, 4).toUpperCase()}`;
}

/** Ajukan pengisian saldo (menunggu konfirmasi admin). */
export async function topUp(amount: number, description = "Pengisian saldo"): Promise<string> {
  if (amount <= 0) throw new Error("Nominal top-up harus lebih dari 0");
  return insertTx({ kind: "topup", amount, description });
}

/**
 * Buat (atau ambil ulang) link checkout Zeny untuk top-up yang masih pending.
 * Kembalikan URL halaman bayar Zeny — arahkan browser ke sana.
 */
export async function payOnline(transactionId: string): Promise<string> {
  if (isDemoMode || !supabase) {
    throw new Error("Pembayaran online hanya aktif di produksi (Supabase + Zeny).");
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sesi login tidak ditemukan. Silakan masuk lagi.");
  const res = await fetch("/api/zeny/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ transactionId }),
  });
  const json = (await res.json().catch(() => ({}))) as { link?: string; error?: string };
  if (!res.ok || !json.link) throw new Error(json.error ?? "Gagal membuat link pembayaran Zeny.");
  return json.link;
}

/**
 * "Top-up & Bayar VPS": buat tagihan top-up (pending) yang membawa deskripsi
 * pembelian. Pelanggan membayar lewat Zeny di halaman invoice; setelah lunas
 * (webhook Zeny / konfirmasi admin) server otomatis mencatat pembelian VPS
 * dan menandai invoice yang cocok sebagai lunas.
 *
 * WAJIB SUPABASE. Mengembalikan ID top-up → arahkan user ke /invoice/<id>.
 */
export async function topUpAndPayVps(
  amount: number,
  description: string,
): Promise<{ topupId: string }> {
  if (isDemoMode || !supabase) {
    throw new Error(
      "Pembayaran ini wajib Supabase. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local, jalankan supabase/schema.sql, lalu restart server.",
    );
  }
  if (!(amount > 0)) throw new Error("Nominal pembayaran tidak valid");

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) {
    throw new Error("Silakan login dengan Google terlebih dahulu untuk membayar.");
  }

  const topupId = await insertTx({
    kind: "topup",
    amount,
    description: `Top-up saldo — ${description}`,
    purchaseDescription: description,
  });
  return { topupId };
}

/** Tandai invoice tagihan yang cocok sebagai lunas (best-effort, boleh gagal) */
async function tandaiInvoiceSetelahBayar(amount: number): Promise<void> {
  try {
    if (isDemoMode || !supabase) {
      const { listMyInvoices, setInvoiceStatus } = await import("@/lib/invoice-service");
      const me = await currentUserId();
      const inv = (await listMyInvoices()).find(
        (i) => i.client_id === me && i.status === "sent" && Number(i.amount) === amount,
      );
      if (inv) await setInvoiceStatus(inv, "paid");
      return;
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch("/api/invoice/mark-paid", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  } catch (e) {
    // Pembelian tetap berhasil walau sinkronisasi invoice gagal — admin bisa tandai manual.
    console.warn("tandaiInvoiceSetelahBayar:", e);
  }
}

/**
 * Catat pembelian dari saldo. Saldo diperiksa ulang di server (/api/wallet);
 * throw bila saldo kurang. Mengembalikan ID pembelian.
 */
export async function purchase(amount: number, description: string): Promise<string> {
  const saldo = await getBalance();
  if (saldo < amount) {
    throw new Error(`Saldo tidak cukup. Sisa saldo: Rp ${new Intl.NumberFormat("id-ID").format(saldo)} — silakan isi saldo terlebih dahulu.`);
  }
  const id = await insertTx({ kind: "purchase", amount, description });
  await tandaiInvoiceSetelahBayar(amount);
  return id;
}

async function insertTx(input: {
  kind: WalletTransaction["kind"];
  amount: number;
  description: string;
  status?: string;
  /** Hanya top-up: pembelian yang dicatat otomatis setelah top-up lunas */
  purchaseDescription?: string;
}): Promise<string> {
  if (isDemoMode || !supabase) {
    const { purchaseDescription: _pd, ...rest } = input;
    const tx: WalletTransaction = {
      id: uid(),
      user_id: "demo",
      status: "success",
      created_at: new Date().toISOString(),
      ...rest,
    };
    lsSave([tx, ...lsAll()]);
    return tx.id;
  }
  // Simpan lewat API server (service role) — user_id diambil dari JWT yang
  // terverifikasi. Server yang menentukan status (top-up selalu pending,
  // pembelian butuh saldo cukup); client tidak punya hak tulis (RLS).
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Sesi login tidak ditemukan. Silakan masuk dengan Google lagi.");

  const res = await fetch("/api/wallet", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const json = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
  if (!res.ok || !json.id) {
    throw new Error(json.error ?? "Gagal menyimpan transaksi.");
  }
  return json.id;
}

/** Admin: konfirmasi / tolak top-up (butuh sesi admin). */
export async function adminSetTopupStatus(
  id: string,
  status: "success" | "rejected",
): Promise<void> {
  if (isDemoMode || !supabase) {
    lsSave(lsAll().map((t) => (t.id === id ? { ...t, status } : t)));
    return;
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sesi login tidak ditemukan.");
  const res = await fetch("/api/admin/topup", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ id, status }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(json.error ?? "Gagal memperbarui status top-up.");
}

/** Hapus transaksi yang belum lunas (pending/rejected) — khusus admin */
export async function adminDeleteTransaction(id: string): Promise<void> {
  if (isDemoMode || !supabase) {
    lsSave(lsAll().filter((t) => t.id !== id));
    return;
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sesi login tidak ditemukan.");
  const res = await fetch("/api/admin/transactions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: "delete", id }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(json.error ?? "Gagal menghapus transaksi.");
}
