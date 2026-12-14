"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  TriangleAlert,
  LifeBuoy,
  Lock,
  LockOpen,
} from "lucide-react";
import {
  TICKET_CATEGORIES,
  STATUS_TIKET,
  createTicket,
  getTicket,
  kategoriLabel,
  listTickets,
  replyTicket,
  setTicketOpen,
  type Ticket,
  type TicketMessage,
} from "@/lib/support-service";
import { formatTanggal, isDemoMode } from "@/lib/common";

const inputCls =
  "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15";

function StatusBadge({ status }: { status: Ticket["status"] }) {
  const s = STATUS_TIKET[status];
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${s.className}`}>
      {s.label}
    </span>
  );
}

/** Pusat tiket dukungan — dipakai pelanggan (admin=false) dan Admin Panel (admin=true) */
export function TicketCenter({ admin }: { admin: boolean }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(!isDemoMode);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"aktif" | "semua">("aktif");
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      setTickets(await listTickets());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat tiket");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isDemoMode) load();
  }, [load]);

  const shown = tickets.filter((t) => filter === "semua" || t.status !== "closed");
  const perluBalasan = tickets.filter((t) => t.status === "open").length;

  if (isDemoMode) {
    return (
      <p className="rounded-2xl border border-line bg-white p-8 text-center text-sm text-copy">
        Tiket dukungan hanya aktif di produksi (butuh Supabase).
      </p>
    );
  }

  if (creating) {
    return (
      <NewTicketForm
        onCancel={() => setCreating(false)}
        onCreated={(t) => {
          setCreating(false);
          setSelected(t.id);
          load();
        }}
      />
    );
  }

  if (selected) {
    return (
      <TicketThread
        id={selected}
        admin={admin}
        onBack={() => {
          setSelected(null);
          load();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-full border border-line bg-white p-1 text-sm">
          {(["aktif", "semua"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-3.5 py-1.5 ${
                filter === f ? "bg-brand text-white" : "text-copy hover:text-ink"
              }`}
            >
              {f === "aktif" ? "Aktif" : "Semua"}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              load();
            }}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-surface"
          >
            <RefreshCw className="size-4" /> Muat Ulang
          </button>
          {!admin && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark"
            >
              <MessageSquarePlus className="size-4" /> Tiket Baru
            </button>
          )}
        </div>
      </div>

      {admin && perluBalasan > 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          {perluBalasan} tiket menunggu balasan admin.
        </p>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-red-500" />
          <p className="text-xs leading-5 text-red-700">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="grid place-items-center rounded-2xl border border-line bg-white py-20">
          <Loader2 className="size-6 animate-spin text-brand" />
        </div>
      ) : shown.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-line bg-white px-6 py-16 text-center">
          <LifeBuoy className="size-8 text-copy" />
          <p className="mt-3 text-sm text-copy">
            {admin ? "Belum ada tiket." : "Belum ada tiket. Ada kendala? Buat tiket baru, tim kami akan membalas."}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {shown.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelected(t.id)}
              className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-surface"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{t.subject}</p>
                <p className="mt-0.5 truncate text-xs text-copy">
                  {admin && t.customer ? `${t.customer} · ` : ""}
                  {kategoriLabel(t.category)} · diperbarui {formatTanggal(t.updated_at)}
                </p>
              </div>
              <StatusBadge status={t.status} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NewTicketForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (t: Ticket) => void;
}) {
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<string>(TICKET_CATEGORIES[0].value);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onCreated(await createTicket({ subject, category, body }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat tiket");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-white p-5">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-1.5 text-sm text-copy hover:text-ink"
      >
        <ArrowLeft className="size-4" /> Kembali
      </button>
      <h2 className="text-lg font-medium text-ink">Tiket baru</h2>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-copy">Judul</span>
        <input
          className={inputCls}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={150}
          placeholder="Contoh: VPS tidak bisa diakses SSH"
          required
        />
      </label>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-copy">Kategori</span>
        <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
          {TICKET_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-copy">Pesan</span>
        <textarea
          className={`${inputCls} min-h-40`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={5000}
          placeholder="Jelaskan kendalanya: nama server/layanan, apa yang sudah dicoba, pesan error…"
          required
        />
      </label>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Kirim Tiket
      </button>
    </form>
  );
}

function TicketThread({ id, admin, onBack }: { id: string; admin: boolean; onBack: () => void }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await getTicket(id);
      setTicket(data.ticket);
      setMessages(data.messages);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat tiket");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await replyTicket(id, reply);
      setReply("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim balasan");
    } finally {
      setBusy(false);
    }
  };

  const ubahStatus = async (open: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await setTicketOpen(id, open);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-copy hover:text-ink"
      >
        <ArrowLeft className="size-4" /> Semua tiket
      </button>

      {!ticket ? (
        error ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : (
          <div className="grid place-items-center rounded-2xl border border-line bg-white py-20">
            <Loader2 className="size-6 animate-spin text-brand" />
          </div>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-line bg-white p-5">
            <div className="min-w-0">
              <h2 className="text-lg font-medium text-ink">{ticket.subject}</h2>
              <p className="mt-1 text-xs text-copy">
                {admin && ticket.customer ? `${ticket.customer} · ` : ""}
                {kategoriLabel(ticket.category)} · dibuat {formatTanggal(ticket.created_at)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={ticket.status} />
              <button
                type="button"
                disabled={busy}
                onClick={() => ubahStatus(ticket.status === "closed")}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-medium text-ink hover:bg-surface disabled:opacity-60"
              >
                {ticket.status === "closed" ? (
                  <>
                    <LockOpen className="size-3.5" /> Buka lagi
                  </>
                ) : (
                  <>
                    <Lock className="size-3.5" /> Tutup tiket
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {messages.map((m) => {
              const mine = m.is_admin === admin;
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                      mine ? "bg-brand text-white" : "border border-line bg-white text-ink"
                    }`}
                  >
                    <p className={`mb-1 text-[11px] ${mine ? "text-white/75" : "text-copy"}`}>
                      {m.is_admin ? "Tim Jala Cloud" : admin ? "Pelanggan" : "Anda"} ·{" "}
                      {formatTanggal(m.created_at)}
                    </p>
                    <p className="whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {ticket.status !== "closed" && (
            <form onSubmit={kirim} className="space-y-2 rounded-2xl border border-line bg-white p-4">
              <textarea
                className={`${inputCls} min-h-28`}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                maxLength={5000}
                placeholder={admin ? "Tulis balasan untuk pelanggan…" : "Tulis balasan…"}
              />
              {error && <p className="text-xs text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={busy || !reply.trim()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Kirim
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
