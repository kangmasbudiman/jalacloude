import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { settleTopup } from "@/lib/server/wallet-admin";

export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return NextResponse.json({ error: "Konfigurasi Supabase server belum lengkap." }, { status: 500 });
  }

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await caller.auth.getUser();
  if (userErr || !userData.user) {
    return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
  }

  // Cek role admin
  const { data: profile } = await caller
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .single();
  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as { id?: string; status?: string };
  const id = body.id;
  const status = body.status;
  if (!id || (status !== "success" && status !== "rejected")) {
    return NextResponse.json({ error: "Parameter tidak valid." }, { status: 400 });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Pastikan transaksi adalah topup pending
  const { data: tx, error: txErr } = await admin
    .from("wallet_transactions")
    .select("id, kind, status")
    .eq("id", id)
    .single();
  if (txErr || !tx) {
    return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
  }
  if (tx.kind !== "topup") {
    return NextResponse.json({ error: "Hanya top-up yang bisa dikonfirmasi." }, { status: 400 });
  }

  if (status === "success") {
    // Lunaskan lewat helper yang sama dengan webhook Zeny (sekalian catat
    // pembelian untuk alur "Top-up & Bayar VPS").
    try {
      await settleTopup(admin, id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal memperbarui.";
      return NextResponse.json({ error: msg }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (tx.status === "success") {
    return NextResponse.json(
      { error: "Top-up yang sudah lunas tidak bisa ditolak." },
      { status: 409 },
    );
  }
  const { error: upErr } = await admin
    .from("wallet_transactions")
    .update({ status })
    .eq("id", id);
  if (upErr) {
    return NextResponse.json({ error: `Gagal memperbarui: ${upErr.message}` }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
