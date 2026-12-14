import { apiFetch } from "@/lib/api-client";

export type ServiceOrderStatus = "pending" | "active" | "cancelled";

export type ServiceOrder = {
  id: string;
  user_id: string;
  category: string;
  product: string;
  price: number;
  label: string;
  notes: string | null;
  status: ServiceOrderStatus;
  access_info: string | null;
  next_due_at: string | null;
  created_at: string;
  updated_at: string;
  /** nama/email pelanggan (hanya untuk admin) */
  customer?: string | null;
};

export const STATUS_PESANAN: Record<ServiceOrderStatus, { label: string; className: string }> = {
  pending: { label: "Diproses", className: "bg-amber-50 text-amber-700" },
  active: { label: "Aktif", className: "bg-emerald-50 text-emerald-700" },
  cancelled: { label: "Dibatalkan", className: "bg-slate-100 text-slate-600" },
};

export async function listServiceOrders(): Promise<ServiceOrder[]> {
  return (await apiFetch<{ orders: ServiceOrder[] }>("/api/services")).orders;
}

export async function orderService(input: {
  category: string;
  product: string;
  label: string;
  fields: Record<string, string>;
}): Promise<ServiceOrder> {
  return (await apiFetch<{ order: ServiceOrder }>("/api/services", { action: "order", ...input })).order;
}

export async function renewService(id: string): Promise<void> {
  await apiFetch("/api/services", { action: "renew", id });
}

export async function adminActivateService(id: string, accessInfo: string, onlyUpdate = false): Promise<void> {
  await apiFetch("/api/services", {
    action: onlyUpdate ? "update_access" : "activate",
    id,
    access_info: accessInfo,
  });
}

export async function adminCancelService(id: string, refund: boolean): Promise<void> {
  await apiFetch("/api/services", { action: "cancel", id, refund });
}
