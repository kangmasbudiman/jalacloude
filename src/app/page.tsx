import Link from "next/link";
import { Server, Zap, ShieldCheck, Headphones } from "lucide-react";
import { Header, ConfigNotice } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { VPS_PLANS, formatRupiah } from "@/lib/plans";

const FEATURES = [
  {
    icon: Zap,
    title: "Mulai dengan cepat",
    desc: "Pilih paket, selesaikan pembayaran, lalu kelola server dari dashboard.",
  },
  {
    icon: ShieldCheck,
    title: "Akses penuh",
    desc: "Dapatkan akses root dan kelola VPS sesuai kebutuhan aplikasimu.",
  },
  {
    icon: Headphones,
    title: "Bantuan support",
    desc: "Butuh bantuan? Hubungi tim kami lewat kontak yang tersedia.",
  },
];

const ORDER_STEPS = [
  {
    title: "Pilih paket",
    desc: "Pilih paket VPS yang sesuai kebutuhanmu.",
  },
  {
    title: "Masuk dengan Google",
    desc: "Login dengan akun Google untuk masuk ke dashboard.",
  },
  {
    title: "Bayar",
    desc: "Selesaikan pembayaran sesuai instruksi yang tersedia.",
  },
  {
    title: "Server aktif di dashboard",
    desc: "Server muncul di dashboard dan siap kamu kelola.",
  },
];

export default function LandingPage() {
  return (
    <>
      <Header />
      <ConfigNotice />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-5 pb-16 pt-20 text-center sm:px-8 md:pt-28">
          <span className="rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-copy">
            Cloud VPS untuk website dan aplikasi
          </span>
          <h1 className="max-w-[820px] text-balance text-4xl font-light leading-[1.2] tracking-tight text-ink sm:text-5xl md:text-6xl">
            Sewa Cloud VPS,{" "}
            <span className="font-medium text-brand">kelola dari satu dashboard.</span>
          </h1>
          <p className="max-w-[620px] text-lg leading-relaxed text-copy">
            Pilih paket, bayar, lalu kelola server lewat dashboard yang bersih —
            cukup satu akun Google.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex h-11 items-center rounded-full bg-brand px-5 text-base font-medium text-white hover:bg-brand-dark"
            >
              Masuk dengan Google
            </Link>
            <Link
              href="/produk"
              className="inline-flex h-11 items-center rounded-full border border-line bg-white px-5 text-base font-medium text-ink hover:bg-surface"
            >
              Lihat Produk
            </Link>
          </div>

          {/* Mock dashboard */}
          <div className="relative mt-8 w-full max-w-[900px]">
            <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_20px_60px_-15px_rgba(37,99,235,0.15)]">
              <div className="flex h-9 items-center justify-between border-b border-line bg-surface px-4">
                <div className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-red-400" />
                  <span className="size-2.5 rounded-full bg-amber-400" />
                  <span className="size-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="rounded-full border border-line bg-white px-2 py-0.5 text-[10px] font-medium text-copy">
                  Contoh tampilan
                </span>
              </div>
              <div className="grid gap-4 p-6 text-left sm:grid-cols-3">
                {[
                  { label: "VPS Aktif", value: "3 server", tone: "bg-brand-pale text-brand" },
                  { label: "Saldo Dompet", value: "Rp 750.000", tone: "bg-emerald-50 text-emerald-600" },
                  { label: "Status", value: "Siap dikelola", tone: "bg-amber-50 text-amber-700" },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-line bg-white p-4">
                    <p className="text-xs text-copy">{item.label}</p>
                    <p className={`mt-2 inline-block rounded-md px-2 py-1 text-sm font-semibold ${item.tone}`}>
                      {item.value}
                    </p>
                  </div>
                ))}
                <div className="rounded-xl border border-line bg-white p-4 sm:col-span-3">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-medium text-ink">Server terbaru</p>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-600">
                      ● Running
                    </span>
                  </div>
                  <div className="space-y-2 font-mono text-xs text-copy">
                    <div className="flex justify-between gap-4 rounded-lg bg-surface px-3 py-2">
                      <span>jala-web-01 · Ubuntu 24.04</span>
                      <span>103.150.xx.xx · Jakarta</span>
                    </div>
                    <div className="flex justify-between gap-4 rounded-lg bg-surface px-3 py-2">
                      <span>jala-db-01 · Ubuntu 24.04</span>
                      <span>103.150.xx.xx · Surabaya</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Produk */}
        <section id="produk" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="text-center text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Paket VPS yang jelas dan mudah dipilih
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-copy">
            Mulai dari kebutuhan kecil sampai aplikasi yang lebih besar. Lihat detail lengkap tiap paket sebelum memesan.
          </p>
          <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-line bg-white p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-pale text-brand">
                <Server className="size-5" />
              </div>
              <div>
                <h3 className="text-lg font-medium text-ink">Cloud VPS</h3>
                <p className="mt-1 text-sm leading-relaxed text-copy">
                  VPS dengan pilihan paket Mini, Pro, dan Max. Kamu bisa pilih sistem operasi dan lokasi server saat pemesanan.
                </p>
                <Link href="/produk" className="mt-4 inline-flex text-sm font-medium text-brand hover:underline">
                  Lihat detail paket →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Keunggulan */}
        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 md:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex flex-col gap-3">
                <f.icon className="size-6 text-brand" />
                <h3 className="font-medium text-ink">{f.title}</h3>
                <p className="text-sm leading-relaxed text-copy">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Harga */}
        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="text-center text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Harga transparan, tanpa biaya tersembunyi
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-copy">
            Harga per bulan untuk tiap paket. Detail spesifikasi lengkap tersedia di halaman produk.
          </p>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {VPS_PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-2xl border bg-white p-6 ${
                  plan.popular
                    ? "border-brand shadow-[0_12px_40px_-12px_rgba(37,99,235,0.25)]"
                    : "border-line"
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-0.5 text-xs font-medium text-white">
                    Terpopuler
                  </span>
                )}
                <h3 className="font-medium text-ink">{plan.name}</h3>
                <p className="mt-1 text-sm text-copy">
                  {plan.cpu} • {plan.ram} RAM • {plan.disk}
                </p>
                <p className="mt-4 text-3xl font-semibold text-ink">
                  {formatRupiah(plan.price)}
                  <span className="text-base font-normal text-copy">/bulan</span>
                </p>
                <Link
                  href={`/login?redirect=${encodeURIComponent("/dashboard/vps")}`}
                  className={`mt-6 inline-flex h-10 w-full items-center justify-center rounded-full text-sm font-medium ${
                    plan.popular
                      ? "bg-brand text-white hover:bg-brand-dark"
                      : "border border-line text-ink hover:bg-surface"
                  }`}
                >
                  Pesan Sekarang
                </Link>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-copy">
            Belum yakin?{" "}
            <Link href="/produk" className="font-medium text-brand hover:underline">
              Bandingkan semua paket
            </Link>
          </p>
        </section>

        {/* Cara Pemesanan */}
        <section className="border-y border-line bg-white">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
            <h2 className="text-center text-3xl font-medium tracking-tight text-ink sm:text-4xl">
              Cara Pemesanan
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-center text-copy">
              Empat langkah sederhana untuk mulai menggunakan VPS.
            </p>
            <ol className="mt-10 grid gap-6 md:grid-cols-4">
              {ORDER_STEPS.map((step, index) => (
                <li key={step.title} className="rounded-2xl border border-line bg-surface p-5">
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-brand-pale text-sm font-semibold text-brand">
                    {index + 1}
                  </span>
                  <h3 className="mt-4 font-medium text-ink">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-copy">{step.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
