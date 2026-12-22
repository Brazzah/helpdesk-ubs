// #BAGIAN_FILE - API manajemen: autentikasi, daftar/detail, SLA, pembaruan, soft delete, dan email progres. BACKUP FORMAT LAMA: file ZIP belum memuat patch v1.3; jangan deploy sebagai pengganti versi live.

import { createClient } from "npm:@supabase/supabase-js@2";

// #CORS - Atur izin header dan metode HTTP lintas origin.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// #ENV - Baca konfigurasi server dari environment; jangan memublikasikan service role key.
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const clientOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
};

const adminClient = createClient(
  supabaseUrl,
  serviceKey,
  clientOptions,
);

const authClient = createClient(
  supabaseUrl,
  anonKey,
  clientOptions,
);

const storage = adminClient.storage.from(
  "lampiran-pengaduan",
);

// #RESPONS_JSON - Bentuk respons JSON dengan status HTTP dan header keamanan/cache.
function response(data: object, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function fail(message: string, status: number) {
  return response({
    success: false,
    message,
  }, status);
}

// #ERROR_DATABASE - Terjemahkan kesalahan database ke respons API.
function databaseError(error: any) {

  switch (error.code) {

    case "P3001":
      return fail(
        "Kuota pelapor penuh. Tiket tidak dapat dibuka kembali.",
        409,
      );

    case "P3002":
    case "P3003":
    case "22P02":
    case "22007":
    case "22008":
      return fail("Data atau filter tidak valid.", 400);

    case "P3007":
      return fail("Hak akses tidak mencukupi.", 403);

    case "P3008":
      return fail("Perubahan status tidak diizinkan.", 409);

    case "P3009":
      return fail("Pengaduan tidak ditemukan.", 404);

    case "P3010":
      return fail(
        "Hanya tiket selesai yang dapat dihapus.",
        409,
      );

    default:
      console.error("manage-tickets database error:", error.code);
      return fail("Terjadi kesalahan pada server.", 500);
  }
}

// Progress notifications are best-effort AFTER the database commits.
type ProgressResult = {
  status: "sent" | "not_sent" | "not_enabled" | "unconfirmed" | "not_required";
  code: string;
};

// #EMAIL_PROGRES - Panggil Apps Script setelah pembaruan tersimpan; tidak mengulang hasil ambigu.
async function sendProgressEmail(payload: Record<string, unknown>): Promise<ProgressResult> {
  // Share the existing email master switch; optional progress-only off switch.
  if (Deno.env.get("EMAIL_RECEIPTS_ENABLED") !== "true" ||
      Deno.env.get("EMAIL_PROGRESS_ENABLED") === "false") {
    return { status: "not_enabled", code: "EMAIL_DISABLED" };
  }
  let url: URL;
  const secret = Deno.env.get("EMAIL_SERVICE_KEY");
  try { url = new URL(Deno.env.get("EMAIL_SERVICE_URL") || ""); }
  catch { return { status: "not_sent", code: "EMAIL_CONFIG_INVALID" }; }
  if (!secret || url.origin !== "https://script.google.com" ||
      !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname) ||
      url.username || url.password || url.search || url.hash) {
    return { status: "not_sent", code: "EMAIL_CONFIG_INVALID" };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    let result = await fetch(url.href, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, secret }),
      redirect: "manual", signal: controller.signal,
    });
    // ContentService redirects to a Google-hosted response. Never forward the secret.
    if ([301, 302, 303].includes(result.status)) {
      const location = result.headers.get("location");
      if (!location) return { status: "unconfirmed", code: "EMAIL_REDIRECT_INVALID" };
      const next = new URL(location, url);
      if (next.origin !== "https://script.googleusercontent.com" ||
          next.username || next.password) {
        return { status: "unconfirmed", code: "EMAIL_REDIRECT_INVALID" };
      }
      await result.body?.cancel().catch(() => {});
      result = await fetch(next.href, {
        method: "GET", redirect: "error", signal: controller.signal,
      });
    }
    if (!result.ok) return { status: "unconfirmed", code: "EMAIL_HTTP_ERROR" };
    const outcome = await result.json();
    if (outcome?.success === true && ["EMAIL_SENT", "EMAIL_ALREADY_SENT"].includes(outcome.code)) {
      return { status: "sent", code: outcome.code };
    }
    if (outcome?.success === true && outcome.code === "EMAIL_NOT_REQUIRED") {
      return { status: "not_sent", code: "EMAIL_NOT_REQUIRED" };
    }
    if (outcome?.success === false && [
      "INVALID_REQUEST", "UNAUTHORIZED", "INVALID_TYPE", "INVALID_EMAIL",
      "RECIPIENT_NOT_ALLOWED", "INVALID_TICKET", "INVALID_PROGRESS",
      "SERVICE_BUSY", "EMAIL_LIMIT_REACHED", "EMAIL_COUNTER_INVALID",
    ].includes(outcome.code)) {
      return { status: "not_sent", code: outcome.code };
    }
    return { status: "unconfirmed", code: "EMAIL_DELIVERY_UNKNOWN" };
  } catch {
    // No automatic retry: an upstream timeout may occur after the email was sent.
    return { status: "unconfirmed", code: "EMAIL_DELIVERY_UNKNOWN" };
  } finally { clearTimeout(timer); }
}

