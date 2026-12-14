import { supabase } from "@/lib/supabase";
import { isDemoMode, currentUserId, lsGet, lsSet } from "@/lib/common";

export type VpsStatus = "running" | "stopped";

export type VpsServer = {
  id: string;
  user_id: string;
  name: string;
  plan: string;
  os: string;
  region: string;
  ip: string;
  /** Port NAT — hanya diisi untuk VPS yang berbagi IP publik dengan server lain */
  port: number | null;
  /** Tanggal jatuh tempo tagihan bulanan (1–31) */
  due_day: number | null;
  /** Tanggal jatuh tempo berikutnya (ISO). */
  next_due_at: string | null;
  status: VpsStatus;
  created_at: string;
};

export type CreateVpsInput = Pick<
  VpsServer,
  "name" | "plan" | "os" | "region" | "ip" | "status"
>;

function uid(): string {
  return crypto.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** IP dummy lokal ala NAT */
function randomIp(): string {
  return `10.20.${Math.floor(Math.random() * 40 + 1)}.${Math.floor(Math.random() * 250 + 1)}`;
}

/** Ambil semua server milik pengguna (terbaru dulu) */
export async function listVps(): Promise<VpsServer[]> {
  if (isDemoMode || !supabase) {
    return lsGet<VpsServer[]>("vps", []);
  }
  const { data, error } = await supabase
    .from("vps_servers")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("listVps:", error.message);
    throw new Error("Gagal memuat daftar server. Pastikan skema SQL sudah dijalankan.");
  }
  return (data ?? []) as VpsServer[];
}

/** Server milik client tertentu (khusus admin — untuk kirim invoice) */
export async function listVpsOfClient(userId: string): Promise<VpsServer[]> {
  if (isDemoMode || !supabase) {
    return lsGet<VpsServer[]>("vps", []).filter((s) => s.user_id === userId);
  }
  const { data, error } = await supabase
    .from("vps_servers")
    .select("*")
    .eq("user_id", userId)
    .order("due_day", { ascending: true, nullsFirst: false });
  if (error) {
    console.error("listVpsOfClient:", error.message);
    throw new Error(`Gagal memuat order client: ${error.message}`);
  }
  return (data ?? []) as VpsServer[];
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Hitung jatuh tempo berikutnya dari server (fallback jika next_due_at belum ada). */
export function getNextDueAt(server: VpsServer): Date {
  if (server.next_due_at) return new Date(server.next_due_at);
  const base = new Date(server.created_at);
  // fallback: 30 hari dari dibuat, selaraskan ke due_day bila ada
  const next = addDays(base, 30);
  if (server.due_day) next.setDate(Math.min(server.due_day, 28));
  return next;
}

export function daysUntilDue(server: VpsServer): number {
  const due = getNextDueAt(server);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

/** POST /api/vps dengan sesi user (aksi yang memotong saldo) */
async function vpsApi(body: Record<string, unknown>): Promise<VpsServer> {
  const { data } = await supabase!.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sesi login tidak ditemukan. Silakan masuk lagi.");
  const res = await fetch("/api/vps", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { server?: VpsServer; error?: string };
  if (!res.ok || !json.server) throw new Error(json.error ?? "Permintaan VPS gagal.");
  return json.server;
}

/**
 * Pesan server baru: saldo dipotong + server dibuat sekaligus di server
 * (/api/vps). Harga ditentukan server dari paket. Mode demo: lokal.
 */
export async function orderVps(input: Omit<CreateVpsInput, "ip" | "status">): Promise<VpsServer> {
  if (!isDemoMode && supabase) {
    return vpsApi({ action: "order", ...input });
  }
  const { purchase } = await import("@/lib/wallet-service");
  const { findPlan } = await import("@/lib/plans");
  await purchase(findPlan(input.plan).price, `Pembelian VPS ${input.plan} — ${input.name}`);
  const now = new Date();
  const nextDue = addDays(now, 30);
  const server: VpsServer = {
    id: uid(),
    user_id: await currentUserId(),
    created_at: now.toISOString(),
    port: null,
    ...input,
    ip: randomIp(),
    status: "running",
    due_day: nextDue.getDate(),
    next_due_at: nextDue.toISOString(),
  };
  lsSet("vps", [server, ...lsGet<VpsServer[]>("vps", [])]);
  return server;
}

/** Ubah status server (start/stop) */
export async function setVpsStatus(id: string, status: VpsStatus): Promise<void> {
  if (isDemoMode || !supabase) {
    lsSet(
      "vps",
      lsGet<VpsServer[]>("vps", []).map((s) => (s.id === id ? { ...s, status } : s)),
    );
    return;
  }
  const { error } = await supabase
    .from("vps_servers")
    .update({ status })
    .eq("id", id);
  if (error) throw new Error(`Gagal mengubah status: ${error.message}`);
}

/** Hapus server */
export async function deleteVps(id: string): Promise<void> {
  if (isDemoMode || !supabase) {
    lsSet("vps", lsGet<VpsServer[]>("vps", []).filter((s) => s.id !== id));
    return;
  }
  const { error } = await supabase.from("vps_servers").delete().eq("id", id);
  if (error) throw new Error(`Gagal menghapus server: ${error.message}`);
}

/**
 * Perpanjang VPS 30 hari dari jatuh tempo berikutnya (atau dari sekarang jika
 * sudah lewat). Saldo dipotong + jatuh tempo diubah sekaligus di server.
 */
export async function renewVps(id: string): Promise<VpsServer> {
  if (!isDemoMode && supabase) {
    return vpsApi({ action: "renew", id });
  }
  const server = lsGet<VpsServer[]>("vps", []).find((s) => s.id === id);
  if (!server) throw new Error("Server tidak ditemukan.");
  const { purchase } = await import("@/lib/wallet-service");
  const { findPlan } = await import("@/lib/plans");
  await purchase(findPlan(server.plan).price, `Perpanjangan VPS ${server.plan} — ${server.name}`);

  const base = getNextDueAt(server);
  const now = new Date();
  const nextDue = addDays(base > now ? base : now, 30);
  const next = lsGet<VpsServer[]>("vps", []).map((s) =>
    s.id === id
      ? { ...s, next_due_at: nextDue.toISOString(), due_day: nextDue.getDate(), status: "running" as VpsStatus }
      : s,
  );
  lsSet("vps", next);
  return next.find((s) => s.id === id)!;
}
