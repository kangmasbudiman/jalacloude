"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { AdminShell } from "@/components/admin-nav";
import { useAuth } from "@/components/auth-provider";
import { findServiceCategory } from "@/lib/services";
import {
  STATUS_PESANAN,
  adminActivateService,
  adminCancelService,
  listServiceOrders,
  type ServiceOrder,
} from "@/lib/service-orders";
import { formatTanggal, rupiah } from "@/lib/common";

export default function AdminServiceOrdersPage() {
  const { isAdmin } = useAuth();
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "active" | "semua">("pending");

  const load = useCallback(async () => {
    try {
      setOrders(await listServiceOrders());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat pesanan");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const shown = orders.filter((o) => filter === "semua" || o.status === filter);
  const jumlah = (s: ServiceOrder["status"]) => orders.filter((o) => o.status === s).length;

  return (
    <AdminShell
      title="Pesanan Layanan"
      description="Siapkan layanan yang sudah dibayar pelanggan, lalu isi info aksesnya."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-full border border-line bg-white p-1 text-sm">
          {(
            [
              ["pending", `Perlu diproses (${jumlah("pending")})`],
              ["active", `Aktif (${jumlah("active")})`],
              ["semua", "Semua"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3.5 py-1.5 ${
                filter === key ? "bg-brand text-white" : "text-copy hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            load();
          }}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-surface"
        >
          <RefreshCw className="size-4" /> Muat Ulang
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-red-500" />
          <p className="text-xs leading-5 text-red-700">{error}</p>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          <p className="text-xs text-emerald-700">{notice}</p>
        </div>
      )}

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-line bg-white py-20">
          <Loader2 className="size-6 animate-spin text-brand" />
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-white px-5 py-12 text-center text-sm text-copy">
          Tidak ada pesanan di kategori ini.
        </p>
      ) : (
        <div className="space-y-3">
          {shown.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              onChanged={(msg) => {
                setNotice(msg);
                load();
              }}
              onError={setError}
            />
          ))}
        </div>
      )}
    </AdminShell>
  );
}

function OrderCard({
  order,
  onChanged,
  onError,
}: {
  order: ServiceOrder;
  onChanged: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const category = findServiceCategory(order.category);
  const product = category?.products.find((p) => p.id === order.product);
  const st = STATUS_PESANAN[order.status];
  const [access, setAccess] = useState(order.access_info ?? "");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      onChanged(msg);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Gagal memproses");
    } finally {
      setBusy(false);
    }
  };

  const batalkan = () => {
    const refund = confirm(
      `Batalkan "${order.label}"?\n\nOK = batalkan DAN kembalikan ${rupiah(order.price)} ke saldo pelanggan.\nCancel = jangan batalkan.`,
    );
    if (!refund) return;
    run(() => adminCancelService(order.id, true), `"${order.label}" dibatalkan, saldo dikembalikan.`);
  };

  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-ink">
            {category?.title ?? order.category} · {product?.name ?? order.product} — {order.label}
          </p>
          <p className="mt-0.5 text-xs text-copy">
            {order.customer ?? "Pelanggan"} · {rupiah(order.price)}/bulan · dipesan{" "}
            {formatTanggal(order.created_at)}
            {order.next_due_at ? ` · aktif s.d. ${formatTanggal(order.next_due_at)}` : ""}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${st.className}`}>{st.label}</span>
      </div>

      {order.notes && (
        <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-surface p-3 font-mono text-xs text-ink">
          {order.notes}
        </pre>
      )}

      {order.status !== "cancelled" && (
        <div className="mt-3 space-y-2">
          <textarea
            value={access}
            onChange={(e) => setAccess(e.target.value)}
            maxLength={4000}
            placeholder={"Info akses untuk pelanggan, mis.\nHost: 103.x.x.x  Port SSH: 22001\nUser: root  Password: ..."}
            className="min-h-24 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 font-mono text-xs text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
          <div className="flex flex-wrap gap-2">
            {order.status === "pending" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(() => adminActivateService(order.id, access), `"${order.label}" diaktifkan.`)
                }
                className="inline-flex h-9 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {busy && <Loader2 className="size-4 animate-spin" />} Aktifkan
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(() => adminActivateService(order.id, access, true), "Info akses disimpan.")
                }
                className="inline-flex h-9 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {busy && <Loader2 className="size-4 animate-spin" />} Simpan info akses
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={batalkan}
              className="inline-flex h-9 items-center rounded-full border border-red-200 bg-white px-4 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              Batalkan + refund
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