// #AUDIT_EMAIL - Klaim event berdasarkan riwayat tersimpan dan catat hasil pengiriman.
async function notifyProgress(eventId: string | null): Promise<ProgressResult> {
  if (!eventId) return { status: "not_required", code: "EMAIL_NOT_REQUIRED" };
  let claimed = false;
  let outcome: ProgressResult = { status: "unconfirmed", code: "EMAIL_CLAIM_UNKNOWN" };
  try {
    const { data: payload, error } = await adminClient.rpc("claim_progress_email", {
      p_event_id: eventId,
    });
    if (error || !payload) return outcome;
    claimed = true;
    if (payload.type !== "progress" || payload.event_id !== eventId ||
        payload.tampil_ke_pelapor !== true) {
      outcome = { status: "not_sent", code: "EMAIL_PAYLOAD_INVALID" };
    } else {
      // Construct only from committed public history; do not send browser-supplied notes.
      outcome = await sendProgressEmail({
        type: "progress", event_id: payload.event_id, email: payload.email,
        kode_tiket: payload.kode_tiket, status_lama: payload.status_lama,
        status: payload.status, tampil_ke_pelapor: true, catatan: payload.catatan,
      });
    }
  } catch {
    outcome = { status: "unconfirmed", code: "EMAIL_DELIVERY_UNKNOWN" };
  }
  if (claimed) {
    try {
      const { data, error } = await adminClient.rpc("finish_progress_email", {
        p_event_id: eventId, p_status: outcome.status, p_code: outcome.code,
      });
      if (error || data !== true) {
        console.warn("manage-tickets: email audit result not saved");
        return { status: "unconfirmed", code: "EMAIL_AUDIT_UNCONFIRMED" };
      }
    } catch {
      console.warn("manage-tickets: email audit result unavailable");
      return { status: "unconfirmed", code: "EMAIL_AUDIT_UNCONFIRMED" };
    }
  }
  return outcome;
}

