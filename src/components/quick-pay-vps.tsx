"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, TriangleAlert } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { payOnline, topUpAndPayVps } from "@/lib/wallet-service";
import { VPS_PLANS } from "@/lib/plans";
import { rupiah } from "@/lib/common";

/**
 * Top-up & Bayar VPS: buat tagihan top-up sesuai paket, lalu arahkan ke
 * halaman invoice untuk dibayar lewat Zeny. Setelah lunas, server otomatis
 * mencatat pembayaran VPS dan menandai invoice yang cocok sebagai lunas.
 */
export function QuickPayVps({
  onPaid,
}: {
  onPaid?: () => void | Promise<void>;
}) {
  const router = useRouter();
  const { session, loading, unconfigured, isAdmin } = useAuth();
  const [planName, setPlanName] = useState<string>(VPS_PLANS[1]?.name ?? VPS_PLANS[0].name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (isAdmin) return null;

  const plan = VPS_PLANS.find((p) => p.name === planName) ?? VPS_PLANS[0];
  const belumLogin = !unconfigured && !loading && !session?.user;

  const bayar = async () => {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const { topupId } = await topUpAndPayVps(
        plan.price,
        `Pembayaran VPS ${plan.name} — langganan bulanan`,
      );
      setSuccess(`Tagihan ${rupiah(plan.price)} untuk VPS ${plan.name} dibuat — membuka halaman bayar Zeny…`);
      try {
        // Langsung ke checkout Zeny; setelah lunas, webhook mencatat pembayaran VPS
        window.location.assign(await payOnline(topupId));
      } catch {
        // Link gagal dibuat → buka invoice (ada tombol Bayar Online untuk mencoba lagi)
        await onPaid?.();
        router.push(`/invoice/${topupId}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memproses pembayaran.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-brand/30 bg-brand-pale p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white">
            <CreditCard className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-medium text-ink">Top-up &amp; Bayar VPS</h2>
            <p className="mt-1 max-w-lg text-sm text-copy">
              Pilih paket, bayar online lewat Zeny (QRIS, VA, e-wallet) — setelah lunas, saldo masuk dan pembayaran VPS tercatat otomatis.
            </p>
          </div>
        </div>
        <p className="text-2xl font-semibold tracking-tight text-brand">
          {rupiah(plan.price)}
          <span className="text-sm font-normal text-copy">/bln</span>
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {VPS_PLANS.map((p) => (
          <button
            key={p.name}
            type="button"
            onClick={() => setPlanName(p.name)}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              planName === p.name
                ? "border-brand bg-brand text-white"
                : "border-line bg-white text-copy hover:text-ink"
            }`}
          >
            {p.name} · {rupiah(p.price)}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={bayar}
          disabled={busy || unconfigured || loading || belumLogin}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
          {busy ? "Memproses…" : `Top-up & Bayar ${rupiah(plan.price)}`}
        </button>
        {loading && <span className="text-xs text-copy">Memeriksa sesi…</span>}
        {unconfigured && (
          <span className="text-xs text-amber-800">
            Supabase belum dikonfigurasi di <code className="font-mono">.env.local</code>.
          </span>
        )}
        {belumLogin && <span className="text-xs text-amber-800">Login dengan Google dulu untuk membayar.</span>}
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-red-500" />
          <p className="text-xs leading-5 text-red-700">{error}</p>
        </div>
      )}
      {success && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          <p className="text-xs leading-5 text-emerald-700">{success}</p>
        </div>
      )}
    </div>
  );
}
