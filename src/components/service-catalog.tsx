"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  RefreshCw,
  ShoppingCart,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  findServiceCategory,
  type ServiceCategory,
  type ServiceProduct,
} from "@/lib/services";
import {
  STATUS_PESANAN,
  listServiceOrders,
  orderService,
  renewService,
  type ServiceOrder,
} from "@/lib/service-orders";
import { getBalance } from "@/lib/wallet-service";
import { formatTanggal, isDemoMode, rupiah } from "@/lib/common";

const inputCls =
  "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15";

export function ServiceCatalog({ slug }: { slug: string }) {
  const category = findServiceCategory(slug);
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(!isDemoMode);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [picked, setPicked] = useState<ServiceProduct | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, b] = await Promise.all([listServiceOrders(), getBalance()]);
      setOrders(o.filter((x) => x.category === slug));
      setBalance(b);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat pesanan");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (!isDemoMode) load();
  }, [load]);

  if (!category) return null;

  const perpanjang = async (o: ServiceOrder) => {
    if (!confirm(`Perpanjang "${o.label}" 30 hari seharga ${rupiah(o.price)} dari saldo?`)) return;
    setBusyId(o.id);
    setError(null);
    try {
      await renewService(o.id);
      setNotice(`"${o.label}" diperpanjang 30 hari.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperpanjang");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">{category.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-copy">{category.tagline}</p>
      </div>

      {isDemoMode && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          Mode demo: pemesanan hanya aktif di produksi (butuh Supabase).
        </p>
      )}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-red-500" />
          <p className="text-xs leading-5 text-red-700">
            {error}{" "}
            {/saldo tidak cukup/i.test(error) && (
              <Link href="/dashboard/billing" className="font-medium underline">
                Isi saldo
              </Link>
            )}
          </p>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          <p className="text-xs text-emerald-700">{notice}</p>
        </div>
      )}

      {/* Pesanan saya */}
      {!isDemoMode && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-medium text-ink">Layanan saya</h2>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                load();
              }}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-white px-3.5 text-sm text-ink hover:bg-surface"
            >
              <RefreshCw className="size-3.5" /> Muat Ulang
            </button>
          </div>
          {loading ? (
            <div className="grid place-items-center rounded-2xl border border-line bg-white py-12">
              <Loader2 className="size-5 animate-spin text-brand" />
            </div>
          ) : orders.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line bg-white px-5 py-8 text-center text-sm text-copy">
              Belum ada layanan {category.title}. Pilih paket di bawah untuk memesan.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {orders.map((o) => {
                const product = category.products.find((p) => p.id === o.product);
                const st = STATUS_PESANAN[o.status];
                return (
                  <div key={o.id} className="rounded-2xl border border-line bg-white p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{o.label}</p>
                        <p className="text-xs text-copy">
                          {product?.name ?? o.product} · {rupiah(o.price)}/bulan
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${st.className}`}>
                        {st.label}
                      </span>
                    </div>
                    {o.status === "pending" && (
                      <p className="mt-3 flex items-start gap-2 text-xs text-copy">
                        <Clock className="mt-0.5 size-3.5 shrink-0" />
                        Pembayaran diterima. Tim kami sedang menyiapkan layanan ini, biasanya kurang dari
                        1×24 jam. Info akses akan tampil di sini.
                      </p>
                    )}
                    {o.status === "active" && (
                      <>
                        {o.access_info && (
                          <div className="mt-3 rounded-xl bg-surface p-3">
                            <p className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-copy">
                              <KeyRound className="size-3.5" /> Info akses
                            </p>
                            <pre className="whitespace-pre-wrap break-all font-mono text-xs text-ink">
                              {o.access_info}
                            </pre>
                          </div>
                        )}
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <p className="text-xs text-copy">
                            {o.next_due_at ? `Aktif s.d. ${formatTanggal(o.next_due_at)}` : ""}
                          </p>
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => perpanjang(o)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-medium text-ink hover:bg-surface disabled:opacity-60"
                          >
                            {busyId === o.id && <Loader2 className="size-3.5 animate-spin" />}
                            Perpanjang 30 hari
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Katalog */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-medium text-ink">Pilih paket</h2>
          {balance !== null && (
            <p className="text-xs text-copy">
              Saldo Anda: <span className="font-medium text-ink">{rupiah(balance)}</span>
            </p>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {category.products.map((p) => (
            <div
              key={p.id}
              className={`relative flex flex-col rounded-2xl border bg-white p-5 ${
                p.popular ? "border-brand shadow-[0_12px_32px_-18px_rgba(0,0,0,0.3)]" : "border-line"
              }`}
            >
              {p.popular && (
                <span className="absolute -top-2.5 left-5 rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-medium text-white">
                  Paling diminati
                </span>
              )}
              <p className="font-medium text-ink">{p.name}</p>
              <p className="mt-2 text-2xl font-semibold text-ink">
                {rupiah(p.price)}
                <span className="text-sm font-normal text-copy">/bulan</span>
              </p>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm text-copy">
                {p.specs.map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0 text-brand" /> {s}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={isDemoMode}
                onClick={() => {
                  setNotice(null);
                  setError(null);
                  setPicked(p);
                }}
                className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
              >
                <ShoppingCart className="size-4" /> Pesan
              </button>
            </div>
          ))}
        </div>
      </section>

      {picked && (
        <OrderModal
          category={category}
          product={picked}
          balance={balance}
          onClose={() => setPicked(null)}
          onDone={(o) => {
            setPicked(null);
            setNotice(`Pesanan "${o.label}" diterima dan saldo sudah dipotong. Kami akan segera memprosesnya.`);
            load();
          }}
        />
      )}
    </div>
  );
}

function OrderModal({
  category,
  product,
  balance,
  onClose,
  onDone,
}: {
  category: ServiceCategory;
  product: ServiceProduct;
  balance: number | null;
  onClose: () => void;
  onDone: (o: ServiceOrder) => void;
}) {
  const [label, setLabel] = useState("");
  const [fields, setFields] = useState<Record<string, string>>(() =>
    Object.fromEntries(category.fields.map((f) => [f.key, f.options?.[0] ?? ""])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kurang = balance !== null && balance < product.price;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onDone(await orderService({ category: category.slug, product: product.id, label, fields }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memesan");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-medium text-ink">
              {category.title} — {product.name}
            </h3>
            <p className="text-sm text-copy">{rupiah(product.price)} untuk 30 hari, dibayar dari saldo.</p>
          </div>
          <button type="button" onClick={onClose} className="text-copy hover:text-ink" aria-label="Tutup">
            <X className="size-5" />
          </button>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-copy">{category.labelName}</span>
          <input
            className={inputCls}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={category.labelPlaceholder}
            maxLength={80}
            required
          />
        </label>
        {category.fields.map((f) => (
          <label key={f.key} className="block space-y-1.5">
            <span className="text-xs font-medium text-copy">{f.label}</span>
            {f.options ? (
              <select
                className={inputCls}
                value={fields[f.key]}
                onChange={(e) => setFields((s) => ({ ...s, [f.key]: e.target.value }))}
              >
                {f.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : (
              <input
                className={inputCls}
                value={fields[f.key]}
                onChange={(e) => setFields((s) => ({ ...s, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
                maxLength={200}
                required={f.required}
              />
            )}
          </label>
        ))}

        {kurang && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            Saldo Anda {rupiah(balance ?? 0)}, kurang {rupiah(product.price - (balance ?? 0))}.{" "}
            <Link href="/dashboard/billing" className="font-medium underline">
              Isi saldo dulu
            </Link>
          </p>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={busy || kurang}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {busy && <Loader2 className="size-4 animate-spin" />} Bayar {rupiah(product.price)} dari saldo
        </button>
        <p className="text-center text-[11px] text-copy">
          Layanan disiapkan manual oleh tim kami, biasanya kurang dari 1×24 jam.
        </p>
      </form>
    </div>
  );
}
