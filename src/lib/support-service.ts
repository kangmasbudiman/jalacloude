import { apiFetch } from "@/lib/api-client";

import { TICKET_CATEGORIES } from "@/lib/support-categories";

export { TICKET_CATEGORIES };

export type TicketStatus = "open" | "answered" | "closed";

export type Ticket = {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
  /** nama/email pelanggan (hanya terisi untuk admin) */
  customer?: string | null;
};

export type TicketMessage = {
  id: string;
  is_admin: boolean;
  body: string;
  created_at: string;
};

export const STATUS_TIKET: Record<TicketStatus, { label: string; className: string }> = {
  open: { label: "Menunggu balasan", className: "bg-amber-50 text-amber-700" },
  answered: { label: "Dibalas", className: "bg-sky-50 text-sky-700" },
  closed: { label: "Ditutup", className: "bg-slate-100 text-slate-600" },
};

export function kategoriLabel(value: string): string {
  return TICKET_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export async function listTickets(): Promise<Ticket[]> {
  return (await apiFetch<{ tickets: Ticket[] }>("/api/support")).tickets;
}

export async function getTicket(id: string): Promise<{ ticket: Ticket; messages: TicketMessage[] }> {
  return apiFetch(`/api/support?id=${encodeURIComponent(id)}`);
}

export async function createTicket(input: {
  subject: string;
  category: string;
  body: string;
}): Promise<Ticket> {
  return (await apiFetch<{ ticket: Ticket }>("/api/support", { action: "create", ...input })).ticket;
}

export async function replyTicket(id: string, body: string): Promise<void> {
  await apiFetch("/api/support", { action: "reply", id, body });
}

export async function setTicketOpen(id: string, open: boolean): Promise<void> {
  await apiFetch("/api/support", { action: open ? "reopen" : "close", id });
}
