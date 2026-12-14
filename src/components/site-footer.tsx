import { JalaLogo } from "@/components/jala-logo";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm text-copy sm:px-8 md:grid-cols-3">
        <div>
          <JalaLogo markClassName="h-7 w-auto" textClassName="text-lg" />
          <p className="mt-2 leading-relaxed">
            Layanan cloud VPS untuk kebutuhan website dan aplikasi.
          </p>
          <p className="mt-3 leading-relaxed">Alamat kantor: Bekasi</p>
        </div>
        <div>
          <p className="font-medium text-ink">Kontak</p>
          <ul className="mt-3 space-y-2">
            <li>
              WhatsApp:{" "}
              <a className="text-brand hover:underline" href="https://wa.me/6285658202460" target="_blank" rel="noreferrer">
                085658202460
              </a>
            </li>
          </ul>
        </div>
        <div>
          <p className="font-medium text-ink">Kebijakan</p>
          <ul className="mt-3 space-y-2">
            <li>
              <Link className="hover:text-ink hover:underline" href="/syarat-ketentuan">
                Syarat &amp; Ketentuan
              </Link>
            </li>
            <li>
              <Link className="hover:text-ink hover:underline" href="/kebijakan-privasi">
                Kebijakan Privasi
              </Link>
            </li>
            <li>
              <Link className="hover:text-ink hover:underline" href="/refund">
                Kebijakan Refund
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line px-5 py-4 text-center text-xs text-copy">
        © 2026 Jala Cloud. Seluruh hak cipta dilindungi.
      </div>
    </footer>
  );
}
