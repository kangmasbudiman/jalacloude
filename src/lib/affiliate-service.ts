import { apiFetch } from "@/lib/api-client";

export type AffiliateInfo = {
  code: string;
  percent: number;
  max: number;
  total: number;
  referrals: { name: string; joined_at: string | null; commission: number | null }[];
};

const REF_KEY = "jala-ref";

export async function getAffiliate(): Promise<AffiliateInfo> {
  return apiFetch<AffiliateInfo>("/api/affiliate");
}

/** Simpan ?ref=KODE dari URL kunjungan pertama (dipakai setelah login) */
export function captureRefFromUrl(): void {
  try {
    const code = new URL(window.location.href).searchParams.get("ref");
    if (code && /^[A-Za-z0-9]{4,16}$/.test(code)) {
      localStorage.setItem(REF_KEY, code.toUpperCase());
    }
  } catch {
    /* abaikan */
  }
}

/** Klaim kode referral yang tersimpan (sekali), lalu hapus dari storage */
export async function claimStoredRef(): Promise<void> {
  let code: string | null = null;
  try {
    code = localStorage.getItem(REF_KEY);
  } catch {
    return;
  }
  if (!code) return;
  try {
    await apiFetch("/api/affiliate", { action: "claim", code });
  } catch {
    /* kode tidak valid / sudah diklaim / akun lama — tidak perlu diulang */
  }
  localStorage.removeItem(REF_KEY);
}
