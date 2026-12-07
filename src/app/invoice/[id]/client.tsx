"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Printer,
  QrCode,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import {
  getTransaction,
  type WalletTransaction,
} from "@/lib/wallet-service";
import {
  getInvoiceSettings,
  DEFAULT_INVOICE_SETTINGS,
  type InvoiceSettings,
} from "@/lib/invoice-settings";
import { formatTanggal, isDemoMode, rupiah, deskripsiBersih } from "@/lib/common";

type profil = { nama: string; email: string } | null;

/** Format angka ala invoice: 350,000 */
function angka(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

/** Bulan romawi untuk nomor invoice (spt template: 326/IDI-INV/ID/X/026) */
const ROMAWI = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** DD-Mon-YY ala template (16-Oct-26) */
function tanggalPendek(iso: string): string {
  const d = new Date(iso);
  const bln = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(d.getDate()).padStart(2, "0")}-${bln[d.getMonth()]}-${String(d.getFullYear()).slice(-2)}`;
}

/** Nama produk dinamis: mengikuti paket sesuai nominal transaksi */
function produkDari(amount: number, kind: string): string {
  if (kind !== "purchase") return "Top-up Saldo Dompet";
  if (amount === 350_000) return "Jala Mini — Cloud VPS Basic";
  if (amount === 550_000) return "Jala Pro — Cloud VPS Standard";
  if (amount === 645_000) return "Jala Max — Cloud VPS Pro";
  return "Cloud VPS";
}

const METODE = ["QRIS", "VIRTUAL ACCOUNT", "E-WALLET", "TRANSFER BANK", "SALDO / CREDITS"] as const;

export default function InvoiceClient({ id }: { id: string }) {
  const [tx, setTx] = useState<WalletTransaction | null>(null);
  const [profil, setProfil] = useState<profil>(null);
  const [set, setSet] = useState<InvoiceSettings>(DEFAULT_INVOICE_SETTINGS);
  const [loading, setLoading] = useState(true);

  // Pembayaran online (Mayar) — khusus tagihan yang belum dibayar via saldo
  const [wa, setWa] = useState("");
  const [payLink, setPayLink] = useState<string | null>(null);
  const [payQr, setPayQr] = useState<string | null>(null);
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { supabase } = await import("@/lib/supabase");
        const [t, u, s] = await Promise.all([
          getTransaction(id),
          supabase?.auth.getUser() ?? Promise.resolve({ data: null }),
          getInvoiceSettings().catch(() => DEFAULT_INVOICE_SETTINGS),
        ]);
        setTx(t);
        setSet(s);
        setPayLink(t?.payment_link ?? null);
        setPayQr(t?.payment_qr ?? null);
        const user = u?.data?.user;
        if (user) {
          setProfil({
            nama:
              (user.user_metadata as Record<string, string | undefined>)?.full_name ??
              user.email ??
              "Pelanggan",
            email: user.email ?? "-",
          });
        }
      } finally {
        setLoading(false);
      }
    })();
    try {
      const savedWa = localStorage.getItem("jala-wa");
      if (savedWa) setWa(savedWa);
    } catch {
      /* abaikan */
    }
  }, [id]);

  /** Link efektif: link dinamis per invoice, fallback link statis dari pengaturan */
  const effectiveLink = payLink ?? (set.mayar_link?.trim() || null);
  const purchase = tx?.kind === "purchase";

  const membuatPembayaran = async () => {
    setPayError(null);
    if (isDemoMode) {
      setPayError(
        "Mode demo — pembuatan link Mayar hanya aktif di produksi (Supabase + MAYAR_API_KEY).",
      );
      return;
    }
    if (!/^(\+62|62|0)8\d{6,13}$/.test(wa.replace(/[^\d+]/g, ""))) {
      setPayError("Masukkan nomor WhatsApp yang valid (mis. 081234567890).");
      return;
    }
    setPayBusy(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      const token = data?.session?.access_token;
      if (!token) throw new Error("Sesi tidak valid — silakan login ulang.");
      const res = await fetch("/api/mayar/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ transactionId: id, mobile: wa }),
      });
      const json = (await res.json().catch(() => null)) as
        | { link?: string; qr?: string | null; error?: string }
        | null;
      if (!res.ok || !json?.link) {
        throw new Error(json?.error ?? "Gagal membuat link pembayaran.");
      }
      setPayLink(json.link);
      setPayQr(json.qr ?? null);
      try {
        localStorage.setItem("jala-wa", wa);
      } catch {
        /* abaikan */
      }
    } catch (e) {
      setPayError(e instanceof Error ? e.message : "Gagal membuat pembayaran Mayar.");
    } finally {
      setPayBusy(false);
    }
  };

  const copyLink = async () => {
    if (!effectiveLink) return;
    try {
      await navigator.clipboard.writeText(effectiveLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard tidak tersedia */
    }
  };

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#e9ebef]">
        <Loader2 className="size-6 animate-spin text-brand" />
      </div>
    );
  }

  if (!tx) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#e9ebef] px-6 text-center">
        <div>
          <TriangleAlert className="mx-auto size-10 text-amber-500" />
          <h1 className="mt-4 text-xl font-medium text-ink">Invoice tidak ditemukan</h1>
          <p className="mt-1 text-sm text-copy">
            Transaksi ini mungkin bukan milik akun yang sedang login.
          </p>
          <Link
            href="/dashboard/billing"
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
          >
            <ArrowLeft className="size-4" /> Kembali ke Billing
          </Link>
        </div>
      </div>
    );
  }

  const produk = produkDari(tx.amount, tx.kind);

  // Nomor invoice ala template: {seq}/IDI-INV/ID/{bulan-romawi}/{yy}
  const d = new Date(tx.created_at);
  const awalTahun = new Date(d.getFullYear(), 0, 1);
  const hariKe = Math.floor((d.getTime() - awalTahun.getTime()) / 86_400_000) + 1;
  const noInvoice = `${String(hariKe).padStart(3, "0")}/IDI-INV/ID/${ROMAWI[d.getMonth() + 1]}/${String(d.getFullYear()).slice(-2).padStart(3, "0")}`;
  const lunas = tx.status === "success";
  const namaKlien = set.client_name || profil?.nama || "Pelanggan";
  const dibayarOnline = !purchase && effectiveLink !== null;

  const isChecked = (m: (typeof METODE)[number]): boolean => {
    if (purchase) return m === "SALDO / CREDITS";
    if (m === "QRIS") return dibayarOnline;
    if (m === "TRANSFER BANK") return !effectiveLink;
    return false;
  };

  return (
    <div className="min-h-dvh bg-[#e9ebef] py-8 print:bg-white print:py-0">
      {/* Teks invoice dicetak persis (warna ikut tercetak) */}
      <style>{`@media print { .invoice-sheet, .invoice-sheet * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`}</style>

      {/* Aksi (hilang saat dicetak) */}
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 print:hidden">
        <Link
          href="/dashboard/billing"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-800"
        >
          <ArrowLeft className="size-4" /> Dompet &amp; Tagihan
        </Link>
        <div className="flex items-center gap-2">
          {effectiveLink && (
            <a
              href={effectiveLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-brand/30 bg-brand-pale px-4 text-sm font-medium text-brand transition-colors hover:border-brand hover:bg-brand hover:text-white"
            >
              <ExternalLink className="size-4" /> Bayar Online
            </a>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700"
          >
            <Printer className="size-4" /> Cetak / Simpan PDF
          </button>
        </div>
      </div>

      {/* ============ LEMBAR A4 ============ */}
      <div className="invoice-sheet mx-auto max-w-[210mm] overflow-hidden bg-white text-[13px] leading-relaxed text-slate-700 shadow-xl ring-1 ring-black/5 print:rounded-none print:shadow-none print:ring-0">
        {/* Accent bar */}
        <div className="h-1.5 bg-gradient-to-r from-brand via-sky-400 to-brand-pale" />

        {/* ============ KOP ============ */}
        <div className="flex flex-wrap items-start justify-between gap-6 px-6 pt-8 sm:px-10">
          <div className="flex items-center gap-4">
            {set.logo_data ? (
              // Logo asli terunggah — dipakai apa adanya
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={set.logo_data}
                alt={set.company_name}
                className="h-16 w-auto object-contain"
              />
            ) : (
              <>
                {/* Monogram "ID" — gradien biru ala logo asli */}
                <svg viewBox="0 0 100 100" className="size-16 shrink-0" role="img" aria-label="Logo">
                  <defs>
                    <linearGradient id="logoBiru" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#5ec8f8" />
                      <stop offset="100%" stopColor="#1565c0" />
                    </linearGradient>
                  </defs>
                  <g fill="none" stroke="url(#logoBiru)" strokeLinecap="square">
                    <line x1="12" y1="10" x2="12" y2="90" strokeWidth="9" />
                    <line x1="27" y1="10" x2="27" y2="52" strokeWidth="9" />
                    <path d="M42 10 H55 A40 40 0 0 1 55 90 H42" strokeWidth="9" />
                    <path d="M42 30 H54 A20 20 0 0 1 54 70 H42" strokeWidth="9" />
                  </g>
                </svg>
              </>
            )}
            <div>
              <p className="text-xl font-extrabold leading-6 tracking-tight text-slate-800">
                {set.company_name}
              </p>
              <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
                {set.company_sub}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-5xl font-black leading-none tracking-tight text-slate-200">
              INVOICE
            </p>
            <span
              className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${
                lunas ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
              }`}
            >
              {lunas ? <ShieldCheck className="size-3.5" /> : <TriangleAlert className="size-3.5" />}
              {lunas ? "Lunas" : "Menunggu Bayar"}
            </span>
          </div>
        </div>

        {/* ============ META STRIP ============ */}
        <div className="mt-6 grid grid-cols-2 gap-y-3 border-y border-slate-100 bg-slate-50 px-6 py-4 text-[11px] sm:grid-cols-4 sm:px-10">
          <div>
            <p className="font-semibold uppercase tracking-wider text-slate-400">Tanggal Terbit</p>
            <p className="mt-0.5 font-semibold text-slate-800">{tanggalPendek(tx.created_at)}</p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-slate-400">No. Invoice</p>
            <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-800">{noInvoice}</p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-slate-400">Mata Uang</p>
            <p className="mt-0.5 font-semibold text-slate-800">IDR (Rp)</p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-slate-400">Pembayaran</p>
            <p className="mt-0.5 font-semibold text-slate-800">
              {purchase ? "Saldo / Credits" : "Online / Transfer"}
            </p>
          </div>
        </div>

        {/* ============ CLIENT & PAY TO ============ */}
        <div className="grid gap-6 px-6 pt-7 sm:grid-cols-2 sm:px-10">
          <div className="rounded-2xl border border-slate-100 bg-white p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Ditagihkan Kepada
            </p>
            <p className="mt-2 text-base font-bold leading-snug text-slate-800">{namaKlien}</p>
            <p className="mt-0.5 text-xs text-slate-500">{profil?.email ?? "-"}</p>
            <div className="mt-3 border-t border-dashed border-slate-200 pt-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Produk / Layanan
              </p>
              <p className="mt-0.5 text-sm font-semibold text-brand">{produk}</p>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-white p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Pembayaran Kepada
            </p>
            <p className="mt-2 flex items-center gap-2 text-base font-bold leading-snug text-slate-800">
              <Wallet className="size-4 text-brand" /> {set.payee_line}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-slate-600">{set.bank_line}</p>
            <div className="mt-3 border-t border-dashed border-slate-200 pt-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Cara Bayar
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {purchase
                  ? "Otomatis terpotong dari Saldo Dompet saat pembelian."
                  : "Klik/scan QRIS di bawah → pilih channel di halaman Mayar (QRIS, Virtual Account, E-Wallet, Alfamart) — atau transfer manual ke rekening di atas."}
              </p>
            </div>
          </div>
        </div>

        {/* ============ TABEL ITEM ============ */}
        <div className="px-6 pt-6 sm:px-10">
          <table className="w-full overflow-hidden rounded-2xl text-[12px]">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="rounded-tl-2xl px-3 py-2.5 text-center font-semibold uppercase tracking-wider">
                  Phase
                </th>
                <th className="px-3 py-2.5 text-left font-semibold uppercase tracking-wider">
                  Deskripsi
                </th>
                <th className="px-3 py-2.5 text-center font-semibold uppercase tracking-wider">
                  Qty
                </th>
                <th className="px-3 py-2.5 text-right font-semibold uppercase tracking-wider">
                  Harga Satuan
                </th>
                <th className="rounded-tr-2xl px-3 py-2.5 text-right font-semibold uppercase tracking-wider">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-slate-50/60">
                <td className="px-3 py-3 text-center text-slate-500">1</td>
                <td className="px-3 py-3 font-medium text-slate-800">{deskripsiBersih(tx.description)}</td>
                <td className="px-3 py-3 text-center text-slate-600">1</td>
                <td className="px-3 py-3 text-right tabular-nums text-slate-600">
                  Rp {angka(tx.amount)}
                </td>
                <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-800">
                  Rp {angka(tx.amount)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* ============ REMARKS + REKAP ============ */}
        <div className="grid gap-6 px-6 pt-5 sm:grid-cols-2 sm:px-10">
          <div className="pt-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Remarks / Instruksi
            </p>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">
              {purchase
                ? "Pembayaran VPS secara credits (Saldo Dompet) — terpotong otomatis. Struk ini sah sebagai bukti pembelian."
                : "Lunasi sebelum tanggal jatuh tempo. Nominal WAJIB sama persis hingga 3 digit terakhir agar verifikasi otomatis oleh Mayar."}
            </p>
            <p className="mt-8 text-lg font-black tracking-[0.35em] text-slate-200">
              THANK YOU
            </p>
          </div>
          <div>
            <table className="w-full text-[12px]">
              <tbody>
                <tr className="border-b border-slate-100">
                  <td className="py-2 text-slate-500">SUBTOTAL</td>
                  <td className="py-2 text-right font-medium tabular-nums text-slate-700">
                    Rp {angka(tx.amount)}
                  </td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 text-slate-500">DISKON</td>
                  <td className="py-2 text-right tabular-nums text-slate-400">—</td>
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-2 text-slate-500">Biaya Admin</td>
                  <td className="py-2 text-right tabular-nums text-slate-400">—</td>
                </tr>
                <tr className="border-b-2 border-slate-900">
                  <td className="py-2.5 text-sm font-extrabold text-slate-900">TOTAL</td>
                  <td className="py-2.5 text-right text-base font-extrabold tabular-nums text-slate-900">
                    Rp {angka(tx.amount)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold text-red-600">
                    PEMBAYARAN {purchase ? "CREDITS" : "DITERIMA"}
                  </td>
                  <td className="py-2 text-right font-bold tabular-nums text-red-600">
                    Rp {angka(tx.amount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* ============ METODE PEMBAYARAN (chips) ============ */}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 px-6 py-4 sm:px-10">
          {METODE.map((m) => {
            const aktif = isChecked(m);
            return (
              <span
                key={m}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  aktif
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-400"
                }`}
              >
                {aktif && <Check className="size-3" strokeWidth={3.5} />}
                {m}
              </span>
            );
          })}
        </div>

        {/* ============ PEMBAYARAN ONLINE (hanya top-up / tagihan) ============ */}
        {!purchase && (
          <div className="px-6 pb-2 sm:px-10">
            <div className="grid gap-5 rounded-2xl border-2 border-brand/15 bg-gradient-to-br from-brand-pale via-white to-white p-5 sm:grid-cols-[auto_1fr]">
              {/* QRIS */}
              <div className="flex flex-col items-center justify-center gap-2">
                <div className="grid size-36 place-items-center overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  {payQr ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={payQr} alt="QRIS pembayaran" className="size-full object-contain" />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-slate-300">
                      <QrCode className="size-12" strokeWidth={1.5} />
                      <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                        QRIS Dinamis
                      </span>
                    </div>
                  )}
                </div>
                <p className="text-[9px] font-semibold uppercase tracking-widest text-slate-400">
                  Scan dengan semua e-wallet / m-banking
                </p>
              </div>

              {/* Instruksi + link */}
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                  <ScanLine className="size-4 text-brand" /> Bayar Online — Mayar Payment Gateway
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] leading-5 text-slate-500">
                  <li>Buka link di bawah (atau scan QRIS) — satu halaman, semua channel tersedia.</li>
                  <li>Pilih metode: QRIS, Virtual Account (BCA·BNI·BRI·Mandiri·Permata·BSI·CIMB·BJB), E-Wallet (GoPay·DANA·ShopeePay·LinkAja·Jenius), atau Alfamart.</li>
                  <li>Nominal sudah pas — setelah bayar, status terverifikasi otomatis oleh Mayar.</li>
                </ol>

                {effectiveLink ? (
                  <div className="mt-2.5 flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[10px] text-slate-600">
                      {effectiveLink}
                    </code>
                    <button
                      type="button"
                      onClick={copyLink}
                      className="grid size-8 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 print:hidden"
                      aria-label="Salin link pembayaran"
                      title="Salin link"
                    >
                      {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                    </button>
                  </div>
                ) : (
                  <div className="mt-2.5 print:hidden">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="tel"
                        value={wa}
                        onChange={(e) => setWa(e.target.value)}
                        placeholder="No. WhatsApp (mis. 081234567890)"
                        className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20"
                      />
                      <button
                        type="button"
                        onClick={membuatPembayaran}
                        disabled={payBusy}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
                      >
                        {payBusy ? <Loader2 className="size-4 animate-spin" /> : <QrCode className="size-4" />}
                        Buat Link &amp; QRIS
                      </button>
                    </div>
                    <p className="mt-1.5 text-[10px] text-slate-400">
                      Membutuhkan MAYAR_API_KEY di server. Link + QRIS unik untuk invoice ini, tersimpan otomatis.
                    </p>
                  </div>
                )}

                {payError && (
                  <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[10px] leading-4 text-red-700 print:hidden">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> {payError}
                  </p>
                )}

                <p className="mt-2 border-t border-brand/10 pt-2 text-[10px] leading-4 text-slate-500">
                  Atau transfer manual: <span className="font-semibold text-slate-700">{set.bank_line}</span>
                  {" — "}konfirmasi via WhatsApp {set.contact_phone}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ============ SALES RECEIPT (stub, gaya lama modern) ============ */}
        <div className="relative mt-6 border-t-2 border-dashed border-slate-200 px-6 py-6 sm:px-10">
          <span className="absolute -top-3 left-6 rounded-full bg-slate-100 px-3 py-0.5 text-[9px] font-bold uppercase tracking-[0.25em] text-slate-400 sm:left-10">
            Potong di sini
          </span>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                Sales Receipt — Client
              </p>
              <p className="mt-1.5 text-base font-bold text-slate-800">{namaKlien}</p>
              <p className="mt-1 text-[10px] text-slate-400">
                *Lampiran detail terlampir — {formatTanggal(tx.created_at)}
              </p>
              <p className="mt-5 text-xs italic text-slate-500">
                Untuk informasi lebih lanjut hubungi {set.contact_phone}
              </p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-black leading-none tracking-tight text-slate-200">
                SALES<br />RECEIPT
              </p>
              <p className="mt-4 border-b border-slate-300 pb-1 text-sm font-semibold text-slate-700">
                {set.sales_name || profil?.nama || "CV JALA"}
              </p>
              <p className="mt-1 text-[9px] font-semibold uppercase tracking-widest text-slate-400">
                Sales / Authorized
              </p>
              <p className="mt-2 border-b border-slate-300 pb-1 text-sm tabular-nums text-slate-600">
                {tanggalPendek(tx.created_at)}
              </p>
              <p className="mt-1 text-[9px] font-semibold uppercase tracking-widest text-slate-400">
                Tanggal
              </p>
              <div className="mt-4 rounded-2xl border-2 border-slate-900 bg-white px-5 py-4 text-left">
                <p className="flex items-baseline justify-between gap-4">
                  <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
                    Payment
                  </span>
                  <span className="text-xl font-extrabold tabular-nums text-slate-900">
                    Rp {angka(tx.amount)}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer strip */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-3 text-[9px] font-medium uppercase tracking-widest text-slate-400 sm:px-10">
          <span>{set.company_name} — Dokumen sah tanpa tanda tangan basah</span>
          <span>Hal 1 / 1</span>
        </div>
      </div>
    </div>
  );
}
