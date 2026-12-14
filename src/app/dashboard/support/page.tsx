"use client";

import { LifeBuoy } from "lucide-react";
import { TicketCenter } from "@/components/ticket-center";

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-medium tracking-tight text-ink">
          <LifeBuoy className="size-6 text-brand" /> Dukungan
        </h1>
        <p className="mt-1 text-sm text-copy">
          Butuh bantuan? Buat tiket, tim Jala Cloud akan membalas di sini.
        </p>
      </div>
      <TicketCenter admin={false} />
    </div>
  );
}
