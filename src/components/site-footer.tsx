import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm text-copy sm:px-8 md:grid-cols-3">
        <div>
          <p className="font-medium text-ink">CV JALA – Jala Cloud</p>
          <p className="mt-2 leading-relaxed">
            Layanan cloud VPS untuk kebutuhan website dan aplikasi.
          </p>
          <p className="mt-3 leading-relaxed">Alamat: [alamat usaha]</p>
        </div>
        <div>
          <p className="font-medium text-ink">Kontak</p>
          <ul className="mt-3 space-y-2">
            <li>
              WhatsApp:{" "}
              <a className="text-brand hover:underline" href="https://wa.me/6280000000000">
                [nomor WhatsApp]
              </a>
            </li>
            <li>
              Email:{" "}
              <a className="text-brand hover:underline" href="mailto:halo@jalacloud.id">
                [email]
              </a>
            </li>
            <li>
              Instagram:{" "}
              <a
                className="text-brand hover:underline"
                href="https://instagram.com/jalacloud"
                target="_blank"
                rel="noreferrer"
              >
                [link Instagram]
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
        © 2026 CV JALA — Jala Cloud. Seluruh hak cipta dilindungi.
      </div>
    </footer>
  );
}
