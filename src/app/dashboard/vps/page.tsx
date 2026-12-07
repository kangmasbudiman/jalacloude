"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  MoreHorizontal,
  MapPin,
  Cpu,
  MemoryStick,
  HardDrive,
  Play,
  Square,
  Trash2,
  Loader2,
  TriangleAlert,
  RefreshCw,
  BellRing,
} from "lucide-react";
import {
  listVps,
  createVps,
  setVpsStatus,
  deleteVps,
  renewVps,
  getNextDueAt,
  daysUntilDue,
  type VpsServer,
} from "@/lib/vps-service";
import { purchase, refundPurchase } from "@/lib/wallet-service";
import { rupiah, isDemoMode, formatTanggal } from "@/lib/common";
import { VPS_PLANS, REGIONS, OS_OPTIONS, findPlan } from "@/lib/plans";



export default function VpsPage() {
  const [servers, setServers] = useState<VpsServer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // wizard
  const [creating, setCreating] = useState(false);
  const [step, setStep] = useState(0);
  const [plan, setPlan] = useState(1);
  const [region, setRegion] = useState(0);
  const [osIndex, setOsIndex] = useState(0);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      setServers(await listVps());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!openMenu) return;
    const close = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target)) return;
      setOpenMenu(null);
    };
    const closeOnScroll = () => setOpenMenu(null);
    window.addEventListener("mousedown", close);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnScroll);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnScroll);
    };
  }, [openMenu]);

  const toggleMenu = (id: string, button: HTMLButtonElement) => {
    if (openMenu?.id === id) {
      setOpenMenu(null);
      return;
    }
    const rect = button.getBoundingClientRect();
    const menuHeight = 160;
    const menuWidth = 208;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < menuHeight + 8 ? rect.top - menuHeight - 4 : rect.bottom + 4;
    setOpenMenu({ id, top, left: rect.right - menuWidth });
  };

  const createServer = async () => {
    setError(null);
    const chosen = VPS_PLANS[plan];
    const serverName = name.trim() || `jala-${Math.random().toString(36).slice(2, 6)}`;
    const description = `Pembelian VPS ${chosen.name} — ${serverName}`;

    try {
      // cek & kurangi saldo dulu
      await purchase(chosen.price, description);
      try {
        const server = await createVps({
          name: serverName,
          plan: chosen.name,
          os: OS_OPTIONS[osIndex],
          region: REGIONS[region],
          ip: "",
          status: "running",
        });
        setServers((prev) => [server, ...prev]);
      } catch (dbError) {
        // gagal simpan → kembalikan saldo
        await refundPurchase(description).catch(() => {});
        throw dbError;
      }
      setCreating(false);
      setStep(0);
      setName("");
      setPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  };

  const toggleStatus = async (s: VpsServer) => {
    setActionBusy(s.id);
    try {
      const next = s.status === "running" ? "stopped" : "running";
      await setVpsStatus(s.id, next);
      setServers((prev) =>
        prev.map((p) => (p.id === s.id ? { ...p, status: next } : p)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah status");
    } finally {
      setActionBusy(null);
    }
  };

  const removeServer = async (s: VpsServer) => {
    if (!confirm(`Hapus server "${s.name}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    setActionBusy(s.id);
    try {
      await deleteVps(s.id);
      // saldo tidak otomatis balik; catat mengurangi kembali sebagai top-up prorata sederhana
      setServers((prev) => prev.filter((p) => p.id !== s.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus");
    } finally {
      setActionBusy(null);
    }
  };

  const renewServer = async (s: VpsServer) => {
    const plan = findPlan(s.plan);
    if (
      !confirm(
        `Perpanjang "${s.name}" (${s.plan}) 1 bulan seharga ${rupiah(plan.price)}? Saldo akan dipotong.`,
      )
    ) {
      return;
    }
    setError(null);
    setActionBusy(s.id);
    try {
      const description = `Perpanjangan VPS ${s.plan} — ${s.name}`;
      await purchase(plan.price, description);
      try {
        const updated = await renewVps(s.id);
        setServers((prev) => prev.map((p) => (p.id === s.id ? updated : p)));
      } catch (renewError) {
        await refundPurchase(description).catch(() => {});
        throw renewError;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperpanjang VPS");
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-ink">Cloud VPS</h1>
          <p className="mt-1 text-sm text-copy">
            Kelola semua server virtualmu di satu tempat.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/billing"
            className="hidden h-10 items-center rounded-full border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-surface sm:inline-flex"
          >
            Cek Saldo
          </Link>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
          >
            <Plus className="size-4" /> Buat VPS
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-red-500" />
          <p className="text-xs leading-5 text-red-700">{error}</p>
        </div>
      )}

      {!loading && (() => {
        const dueSoon = servers
          .map((s) => ({ s, days: daysUntilDue(s) }))
          .filter((x) => x.days <= 3)
          .sort((a, b) => a.days - b.days);
        if (dueSoon.length === 0) return null;
        return (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
            <BellRing className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div className="text-xs leading-5 text-amber-900">
              <p className="font-medium">Pengingat jatuh tempo</p>
              <p className="mt-0.5">
                {dueSoon
                  .slice(0, 3)
                  .map(({ s, days }) =>
                    `${s.name} (${days < 0 ? `lewat ${Math.abs(days)} hari` : days === 0 ? "hari ini" : `${days} hari lagi`})`,
                  )
                  .join(", ")}
                {dueSoon.length > 3 ? `, dan ${dueSoon.length - 3} lainnya.` : "."}
                {" "}Perpanjang dari menu aksi agar layanan tetap aktif.
              </p>
            </div>
          </div>
        );
      })()}

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-line bg-white py-20">
          <Loader2 className="size-6 animate-spin text-brand" />
        </div>
      ) : servers.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-line bg-white px-6 py-20 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-brand-pale text-brand">
            <Plus className="size-6" />
          </div>
          <p className="mt-4 font-medium text-ink">Belum ada server</p>
          <p className="mt-1 max-w-xs text-sm text-copy">
            Buat dan kelola VPS kamu dari satu dashboard.
          </p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
          >
            <Plus className="size-4" /> Buat VPS
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-surface text-xs uppercase tracking-wide text-copy">
              <tr>
                <th className="px-5 py-3 font-medium">Nama</th>
                <th className="hidden px-5 py-3 font-medium sm:table-cell">Paket</th>
                <th className="hidden px-5 py-3 font-medium md:table-cell">Wilayah</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="hidden px-5 py-3 font-medium lg:table-cell">Jatuh Tempo</th>
                <th className="px-5 py-3 font-medium">Perpanjang</th>
                <th className="w-10 px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {servers.map((s) => (
                <tr key={s.id} className="border-b border-line last:border-0">
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/dashboard/vps/${s.id}`}
                      className="font-medium text-ink hover:text-brand"
                    >
                      {s.name}
                    </Link>
                    <p className="text-xs text-copy">
                      {s.os} ·{" "}
                      <span className="font-mono">
                        {s.ip}
                        {s.port ? `:${s.port}` : ""}
                      </span>
                      {s.port && (
                        <span
                          className="ml-1.5 inline-flex items-center rounded bg-brand-pale px-1 py-px text-[10px] font-medium text-brand"
                          title="VPS NAT — berbagi IP publik dengan port berbeda"
                        >
                          NAT
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-[11px] text-copy lg:hidden">
                      Jatuh tempo: {getNextDueAt(s).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                      {" · "}
                      <span className={daysUntilDue(s) < 0 ? "font-medium text-red-600" : daysUntilDue(s) <= 3 ? "font-medium text-amber-700" : ""}>
                        {(() => { const d = daysUntilDue(s); return d < 0 ? `lewat ${Math.abs(d)} hari` : d === 0 ? "hari ini" : `${d} hari lagi`; })()}
                      </span>
                    </p>
                  </td>
                  <td className="hidden px-5 py-3.5 text-copy sm:table-cell">{s.plan}</td>
                  <td className="hidden px-5 py-3.5 text-copy md:table-cell">{s.region}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        s.status === "running"
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-gray-100 text-copy"
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          s.status === "running" ? "bg-emerald-500" : "bg-gray-400"
                        }`}
                      />
                      {s.status === "running" ? "Berjalan" : "Berhenti"}
                    </span>
                  </td>
                  <td className="hidden px-5 py-3.5 lg:table-cell">
                    {(() => {
                      const days = daysUntilDue(s);
                      const due = getNextDueAt(s);
                      const tone =
                        days < 0
                          ? "text-red-600 bg-red-50"
                          : days <= 3
                            ? "text-amber-700 bg-amber-50"
                            : "text-copy bg-surface";
                      const label =
                        days < 0
                          ? `Lewat ${Math.abs(days)} hari`
                          : days === 0
                            ? "Hari ini"
                            : `${days} hari lagi`;
                      return (
                        <div>
                          <p className="text-sm text-ink">
                            {due.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                          </p>
                          <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${tone}`}>
                            {label}
                          </span>
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => renewServer(s)}
                      disabled={actionBusy === s.id}
                      className="inline-flex flex-col items-start gap-0.5 rounded-full border border-brand/30 bg-brand-pale px-3 py-1.5 text-left transition-colors hover:bg-brand hover:text-white disabled:opacity-50 group/renew"
                      title={`Perpanjang ${s.plan} 1 bulan — saldo akan dipotong`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand group-hover/renew:text-white">
                        <RefreshCw className="size-3.5" /> Perpanjang
                      </span>
                      <span className="text-[11px] text-copy group-hover/renew:text-white/80">
                        {rupiah(findPlan(s.plan).price)} / bln
                      </span>
                    </button>
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={(e) => toggleMenu(s.id, e.currentTarget)}
                      className="rounded-lg p-1.5 text-copy hover:bg-surface"
                      aria-label="Menu aksi"
                      aria-haspopup="menu"
                      aria-expanded={openMenu?.id === s.id}
                    >
                      {actionBusy === s.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <MoreHorizontal className="size-4" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {openMenu && (() => {
        const s = servers.find((x) => x.id === openMenu.id);
        if (!s) return null;
        return (
          <div
            ref={menuRef}
            role="menu"
            className="fixed z-50 w-52 overflow-hidden rounded-xl border border-line bg-white shadow-lg"
            style={{ top: openMenu.top, left: Math.max(8, openMenu.left - 32) }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                void renewServer(s);
              }}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-ink hover:bg-surface"
            >
              <RefreshCw className="size-4 text-brand" />
              <span>
                Perpanjang 1 bulan
                <span className="block text-[11px] text-copy">{rupiah(findPlan(s.plan).price)}</span>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                void toggleStatus(s);
              }}
              className="flex w-full items-center gap-2 border-t border-line px-3 py-2.5 text-left text-sm text-ink hover:bg-surface"
            >
              {s.status === "running" ? (
                <>
                  <Square className="size-4 text-amber-500" /> Hentikan
                </>
              ) : (
                <>
                  <Play className="size-4 text-emerald-500" /> Nyalakan
                </>
              )}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                void removeServer(s);
              }}
              className="flex w-full items-center gap-2 border-t border-line px-3 py-2.5 text-left text-sm text-red-600 hover:bg-red-50"
            >
              <Trash2 className="size-4" /> Hapus
            </button>
          </div>
        );
      })()}

      {/* Dialog Buat VPS */}
      {creating && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setCreating(false)}
          />
          <div className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-white p-6 shadow-xl">
            <h2 className="text-xl font-medium text-ink">Buat VPS Baru</h2>

            {step === 0 && (
              <div className="mt-5 space-y-5">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">Nama Server</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="mis. jala-web-01"
                    className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-ink">Pilih Paket</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {VPS_PLANS.map((p, i) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setPlan(i)}
                        className={`relative rounded-xl border p-4 text-left transition-colors ${
                          plan === i
                            ? "border-brand bg-brand-pale"
                            : "border-line bg-white hover:border-brand/40"
                        }`}
                      >
                        {p.popular && (
                          <span className="absolute -top-2.5 left-3 rounded-full bg-brand px-2 py-0.5 text-[10px] font-medium text-white">
                            Terpopuler
                          </span>
                        )}
                        <p className="font-medium text-ink">{p.name}</p>
                        <div className="mt-2 space-y-1 text-xs text-copy">
                          <p className="flex items-center gap-1.5">
                            <Cpu className="size-3.5" /> {p.cpu}
                          </p>
                          <p className="flex items-center gap-1.5">
                            <MemoryStick className="size-3.5" /> {p.ram} RAM
                          </p>
                          <p className="flex items-center gap-1.5">
                            <HardDrive className="size-3.5" /> {p.disk}
                          </p>
                        </div>
                        <p className="mt-3 text-sm font-semibold text-brand">
                          {rupiah(p.price)}
                          <span className="text-xs font-normal text-copy">/bln</span>
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-ink">Wilayah</p>
                  <div className="flex flex-wrap gap-2">
                    {REGIONS.map((r, i) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRegion(i)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm ${
                          region === i
                            ? "border-brand bg-brand-pale text-brand"
                            : "border-line text-copy hover:text-ink"
                        }`}
                      >
                        <MapPin className="size-3.5" /> {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-ink">Sistem Operasi</p>
                  <div className="flex flex-wrap gap-2">
                    {OS_OPTIONS.map((o, i) => (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setOsIndex(i)}
                        className={`rounded-full border px-3.5 py-2 text-sm ${
                          osIndex === i
                            ? "border-brand bg-brand-pale text-brand"
                            : "border-line text-copy hover:text-ink"
                        }`}
                      >
                        {o}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-line pt-4">
                  <button
                    type="button"
                    onClick={() => setCreating(false)}
                    className="rounded-full border border-line px-4 py-2 text-sm text-ink hover:bg-surface"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-full bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand-dark"
                  >
                    Lanjut
                  </button>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="mt-5 space-y-5">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">Password Root</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Pilih password kuat (min. 8 karakter)"
                    className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none placeholder:text-gray-400 focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>

                <div className="rounded-xl bg-surface px-4 py-3 text-sm">
                  <p className="mb-1 font-medium text-ink">Ringkasan &amp; Pembayaran</p>
                  <ul className="list-inside space-y-0.5 text-xs text-copy">
                    <li>Nama: {name.trim() || "otomatis (jala-xxxx)"}</li>
                    <li>
                      Paket: {VPS_PLANS[plan].name} ({VPS_PLANS[plan].cpu},{" "}
                      {VPS_PLANS[plan].ram} RAM, {VPS_PLANS[plan].disk})
                    </li>
                    <li>
                      Wilayah: {REGIONS[region]} · OS: {OS_OPTIONS[osIndex]}
                    </li>
                    <li className="font-semibold text-ink">
                      Dibayar sekarang: {rupiah(VPS_PLANS[plan].price)}
                    </li>
                  </ul>
                </div>

                {!isDemoMode && (
                  <p className="rounded-xl bg-brand-pale px-3.5 py-2.5 text-xs text-brand">
                    Harga akan dipotong dari saldo dompetmu. Butuh saldo? buka menu{" "}
                    <strong>Dompet &amp; Tagihan</strong> untuk top-up.
                  </p>
                )}
                {isDemoMode && (
                  <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                    Mode demo: saldo awal Rp 0 — isi dulu di menu{" "}
                    <strong>Dompet &amp; Tagihan</strong> sebelum men-deploy server.
                  </p>
                )}

                <div className="flex justify-end gap-3 border-t border-line pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(0)}
                    className="rounded-full border border-line px-4 py-2 text-sm text-ink hover:bg-surface"
                  >
                    Kembali
                  </button>
                  <button
                    type="button"
                    onClick={createServer}
                    className="rounded-full bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand-dark"
                  >
                    Deploy Sekarang
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
