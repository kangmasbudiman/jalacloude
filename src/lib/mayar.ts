/**
 * Klien API Mayar (payment gateway) — HANYA dipakai di server (route handlers).
 * Jangan impor file ini dari komponen client: MAYAR_API_KEY bersifat rahasia.
 *
 * Env yang dibutuhkan:
 *   MAYAR_API_KEY   — Bearer token dari dashboard Mayar (Setelan → API)
 *   MAYAR_API_URL   — opsional. Default produksi: https://api.mayar.id/hl/v2
 *                     Sandbox/testing:       https://api.mayar.io/hl/v2
 */

const DEFAULT_BASE = "https://api.mayar.id/hl/v2";

function baseUrl(): string {
  return (process.env.MAYAR_API_URL ?? DEFAULT_BASE).replace(/\/+$/, "");
}

function apiKey(): string | null {
  const key = process.env.MAYAR_API_KEY?.trim();
  return key ? key : null;
}

export function mayarConfigured(): boolean {
  return apiKey() !== null;
}

export class MayarError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "MayarError";
  }
}

export type MayarInvoiceItem = {
  quantity: number;
  rate: number;
  description: string;
};

export type MayarInvoiceInput = {
  name: string;
  email: string;
  /** Wajib oleh Mayar — format 08xx / +628xx */
  mobile: string;
  description?: string;
  items: MayarInvoiceItem[];
  /** ISO 8601, mis. 3 hari dari sekarang */
  expiredAt?: string;
  /** Data kustom yang dikembalikan Mayar lewat webhook/detail */
  extraData?: Record<string, string>;
};

export type MayarInvoiceResult = {
  id: string;
  link: string;
  transactionId?: string;
  expiredAt?: number;
};

async function mayarPost<T>(path: string, body: unknown): Promise<T> {
  const key = apiKey();
  if (!key) {
    throw new MayarError(
      "Mayar belum dikonfigurasi. Isi MAYAR_API_KEY di Environment Variables (Vercel/lokal).",
      503,
    );
  }
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch (e) {
    throw new MayarError(
      `Gagal menghubungi Mayar: ${e instanceof Error ? e.message : "jaringan"}`,
      502,
    );
  }
  const json = (await res.json().catch(() => null)) as
    | { statusCode?: number; messages?: string; data?: T }
    | null;
  if (!res.ok || !json || (json.statusCode !== undefined && json.statusCode >= 400)) {
    throw new MayarError(
      json?.messages ?? `Mayar menolak permintaan (HTTP ${res.status})`,
      res.status >= 400 && res.status < 600 ? res.status : 502,
    );
  }
  if (!json.data) {
    throw new MayarError("Respons Mayar tidak berisi data.", 502);
  }
  return json.data;
}

/** Buat invoice Mayar (halaman checkout: QRIS, VA, e-wallet, outlet) */
export async function createMayarInvoice(
  input: MayarInvoiceInput,
): Promise<MayarInvoiceResult> {
  type Data = {
    id?: string;
    link?: string;
    transactionId?: string;
    expiredAt?: number;
  };
  const data = await mayarPost<Data>("/invoices/create", {
    name: input.name,
    email: input.email,
    mobile: input.mobile,
    description: input.description,
    expiredAt: input.expiredAt,
    items: input.items,
    extraData: input.extraData,
  });
  if (!data.link) {
    throw new MayarError("Mayar tidak mengembalikan link pembayaran.", 502);
  }
  return {
    id: data.id ?? "",
    link: data.link,
    transactionId: data.transactionId,
    expiredAt: data.expiredAt,
  };
}

export type MayarQrResult = {
  /** URL gambar QRIS dinamis (PNG) */
  url: string;
  /** Payload QRIS mentah — bisa dirender ulang jadi QR */
  qrString?: string;
  amount: number;
};

/** Buat QRIS dinamis untuk nominal tertentu (siap scan, nominal pas) */
export async function createDynamicQris(amount: number): Promise<MayarQrResult> {
  type Data = { url?: string; qrString?: string; amount?: number };
  const data = await mayarPost<Data>("/qr-codes/create", {
    amount: Math.round(amount),
  });
  if (!data.url) {
    throw new MayarError("Mayar tidak mengembalikan gambar QRIS.", 502);
  }
  return { url: data.url, qrString: data.qrString, amount: data.amount ?? amount };
}
