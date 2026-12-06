import type { Metadata } from "next";
import { Header, ConfigNotice } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Syarat & Ketentuan — Jala Cloud",
  description: "Syarat dan ketentuan penggunaan layanan Jala Cloud oleh CV JALA.",
};

export default function SyaratKetentuanPage() {
  return (
    <>
      <Header />
      <ConfigNotice />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8">
          <p className="text-sm font-medium text-brand">Kebijakan</p>
          <h1 className="mt-2 text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Syarat &amp; Ketentuan
          </h1>
          <p className="mt-3 text-sm text-copy">Terakhir diperbarui: 6 April 2026</p>

          <div className="mt-10 space-y-8 text-sm leading-7 text-copy">
            <section>
              <h2 className="text-base font-semibold text-ink">1. Tentang layanan</h2>
              <p className="mt-2">
                Jala Cloud adalah layanan penyediaan Cloud VPS yang dikelola oleh CV JALA.
                Layanan ini memungkinkan pelanggan memilih paket VPS, melakukan pembayaran,
                dan mengelola server melalui dashboard.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">2. Akun</h2>
              <p className="mt-2">
                Untuk memesan dan mengelola layanan, pelanggan perlu masuk menggunakan akun
                Google. Pelanggan bertanggung jawab menjaga keamanan akun Google yang
                digunakan untuk mengakses dashboard.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">3. Pemesanan dan pembayaran</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Pelanggan memilih paket yang tersedia di halaman produk.</li>
                <li>Harga yang ditampilkan adalah harga per bulan untuk paket yang dipilih.</li>
                <li>Pembayaran dilakukan sesuai metode/instruksi yang tersedia saat pemesanan.</li>
                <li>Layanan diproses setelah pembayaran berhasil dikonfirmasi.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">4. Masa aktif dan perpanjangan</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Masa aktif layanan mengikuti periode paket yang dibeli (bulanan).</li>
                <li>Pelanggan bertanggung jawab melakukan perpanjangan sebelum masa aktif berakhir.</li>
                <li>Jika layanan tidak diperpanjang, akses ke layanan dapat dibatasi atau dihentikan sesuai ketentuan masa aktif.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">5. Larangan penggunaan</h2>
              <p className="mt-2">
                Pelanggan dilarang menggunakan server untuk kegiatan yang melanggar hukum
                atau merugikan pihak lain, termasuk namun tidak terbatas pada:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Spam atau pengiriman pesan massal yang tidak diminta.</li>
                <li>Phishing, penipuan, atau penyamaran identitas.</li>
                <li>Malware, botnet, atau serangan ke sistem lain.</li>
                <li>Konten atau aktivitas judi online.</li>
                <li>Pornografi ilegal atau konten yang melanggar hukum Indonesia.</li>
                <li>Aktivitas yang melanggar hak cipta atau hak kekayaan intelektual.</li>
              </ul>
              <p className="mt-2">
                Pelanggaran dapat menyebabkan penangguhan atau penghentian layanan tanpa
                pengembalian dana, sesuai tingkat pelanggaran.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">6. Batas tanggung jawab</h2>
              <p className="mt-2">
                Pelanggan bertanggung jawab atas data, konfigurasi, dan penggunaan server
                miliknya. Kami menyarankan pelanggan melakukan backup data secara berkala.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">7. Perubahan ketentuan</h2>
              <p className="mt-2">
                Ketentuan ini dapat diperbarui dari waktu ke waktu. Versi terbaru akan
                ditampilkan di halaman ini.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">8. Kontak</h2>
              <p className="mt-2">
                Untuk pertanyaan terkait layanan atau ketentuan ini, hubungi kami melalui:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  WhatsApp:{" "}
                  <a className="text-brand hover:underline" href="https://wa.me/6285658202460" target="_blank" rel="noreferrer">
                    085658202460
                  </a>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
