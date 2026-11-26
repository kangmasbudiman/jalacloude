import type { InvoiceStatus } from "@/lib/invoice-service";

const STATUS: Record<InvoiceStatus, { label: string; cls: string }> = {
  paid: {
    label: "Lunas",
    cls: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  sent: {
    label: "Menunggu",
    cls: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  void: {
    label: "Void",
    cls: "bg-slate-100 text-slate-500 ring-slate-200",
  },
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const s = STATUS[status] ?? STATUS.sent;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${s.cls}`}
    >
      {s.label}
    </span>
  );
}