// #ENTRY_POINT - Titik masuk Edge Function; tangani OPTIONS dan POST.
Deno.serve(async (req) => {

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return fail("Method tidak diizinkan.", 405);
  }

  try {

    // #AUTH_TOKEN - Verifikasi bearer token melalui Supabase Auth.
    // 1. Verify user access token
    const authorization =
      req.headers.get("Authorization") || "";

    const match = authorization.match(
      /^Bearer\s+(\S+)$/i,
    );

    if (!match) {
      return fail("Login diperlukan.", 401);
    }

    const token = match[1];

    const {
      data: authData,
      error: authError,
    } = await authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return fail(
        "Session tidak valid atau telah kedaluwarsa.",
        401,
      );
    }

    if (!authData.user.email_confirmed_at) {
      return fail("Akun belum terkonfirmasi.", 403);
    }

    // #RBAC - Periksa profil aktif dengan role admin atau petugas.
    // 2. Verify management profile
    const { data: actor, error: profileError } =
      await adminClient
        .from("profiles")
        .select("id, identitas, nama, role, aktif")
        .eq("id", authData.user.id)
        .maybeSingle();

    if (profileError) throw profileError;

    if (
      !actor ||
      !actor.aktif ||
      !["admin", "petugas"].includes(actor.role)
    ) {
      return fail("Akses manajemen ditolak.", 403);
    }

    // #VALIDASI_JSON - Baca action dan data permintaan.
    // 3. Parse JSON body
    let body;

    try {
      body = await req.json();
    } catch {
      return fail("Format JSON tidak valid.", 400);
    }

    if (
      !body ||
      typeof body.action !== "string"
    ) {
      return fail("Action wajib diisi.", 400);
    }

    const action = body.action;

    // #SLA_OVERDUE - Ambil ringkasan tiket aktif yang melewati SLA.
    // SLA OVERDUE SUMMARY: Management only (authenticated above)
    if (action === "sla-overdue-summary") {

      const { data, error } = await adminClient.rpc(
        "get_sla_overdue_summary",
      );

      if (error) return databaseError(error);

      return response({
        success: true,
        summary: data,
      });
    }

    // #SLA_EARLY_WARNING - Ambil notifikasi mendekati tenggat dan terlambat melalui RPC.
    // SLA EARLY WARNING: Management only (authenticated above).
    if (action === "sla-notifications") {
      const limit = body.limit ?? 50;
      const offset = body.offset ?? 0;

      if (
        !Number.isInteger(limit) || limit < 1 || limit > 100 ||
        !Number.isInteger(offset) || offset < 0 || offset > 1000000
      ) {
        return fail("Pagination tidak valid.", 400);
      }

      const { data, error } = await adminClient.rpc(
        "get_sla_notifications",
        {
          p_actor_id: actor.id,
          p_limit: limit,
          p_offset: offset,
        },
      );

      if (error) return databaseError(error);

      return response({
        success: true,
        ...data,
      });
    }

    // #FILTER_FIFO - Daftar tiket, pencarian, filter, urutan, dan pagination.
    // 4. LIST: Search, filter, pagination
    if (action === "list" || action === "list-overdue") {

      const optionalFields = [
        "search",
        "status",
        "prioritas",
        "kategori",
        "dari",
        "sampai",
        "sort",
      ];

      for (const field of optionalFields) {

        if (
          body[field] != null &&
          typeof body[field] !== "string"
        ) {
          return fail("Format filter tidak valid.", 400);
        }
      }

      const limit = body.limit ?? 20;
      const offset = body.offset ?? 0;

      if (
        !Number.isInteger(limit) ||
        limit < 1 || limit > 100 ||
        !Number.isInteger(offset) ||
        offset < 0 || offset > 1000000
      ) {
        return fail("Pagination tidak valid.", 400);
      }

      const { data, error } = await adminClient.rpc(
        action === "list-overdue" ? "list_overdue_tickets" : "list_tickets",
        {
          p_actor_id: actor.id,
          p_search: body.search?.trim() || null,
          p_status: body.status || null,
          p_prioritas: body.prioritas || null,
          p_kategori: body.kategori || null,
          p_dari: body.dari || null,
          p_sampai: body.sampai || null,
          p_sort: body.sort ?? "newest",
          p_limit: limit,
          p_offset: offset,
        },
      );

      if (error) return databaseError(error);

      return response({
        success: true,
        ...data,
      });
    }

    // 5. Validate action
    if (
      !["detail", "update-status", "delete"]
        .includes(action)
    ) {
      return fail("Action tidak dikenali.", 400);
    }

    // #VALIDASI_NOMOR - Periksa format nomor tiket sebelum tindakan terhadap tiket.
    // 6. Validate ticket number
    const nomor =
      typeof body.nomor === "string"
        ? body.nomor.trim().toUpperCase()
        : "";

    if (!/^UBS-[0-9A-F]{12}$/.test(nomor)) {
      return fail("Nomor tiket tidak valid.", 400);
    }

    // #DETAIL_TIKET - Ambil detail dan riwayat; buat tautan foto sementara bila tersedia.
    // 7. DETAIL: Ticket, history, photos
    if (action === "detail") {

      const { data: ticket, error } =
        await adminClient.rpc(
          "get_ticket_detail",
          {
            p_actor_id: actor.id,
            p_kode_tiket: nomor,
          },
        );

      if (error) return databaseError(error);

      const attachments = [];

      for (const item of ticket.lampiran ?? []) {

        const {
          storage_path,
          ...metadata
        } = item;

        const { data, error } =
          await storage.createSignedUrl(
            storage_path,
            300,
          );

        attachments.push({
          ...metadata,
          url: error ? null : data?.signedUrl ?? null,
          tersedia: !error && Boolean(data?.signedUrl),
          expires_in: error || !data?.signedUrl
            ? null
            : 300,
        });

      }

      return response({
        success: true,
        tiket: {
          ...ticket,
          lampiran: attachments,
        },
      });
    }

    // #UPDATE_STATUS - Simpan status dan catatan melalui RPC; proses email setelah commit.
    // 8. UPDATE STATUS
    if (action === "update-status") {

      if (
        typeof body.status !== "string" ||
        (
          body.catatan != null &&
          typeof body.catatan !== "string"
        ) ||
        typeof body.tampil_ke_pelapor !== "boolean"
      ) {
        return fail("Data perubahan tidak valid.", 400);
      }

      const { data, error } =
        await adminClient.rpc(
          "update_ticket_status_with_notification",
          {
            p_actor_id: actor.id,
            p_kode_tiket: nomor,
            p_status_baru: body.status,
            p_catatan: body.catatan ?? null,
            p_tampil_ke_pelapor:
              body.tampil_ke_pelapor,
          },
        );

      if (error) return databaseError(error);

      // The ticket and audit event are committed. Email failure must not roll back
      // the update or make the browser think saving the ticket failed.
      const { notification_event_id, ...ticket } = data;
      let emailNotification: ProgressResult;
      try {
        emailNotification = await notifyProgress(notification_event_id ?? null);
      } catch {
        emailNotification = { status: "unconfirmed", code: "EMAIL_DELIVERY_UNKNOWN" };
      }
      return response({
        success: true,
        message: "Pengaduan berhasil diperbarui.",
        tiket: ticket,
        email_notification: emailNotification,
      });
    }

    // #SOFT_DELETE - Khusus admin; hapus secara logis melalui RPC dengan alasan.
    // 9. DELETE: Administrator only
    if (action === "delete") {

      if (actor.role !== "admin") {
        return fail(
          "Hanya administrator yang dapat menghapus tiket.",
          403,
        );
      }

      if (typeof body.alasan !== "string") {
        return fail("Alasan penghapusan wajib diisi.", 400);
      }

      const { data, error } =
        await adminClient.rpc(
          "soft_delete_ticket",
          {
            p_actor_id: actor.id,
            p_kode_tiket: nomor,
            p_alasan: body.alasan,
          },
        );

      if (error) return databaseError(error);

      return response({
        success: true,
        message: "Pengaduan berhasil dihapus.",
        tiket: data,
      });
    }

    return fail("Action tidak dikenali.", 400);

  } catch {

    console.error("manage-tickets: internal error");

    return fail(
      "Terjadi kesalahan pada server.",
      500,
    );
  }
});
