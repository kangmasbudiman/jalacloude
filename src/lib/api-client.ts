import { supabase } from "@/lib/supabase";
import { isDemoMode } from "@/lib/common";

/**
 * Panggil API server (route handler) dengan token login Supabase.
 * Melempar Error berisi pesan dari server bila respons tidak OK.
 */
export async function apiFetch<T>(path: string, body?: unknown): Promise<T> {
  if (isDemoMode || !supabase) {
    throw new Error("Fitur ini hanya aktif di produksi (butuh Supabase).");
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sesi login tidak ditemukan. Silakan masuk lagi.");
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? `Permintaan gagal (HTTP ${res.status})`);
  return json;
}
