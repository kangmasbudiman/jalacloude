import {
  KOMISI_MAKS,
  KOMISI_PERSEN,
  maskEmail,
  serviceClient,
  userFromRequest,
} from "@/lib/server/wallet-admin";

/**
 * Affiliate / referral. Header: Authorization: Bearer <access_token Supabase>
 *
 *   GET  /api/affiliate                   → kode referral, daftar ajakan, total komisi
 *   POST { action: "claim", code }        → catat bahwa akun ini diajak pemilik `code`
 *
 * Klaim hanya diterima untuk akun baru (≤ 14 hari) yang belum pernah top-up,
 * bukan kode milik sendiri, dan hanya sekali. Komisinya diberikan otomatis
 * saat top-up pertama akun itu lunas (lihat creditReferral di wallet-admin).
 */

const MAKS_UMUR_AKUN_HARI = 14;

export async function GET(request: Request) {
  const admin = serviceClient();
  if (!admin) return Response.json({ error: "Konfigurasi Supabase server belum lengkap." }, { status: 500 });
  const user = await userFromRequest(request);
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const [{ data: me }, { data: invited }, { data: komisi }] = await Promise.all([
    admin.from("profiles").select("referral_code").eq("id", user.id).maybeSingle(),
    admin
      .from("profiles")
      .select("id, email, referred_at")
      .eq("referred_by", user.id)
      .order("referred_at", { ascending: false })
      .limit(500),
    admin
      .from("wallet_transactions")
      .select("amount, referral_from")
      .eq("user_id", user.id)
      .eq("status", "success")
      .not("referral_from", "is", null),
  ]);
  if (!me?.referral_code) {
    return Response.json(
      { error: "Kode referral belum tersedia. Jalankan migrasi supabase/features.sql." },
      { status: 503 },
    );
  }

  const komisiPer = new Map((komisi ?? []).map((k) => [k.referral_from as string, Number(k.amount)]));
  return Response.json({
    code: me.referral_code,
    percent: KOMISI_PERSEN,
    max: KOMISI_MAKS,
    total: [...komisiPer.values()].reduce((a, b) => a + b, 0),
    referrals: (invited ?? []).map((p) => ({
      name: maskEmail(String(p.email ?? "")),
      joined_at: p.referred_at,
      commission: komisiPer.get(p.id) ?? null,
    })),
  });
}

export async function POST(request: Request) {
  const admin = serviceClient();
  if (!admin) return Response.json({ error: "Konfigurasi Supabase server belum lengkap." }, { status: 500 });
  const user = await userFromRequest(request);
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { action?: string; code?: string };
  if (body.action !== "claim") return Response.json({ error: "Aksi tidak dikenal." }, { status: 400 });

  const code = String(body.code ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{4,16}$/.test(code)) {
    return Response.json({ error: "Kode referral tidak valid." }, { status: 400 });
  }

  const { data: referrer } = await admin
    .from("profiles")
    .select("id")
    .eq("referral_code", code)
    .maybeSingle();
  if (!referrer) return Response.json({ error: "Kode referral tidak ditemukan." }, { status: 404 });
  if (referrer.id === user.id) {
    return Response.json({ error: "Tidak bisa memakai kode sendiri." }, { status: 400 });
  }

  const umurHari = (Date.now() - new Date(user.created_at).getTime()) / 86_400_000;
  if (umurHari > MAKS_UMUR_AKUN_HARI) {
    return Response.json({ error: "Kode referral hanya untuk akun baru." }, { status: 409 });
  }
  const { count } = await admin
    .from("wallet_transactions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("kind", "topup")
    .eq("status", "success");
  if ((count ?? 0) > 0) {
    return Response.json({ error: "Kode referral hanya berlaku sebelum top-up pertama." }, { status: 409 });
  }

  // Bersyarat referred_by IS NULL → hanya klaim pertama yang tercatat
  const { data: updated, error } = await admin
    .from("profiles")
    .update({ referred_by: referrer.id, referred_at: new Date().toISOString() })
    .eq("id", user.id)
    .is("referred_by", null)
    .select("id");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!updated?.length) {
    return Response.json({ error: "Akun ini sudah tercatat memakai kode referral." }, { status: 409 });
  }
  return Response.json({ ok: true });
}
