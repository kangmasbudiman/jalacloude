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

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  // handle month overflow (e.g. Jan 31 + 1 month)
  if (d.getDate() < day) d.setDate(0);
  return d;
}

/** Hitung jatuh tempo berikutnya dari server (fallback jika next_due_at belum ada). */
export function getNextDueAt(server: VpsServer): Date {
  if (server.next_due_at) return new Date(server.next_due_at);
  const base = new Date(server.created_at);
  // fallback: 1 bulan dari dibuat, selaraskan ke due_day bila ada
  const next = addMonths(base, 1);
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

/** Buat server baru (ip & status diisi otomatis bila kosong) */
export async function createVps(input: CreateVpsInput): Promise<VpsServer> {
  const now = new Date();
  const nextDue = addMonths(now, 1);
  const payload = {
    ...input,
    ip: input.ip || randomIp(),
    status: input.status ?? ("running" as VpsStatus),
    due_day: nextDue.getDate(),
    next_due_at: nextDue.toISOString(),
  };

  if (isDemoMode || !supabase) {
    const userId = await currentUserId();
    const server: VpsServer = {
      id: uid(),
      user_id: userId,
      created_at: now.toISOString(),
      port: null,
      ...payload,
    };
    lsSet("vps", [server, ...lsGet<VpsServer[]>("vps", [])]);
    return server;
  }

  // Coba dengan next_due_at; fallback jika kolom belum ada di DB.
  let { data, error } = await supabase
    .from("vps_servers")
    .insert(payload)
    .select()
    .single();

  if (error && /next_due_at|column/i.test(error.message)) {
    const { next_due_at: _drop, ...legacy } = payload;
    const retry = await supabase.from("vps_servers").insert(legacy).select().single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    console.error("createVps:", error.message);
    throw new Error(`Gagal membuat server: ${error.message}`);
  }
  return data as VpsServer;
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

/** Perpanjang VPS 1 bulan dari jatuh tempo berikutnya (atau dari sekarang jika sudah lewat). */
export async function renewVps(id: string): Promise<VpsServer> {
  const all = await listVps();
  const server = all.find((s) => s.id === id);
  if (!server) throw new Error("Server tidak ditemukan.");

  const base = getNextDueAt(server);
  const now = new Date();
  const from = base > now ? base : now;
  const nextDue = addMonths(from, 1);
  const patch = {
    next_due_at: nextDue.toISOString(),
    due_day: nextDue.getDate(),
    status: "running" as VpsStatus,
  };

  if (isDemoMode || !supabase) {
    const next = lsGet<VpsServer[]>("vps", []).map((s) =>
      s.id === id ? { ...s, ...patch } : s,
    );
    lsSet("vps", next);
    const updated = next.find((s) => s.id === id);
    if (!updated) throw new Error("Server tidak ditemukan.");
    return updated;
  }

  let { data, error } = await supabase
    .from("vps_servers")
    .update(patch)
    .eq("id", id)
    .select()
    .single();

  if (error && /next_due_at|column/i.test(error.message)) {
    const { next_due_at: _drop, ...legacy } = patch;
    const retry = await supabase.from("vps_servers").update(legacy).eq("id", id).select().single();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw new Error(`Gagal memperpanjang server: ${error.message}`);
  return data as VpsServer;
}
