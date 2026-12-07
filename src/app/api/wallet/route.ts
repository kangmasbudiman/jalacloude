import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/** Catat transaksi dompet lewat server (service role) agar tidak bergantung RLS insert client. */
export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return NextResponse.json({ error: "Konfigurasi Supabase server belum lengkap." }, { status: 500 });
  }

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  // Verifikasi sesi user dari JWT
  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await caller.auth.getUser();
  if (userErr || !userData.user) {
    return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    kind?: string;
    amount?: number;
    description?: string;
    status?: string;
  };
  if (
    (body.kind !== "topup" && body.kind !== "purchase") ||
    !(Number(body.amount) > 0) ||
    !body.description
  ) {
    return NextResponse.json({ error: "Data transaksi tidak valid." }, { status: 400 });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin
    .from("wallet_transactions")
    .insert({
      user_id: userData.user.id,
      kind: body.kind,
      amount: Math.round(Number(body.amount)),
      description: body.description,
      status: body.status === "pending" ? "pending" : "success",
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: `Gagal menyimpan transaksi: ${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ id: (data as { id: string }).id });
}
