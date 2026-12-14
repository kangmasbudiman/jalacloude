"use client";

import { AdminShell } from "@/components/admin-nav";
import { TicketCenter } from "@/components/ticket-center";

export default function AdminTicketsPage() {
  return (
    <AdminShell title="Tiket Dukungan" description="Balas pertanyaan dan kendala pelanggan.">
      <TicketCenter admin />
    </AdminShell>
  );
}
