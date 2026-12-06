import type { Metadata } from "next";
import { Header, ConfigNotice } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — Jala Cloud",
  description: "Kebijakan privasi layanan Jala Cloud oleh CV JALA.",
};

export default function KebijakanPrivasiPage() {
  return (
    <>
      <Header />
      <ConfigNotice />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8">
          <p className="text-sm font-medium text-brand">Kebijakan</p>
          <h1 className="mt-2 text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Kebijakan Privasi
          </h1>
          <p className="mt-3 text-sm text-copy">Terakhir diperbarui: 6 April 2026</p>

          <div className="mt-10 space-y-8 text-sm leading-7 text-copy">
            <section>
              <h2 className="text-base font-semibold text-ink">1. Data yang kami ambil</h2>
              <p className="mt-2">
                Saat kamu menggunakan Jala Cloud, kami dapat menerima data berikut:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <span className="font-medium text-ink">Data akun Google:</span> nama,
                  alamat email, dan foto profil (jika tersedia) saat kamu masuk dengan Google.
                </li>
                <li>
                  <span className="font-medium text-ink">Data layanan:</span> informasi
                  paket yang dipilih, konfigurasi server, dan riwayat transaksi/pembayaran
                  yang terkait dengan akunmu.
                </li>
                <li>
                  <span className="font-medium text-ink">Data komunikasi:</span> pesan yang
                  kamu kirimkan ke kami melalui WhatsApp, email, atau kanal support.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">2. Kegunaan data</h2>
              <p className="mt-2">Data digunakan untuk:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Membuat dan mengelola akun dashboard kamu.</li>
                <li>Memproses pemesanan, pembayaran, dan aktivasi layanan.</li>
                <li>Menampilkan informasi layanan dan riwayat transaksi di dashboard.</li>
                <li>Menghubungi kamu terkait layanan, pembayaran, atau dukungan.</li>
                <li>Menjaga keamanan dan mencegah penyalahgunaan layanan.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">3. Penyimpanan dan keamanan</h2>
              <p className="mt-2">
                Kami menyimpan data seperlunya untuk menjalankan layanan. Kami berupaya
                menjaga keamanan data dengan langkah yang wajar, namun tidak ada sistem
                yang sepenuhnya bebas risiko.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">4. Pembagian data</h2>
              <p className="mt-2">
                Kami tidak menjual data pribadi pelanggan. Data dapat diproses oleh pihak
                ketiga yang membantu operasional layanan (misalnya penyedia autentikasi
                Google atau penyedia pembayaran) sebatas yang diperlukan untuk menjalankan
                layanan.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">5. Cara meminta penghapusan data</h2>
              <p className="mt-2">
                Kamu dapat meminta penghapusan akun dan data terkait dengan menghubungi kami
                melalui:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  WhatsApp:{" "}
                  <a className="text-brand hover:underline" href="https://wa.me/6285658202460" target="_blank" rel="noreferrer">
                    085658202460
                  </a>{" "}
                  (sertakan subjek: "Permintaan Penghapusan Data")
                </li>
              </ul>
              <p className="mt-2">
                Sertakan alamat email akun Google yang digunakan untuk masuk. Kami akan
                memverifikasi permintaan sebelum memproses penghapusan. Data tertentu dapat
                tetap disimpan jika diperlukan untuk kewajiban hukum atau pencatatan transaksi.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">6. Kontak</h2>
              <p className="mt-2">
                Untuk pertanyaan terkait privasi, hubungi kami lewat WhatsApp{" "}
                <a className="text-brand hover:underline" href="https://wa.me/6285658202460" target="_blank" rel="noreferrer">
                  085658202460
                </a>.
              </p>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
