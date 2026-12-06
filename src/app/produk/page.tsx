import Link from "next/link";
import { Check, MapPin, Monitor, Cpu, MemoryStick, HardDrive } from "lucide-react";
import { Header, ConfigNotice } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { VPS_PLANS, REGIONS, OS_OPTIONS, formatRupiah } from "@/lib/plans";

const ORDER_STEPS = [
  {
    title: "Pilih paket",
    desc: "Tentukan paket VPS yang sesuai kebutuhanmu.",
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

export default function ProdukPage() {
  return (
    <>
      <Header />
      <ConfigNotice />

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-5 pb-10 pt-16 sm:px-8 md:pt-20">
          <p className="text-sm font-medium text-brand">Produk</p>
          <h1 className="mt-2 text-balance text-3xl font-medium tracking-tight text-ink sm:text-5xl">
            Paket Cloud VPS
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-copy">
            Pilih paket sesuai kebutuhan. Lihat spesifikasi, harga, pilihan sistem
            operasi, dan lokasi server sebelum memesan. Login baru diminta saat
            kamu melanjutkan pemesanan.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
          <div className="grid gap-6 lg:grid-cols-3">
            {VPS_PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative flex flex-col rounded-2xl border bg-white p-6 ${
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

                <h2 className="text-xl font-semibold text-ink">{plan.name}</h2>
                <p className="mt-4 text-3xl font-semibold text-ink">
                  {formatRupiah(plan.price)}
                  <span className="text-base font-normal text-copy">/bulan</span>
                </p>

                <dl className="mt-6 space-y-3 text-sm">
                  <div className="flex items-center gap-3 text-copy">
                    <Cpu className="size-4 shrink-0 text-brand" />
                    <dt className="sr-only">CPU</dt>
                    <dd>
                      <span className="font-medium text-ink">{plan.cpu}</span>
                    </dd>
                  </div>
                  <div className="flex items-center gap-3 text-copy">
                    <MemoryStick className="size-4 shrink-0 text-brand" />
                    <dt className="sr-only">RAM</dt>
                    <dd>
                      <span className="font-medium text-ink">{plan.ram}</span> RAM
                    </dd>
                  </div>
                  <div className="flex items-center gap-3 text-copy">
                    <HardDrive className="size-4 shrink-0 text-brand" />
                    <dt className="sr-only">Storage</dt>
                    <dd>
                      <span className="font-medium text-ink">{plan.disk}</span>
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 border-t border-line pt-5">
                  <p className="flex items-center gap-2 text-sm font-medium text-ink">
                    <Monitor className="size-4 text-brand" />
                    Pilihan sistem operasi
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {OS_OPTIONS.map((os) => (
                      <li
                        key={os}
                        className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-copy"
                      >
                        {os}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5">
                  <p className="flex items-center gap-2 text-sm font-medium text-ink">
                    <MapPin className="size-4 text-brand" />
                    Lokasi server
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {REGIONS.map((region) => (
                      <li
                        key={region}
                        className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-copy"
                      >
                        {region}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 flex-1">
                  <p className="text-sm font-medium text-ink">Yang kamu dapat</p>
                  <ul className="mt-3 space-y-2">
                    {plan.includes.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-copy">
                        <Check className="mt-0.5 size-4 shrink-0 text-brand" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={`/login?redirect=${encodeURIComponent("/dashboard/vps")}`}
                  className={`mt-6 inline-flex h-10 w-full items-center justify-center rounded-full text-sm font-medium ${
                    plan.popular
                      ? "bg-brand text-white hover:bg-brand-dark"
                      : "border border-line text-ink hover:bg-surface"
                  }`}
                >
                  Pesan Paket
                </Link>
                <p className="mt-3 text-center text-xs text-copy">
                  Login diminta saat melanjutkan pemesanan.
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="cara-pemesanan" className="border-y border-line bg-white">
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

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
            <h2 className="text-xl font-medium text-ink">Catatan layanan</h2>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-copy">
              <li>• Harga yang tertera adalah harga per bulan untuk tiap paket.</li>
              <li>• Ketersediaan lokasi dan sistem operasi mengikuti pilihan yang tersedia saat pemesanan.</li>
              <li>• Aktivasi layanan dilakukan setelah pembayaran berhasil dikonfirmasi.</li>
            </ul>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
