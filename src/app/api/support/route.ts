import { serviceClient, userFromRequest } from "@/lib/server/wallet-admin";
import { TICKET_CATEGORIES } from "@/lib/support-categories";

/**
 * Tiket dukungan. Header: Authorization: Bearer <access_token Supabase>
 *
 *   GET  /api/support            → daftar tiket (admin: semua + email pelanggan)
 *   GET  /api/support?id=<uuid>  → satu tiket + percakapan
 *   POST { action: "create", subject, category, body }
 *   POST { action: "reply", id, body }      (admin → status "answered", client → "open")
 *   POST { action: "close" | "reopen", id }
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY = 5000;

type Ctx = {
  admin: NonNullable<ReturnType<typeof serviceClient>>;
  userId: string;
  isAdmin: boolean;
};

async function context(request: Request): Promise<Ctx | Response> {
  const admin = serviceClient();
  if (!admin) {
    return Response.json({ error: "Konfigurasi Supabase server belum lengkap." }, { status: 500 });
  }
  const user = await userFromRequest(request);
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  const { data } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return { admin, userId: user.id, isAdmin: data?.role === "admin" };
}

async function emailsOf(ctx: Ctx, ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data } = await ctx.admin
    .from("profiles")
    .select("id, email, full_name")
    .in("id", [...new Set(ids)]);
  return Object.fromEntries(
    (data ?? []).map((p) => [p.id, String(p.full_name || p.email || "Pelanggan")]),
  );
}

/** Tiket yang boleh diakses pemanggil (miliknya, atau semua bila admin) */
async function ticketFor(ctx: Ctx, id: string) {
  if (!UUID.test(id)) return null;
  const { data } = await ctx.admin.from("support_tickets").select("*").eq("id", id).maybeSingle();
  if (!data || (!ctx.isAdmin && data.user_id !== ctx.userId)) return null;
  return data;
}

export async function GET(request: Request) {
  const ctx = await context(request);
  if (ctx instanceof Response) return ctx;
  const id = new URL(request.url).searchParams.get("id");

  if (id) {
    const ticket = await ticketFor(ctx, id);
    if (!ticket) return Response.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
    const { data: messages, error } = await ctx.admin
      .from("support_messages")
      .select("id, is_admin, body, created_at")
      .eq("ticket_id", id)
      .order("created_at", { ascending: true });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    const names = ctx.isAdmin ? await emailsOf(ctx, [ticket.user_id]) : {};
    return Response.json({
      ticket: { ...ticket, customer: names[ticket.user_id] ?? null },
      messages: messages ?? [],
    });
  }

  let query = ctx.admin
    .from("support_tickets")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (!ctx.isAdmin) query = query.eq("user_id", ctx.userId);
  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const names = ctx.isAdmin ? await emailsOf(ctx, (data ?? []).map((t) => t.user_id)) : {};
  return Response.json({
    tickets: (data ?? []).map((t) => ({ ...t, customer: names[t.user_id] ?? null })),
  });
}

export async function POST(request: Request) {
  const ctx = await context(request);
  if (ctx instanceof Response) return ctx;
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    id?: string;
    subject?: string;
    category?: string;
    body?: string;
  };
  const text = String(body.body ?? "").trim();
  const now = new Date().toISOString();

  if (body.action === "create") {
    const subject = String(body.subject ?? "").trim();
    const category = String(body.category ?? "");
    if (subject.length < 3 || subject.length > 150) {
      return Response.json({ error: "Judul tiket 3–150 karakter." }, { status: 400 });
    }
    if (!TICKET_CATEGORIES.some((c) => c.value === category)) {
      return Response.json({ error: "Kategori tidak dikenal." }, { status: 400 });
    }
    if (text.length < 5 || text.length > MAX_BODY) {
      return Response.json({ error: `Isi pesan 5–${MAX_BODY} karakter.` }, { status: 400 });
    }
    // Batasi spam: maksimal 5 tiket terbuka per pelanggan
    const { count } = await ctx.admin
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.userId)
      .neq("status", "closed");
    if ((count ?? 0) >= 5) {
      return Response.json(
        { error: "Anda masih punya 5 tiket terbuka. Tutup salah satunya dulu." },
        { status: 429 },
      );
    }
    const { data: ticket, error } = await ctx.admin
      .from("support_tickets")
      .insert({ user_id: ctx.userId, subject, category, status: "open" })
      .select()
      .single();
    if (error || !ticket) {
      return Response.json({ error: error?.message ?? "Gagal membuat tiket." }, { status: 500 });
    }
    const { error: msgError } = await ctx.admin.from("support_messages").insert({
      ticket_id: ticket.id,
      author_id: ctx.userId,
      is_admin: false,
      body: text,
    });
    if (msgError) {
      await ctx.admin.from("support_tickets").delete().eq("id", ticket.id);
      return Response.json({ error: msgError.message }, { status: 500 });
    }
    return Response.json({ ticket });
  }

  const ticket = await ticketFor(ctx, String(body.id ?? ""));
  if (!ticket) return Response.json({ error: "Tiket tidak ditemukan." }, { status: 404 });

  if (body.action === "reply") {
    if (text.length < 1 || text.length > MAX_BODY) {
      return Response.json({ error: `Isi pesan 1–${MAX_BODY} karakter.` }, { status: 400 });
    }
    const { error } = await ctx.admin.from("support_messages").insert({
      ticket_id: ticket.id,
      author_id: ctx.userId,
      is_admin: ctx.isAdmin,
      body: text,
    });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    await ctx.admin
      .from("support_tickets")
      .update({ status: ctx.isAdmin ? "answered" : "open", updated_at: now })
      .eq("id", ticket.id);
    return Response.json({ ok: true });
  }

  if (body.action === "close" || body.action === "reopen") {
    const { error } = await ctx.admin
      .from("support_tickets")
      .update({ status: body.action === "close" ? "closed" : "open", updated_at: now })
      .eq("id", ticket.id);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Aksi tidak dikenal." }, { status: 400 });
}
