"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";

const TABS = [
  { href: "/dashboard/admin", label: "Client & Invoice" },
  { href: "/dashboard/admin/layanan", label: "Pesanan Layanan" },
  { href: "/dashboard/admin/tiket", label: "Tiket Dukungan" },
];

/** Tab navigasi antar halaman Admin Panel */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap gap-1 rounded-full border border-line bg-white p-1 text-sm">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`rounded-full px-3.5 py-1.5 ${
            pathname === t.href ? "bg-brand text-white" : "text-copy hover:text-ink"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

/** Kerangka halaman admin: cek role + judul + tab */
export function AdminShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { isAdmin, loading } = useAuth();
  if (loading) {
    return (
      <div className="grid place-items-center rounded-2xl border border-line bg-white py-20">
        <Loader2 className="size-6 animate-spin text-brand" />
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="grid place-items-center rounded-2xl border border-line bg-white py-24 text-center">
        <ShieldCheck className="size-10 text-copy" />
        <h1 className="mt-4 text-xl font-medium text-ink">Khusus Admin</h1>
        <p className="mt-1 max-w-sm text-sm text-copy">
          Halaman ini hanya bisa diakses akun dengan role admin.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-medium tracking-tight text-ink">
            <ShieldCheck className="size-6 text-brand" /> {title}
          </h1>
          <p className="mt-1 text-sm text-copy">{description}</p>
        </div>
        <AdminNav />
      </div>
      {children}
    </div>
  );
}
