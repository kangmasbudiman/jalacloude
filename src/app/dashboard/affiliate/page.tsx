"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Gift, Loader2, TriangleAlert, Users, Wallet } from "lucide-react";
import { getAffiliate, type AffiliateInfo } from "@/lib/affiliate-service";
import { formatTanggal, isDemoMode, rupiah } from "@/lib/common";

export default function AffiliatePage() {
  const [info, setInfo] = useState<AffiliateInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isDemoMode) return;
    getAffiliate()
      .then(setInfo)
      .catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat data affiliate"));
  }, []);

  // info hanya terisi di browser (setelah effect) → aman membaca window di sini
  const link = info ? `${window.location.origin}/?ref=${info.code}` : "";

  const salin = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard tidak tersedia */
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-medium tracking-tight text-ink">
          <Users className="size-6 text-brand" /> Affiliate
        </h1>
        <p className="mt-1 text-sm text-copy">
          Ajak teman memakai Jala Cloud. Komisi masuk ke saldo Anda secara otomatis.
        </p>
      </div>

      {isDemoMode && (
        <p className="rounded-2xl border border-line bg-white p-8 text-center text-sm text-copy">
          Affiliate hanya aktif di produksi (butuh Supabase).
        </p>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-red-500" />
          <p className="text-xs leading-5 text-red-700">{error}</p>
        </div>
      )}

      {!info && !error && !isDemoMode && (
        <div className="grid place-items-center rounded-2xl border border-line bg-white py-20">
          <Loader2 className="size-6 animate-spin text-brand" />
        </div>
      )}

      {info && (
        <>
          <div className="rounded-2xl border border-line bg-white p-5">
            <p className="text-xs font-medium text-copy">Link referral Anda</p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={link}
                className="flex-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-sm text-ink"
                onFocus={(e) => e.currentTarget.select()}
              />
              <button
                type="button"
                onClick={salin}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-medium text-white hover:bg-brand-dark"
              >
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? "Tersalin" : "Salin link"}
              </button>
            </div>
            <p className="mt-2 text-xs text-copy">
              Kode: <span className="font-mono font-medium text-ink">{info.code}</span>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: Users, label: "Teman yang bergabung", value: String(info.referrals.length) },
              {
                icon: Check,
                label: "Sudah top-up",
                value: String(info.referrals.filter((r) => r.commission !== null).length),
              },
              { icon: Wallet, label: "Total komisi", value: rupiah(info.total) },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-white p-5">
                <s.icon className="size-5 text-brand" />
                <p className="mt-3 text-xs text-copy">{s.label}</p>
                <p className="text-lg font-semibold text-ink">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-line bg-white p-5">
            <h2 className="flex items-center gap-2 font-medium text-ink">
              <Gift className="size-4 text-brand" /> Cara kerjanya
            </h2>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-copy">
              <li>Bagikan link di atas ke teman atau komunitas Anda.</li>
              <li>Teman membuka link itu, lalu mendaftar dengan Google.</li>
              <li>
                Saat top-up pertamanya lunas, Anda mendapat komisi {info.percent}% dari nominalnya
                (maksimal {rupiah(info.max)} per teman), langsung masuk ke saldo.
              </li>
            </ol>
            <p className="mt-3 text-xs text-copy">
              Link hanya berlaku untuk akun baru (maksimal 14 hari) yang belum pernah top-up, dan
              tidak bisa dipakai untuk akun sendiri.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line bg-white">
            <div className="border-b border-line bg-surface px-5 py-3.5">
              <h2 className="font-medium text-ink">Teman yang Anda ajak</h2>
            </div>
            {info.referrals.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-copy">Belum ada teman yang bergabung.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-copy">
                  <tr>
                    <th className="px-5 py-3 font-medium">Akun</th>
                    <th className="px-5 py-3 font-medium">Bergabung</th>
                    <th className="px-5 py-3 text-right font-medium">Komisi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {info.referrals.map((r, i) => (
                    <tr key={i}>
                      <td className="px-5 py-3 text-ink">{r.name}</td>
                      <td className="px-5 py-3 text-copy">
                        {r.joined_at ? formatTanggal(r.joined_at) : "-"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {r.commission !== null ? (
                          <span className="font-medium text-emerald-600">{rupiah(r.commission)}</span>
                        ) : (
                          <span className="text-xs text-copy">Belum top-up</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
