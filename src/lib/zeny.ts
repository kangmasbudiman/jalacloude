/**
 * Klien API Zeny (payment gateway) — HANYA dipakai di server (route handlers).
 * Jangan impor file ini dari komponen client: ZENY_SECRET_KEY bersifat rahasia.
 *
 * Dokumentasi: https://docs.usezeny.com/developers/
 *
 * Env yang dibutuhkan:
 *   ZENY_SECRET_KEY      — secret key dari Dashboard Zeny → Developers
 *                          (sk_test_… untuk Sandbox, sk_live_… untuk Production)
 *   ZENY_API_URL         — base URL API, salin dari halaman Developers di dashboard
 *                          (Sandbox dan Production punya base URL berbeda)
 *   ZENY_WEBHOOK_SECRET  — secret endpoint webhook (whsec_…), per environment
 */

import { createHmac, timingSafeEqual } from "node:crypto";

function baseUrl(): string | null {
  const url = process.env.ZENY_API_URL?.trim();
  return url ? url.replace(/\/+$/, "") : null;
}

function secretKey(): string | null {
  const key = process.env.ZENY_SECRET_KEY?.trim();
  return key ? key : null;
}

export function zenyConfigured(): boolean {
  return secretKey() !== null && baseUrl() !== null;
}

export class ZenyError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ZenyError";
  }
}

export type ZenyMoney = { value: string; currency: string };

async function zenyPost<T>(path: string, body: unknown, idempotencyKey: string): Promise<T> {
  const key = secretKey();
  const base = baseUrl();
  if (!key || !base) {
    throw new ZenyError(
      "Zeny belum dikonfigurasi. Isi ZENY_SECRET_KEY dan ZENY_API_URL di Environment Variables (Vercel/lokal).",
      503,
    );
  }
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch (e) {
    throw new ZenyError(
      `Gagal menghubungi Zeny: ${e instanceof Error ? e.message : "jaringan"}`,
      502,
    );
  }
  const json = (await res.json().catch(() => null)) as
    | (T & { error?: { code?: string; message?: string } | string; code?: string; message?: string })
    | null;
  if (!res.ok || !json) {
    const err = json?.error;
    const code = typeof err === "object" ? err?.code : (json?.code ?? (typeof err === "string" ? err : undefined));
    const msg = typeof err === "object" ? err?.message : json?.message;
    throw new ZenyError(
      msg ?? (code ? `Zeny menolak permintaan (${code})` : `Zeny menolak permintaan (HTTP ${res.status})`),
      res.status >= 400 && res.status < 600 ? res.status : 502,
      code,
    );
  }
  return json;
}

export type ZenyPaymentLinkInput = {
  /** Nama tagihan yang tampil di halaman checkout (1–120 karakter) */
  name: string;
  /** Nominal rupiah (bulat) */
  amount: number;
  /** ID pesanan kita — unik per project, dikembalikan sebagai paymentLinkReference */
  reference: string;
  description?: string;
  /** RFC 3339 */
  expiresAt?: string;
  /** URL https tujuan setelah bayar */
  successRedirectUrl?: string;
};

export type ZenyPaymentLink = {
  id: string;
  url: string;
  status: string;
};

/** Buat Payment Link (halaman checkout Zeny: QRIS, Virtual Account, E-Wallet) */
export async function createPaymentLink(input: ZenyPaymentLinkInput): Promise<ZenyPaymentLink> {
  const body: Record<string, unknown> = {
    name: input.name.trim().slice(0, 120),
    amount: { value: String(Math.round(input.amount)), currency: "IDR" },
    instruments: [],
    reference: input.reference,
    maxPayments: 1,
    // Nama/email/WhatsApp tidak wajib: transaksi sudah terikat ke akun lewat
    // `reference`, jadi pelanggan cukup pilih metode lalu bayar.
    requiredPayerFields: [],
  };
  if (input.description) body.description = input.description.replace(/\s+/g, " ").trim().slice(0, 500);
  if (input.expiresAt) body.expiresAt = input.expiresAt;
  if (input.successRedirectUrl?.startsWith("https://")) {
    body.successRedirectUrl = input.successRedirectUrl;
  }
  // Idempotency-Key dari ID transaksi → retry selalu mengembalikan link yang sama
  const data = await zenyPost<Partial<ZenyPaymentLink>>(
    "/api/merchant/v1/payment-links",
    body,
    `jala-link-${input.reference}`,
  );
  if (!data.url || !data.id) {
    throw new ZenyError("Zeny tidak mengembalikan link pembayaran.", 502);
  }
  return { id: data.id, url: data.url, status: data.status ?? "active" };
}

// ─── Webhook ────────────────────────────────────────────────────────────────

export type ZenyEvent = {
  id: string;
  type: string;
  mode?: "live" | "test";
  resourceVersion?: number;
  data: {
    object: {
      id?: string;
      object?: string;
      status?: string;
      reference?: string;
      paymentLink?: string;
      paymentLinkReference?: string;
      amount?: ZenyMoney;
      amountReceived?: ZenyMoney;
    };
  };
};

export class ZenySignatureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ZenySignatureError";
  }
}

/** Toleransi selisih waktu tanda tangan (detik) sesuai dokumentasi Zeny */
const TOLERANSI_DETIK = 300;

/**
 * Verifikasi tanda tangan webhook Zeny lalu parse event-nya.
 * Signature = "sha256=" + hex(HMAC_SHA256(secret, timestamp + "." + rawBody)).
 * `rawBody` HARUS body mentah (request.text()), bukan hasil JSON.parse.
 */
export function verifyWebhook(rawBody: string, headers: Headers): ZenyEvent {
  const secret = process.env.ZENY_WEBHOOK_SECRET?.trim();
  if (!secret) throw new ZenySignatureError("ZENY_WEBHOOK_SECRET belum diisi.");

  const signature = headers.get("webhook-signature")?.trim() ?? "";
  const timestamp = headers.get("webhook-timestamp")?.trim() ?? "";
  if (!signature || !/^\d+$/.test(timestamp)) {
    throw new ZenySignatureError("Header Webhook-Signature / Webhook-Timestamp tidak ada.");
  }
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > TOLERANSI_DETIK) {
    throw new ZenySignatureError("Timestamp webhook kedaluwarsa.");
  }

  const expected =
    "sha256=" + createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new ZenySignatureError("Tanda tangan webhook tidak cocok.");
  }

  const event = JSON.parse(rawBody) as ZenyEvent;
  if (!event?.id || !event?.type || !event?.data?.object) {
    throw new ZenySignatureError("Payload webhook tidak valid.");
  }
  return event;
}
