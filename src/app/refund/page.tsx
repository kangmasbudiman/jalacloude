import type { Metadata } from "next";
import { Header, ConfigNotice } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Kebijakan Refund — Jala Cloud",
  description: "Kebijakan pengembalian dana layanan Jala Cloud oleh CV JALA.",
};

export default function RefundPage() {
  return (
    <>
      <Header />
      <ConfigNotice />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8">
          <p className="text-sm font-medium text-brand">Kebijakan</p>
          <h1 className="mt-2 text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Kebijakan Refund
          </h1>
          <p className="mt-3 text-sm text-copy">Terakhir diperbarui: 6 April 2026</p>

          <div className="mt-10 space-y-8 text-sm leading-7 text-copy">
            <section>
              <h2 className="text-base font-semibold text-ink">1. Kapan dana bisa dikembalikan</h2>
              <p className="mt-2">Pengajuan refund dapat dipertimbangkan dalam kondisi berikut:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Pembayaran terpotong ganda untuk transaksi yang sama.</li>
                <li>Layanan tidak dapat diaktifkan karena kendala dari sisi kami setelah pembayaran dikonfirmasi.</li>
                <li>Terjadi kesalahan penagihan yang dapat diverifikasi oleh tim kami.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">2. Kapan dana tidak dapat dikembalikan</h2>
              <p className="mt-2">Refund umumnya tidak diberikan untuk:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Layanan yang sudah aktif dan digunakan sesuai pesanan.</li>
                <li>Kesalahan konfigurasi atau penggunaan oleh pelanggan di dalam server.</li>
                <li>Penghentian layanan akibat pelanggaran Syarat &amp; Ketentuan.</li>
                <li>Permintaan pembatalan setelah masa layanan berjalan, kecuali ada kesepakatan khusus.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">3. Batas waktu pengajuan</h2>
              <p className="mt-2">
                Pengajuan refund harus disampaikan maksimal <span className="font-medium text-ink">3 x 24 jam</span> setelah
                transaksi bermasalah atau setelah pembayaran dikonfirmasi (mana yang lebih dulu berlaku untuk kasus tersebut).
                Pengajuan di luar batas waktu dapat tidak diproses.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">4. Cara mengajukan</h2>
              <p className="mt-2">Kirim pengajuan refund melalui:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  WhatsApp:{" "}
                  <a className="text-brand hover:underline" href="https://wa.me/6285658202460" target="_blank" rel="noreferrer">
                    085658202460
                  </a>{" "}
                  (subjek: "Pengajuan Refund")
                </li>
              </ul>
              <p className="mt-2">Sertakan informasi berikut agar proses lebih cepat:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Email akun Google yang digunakan untuk login.</li>
                <li>Tanggal dan nominal transaksi.</li>
                <li>Bukti pembayaran.</li>
                <li>Alasan pengajuan refund.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">5. Lama proses</h2>
              <p className="mt-2">
                Pengajuan akan ditinjau terlebih dahulu. Jika disetujui, proses pengembalian
                dana dilakukan maksimal <span className="font-medium text-ink">7 hari kerja</span> sejak
                persetujuan diberikan. Waktu dana masuk ke rekening/metode pembayaran dapat
                berbeda tergantung penyedia pembayaran.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-ink">6. Kontak</h2>
              <p className="mt-2">
                Untuk pertanyaan terkait refund, hubungi kami lewat WhatsApp{" "}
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
