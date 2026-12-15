
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info, x-test-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const adminClient = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  },
);

const storage = adminClient.storage.from(
  "lampiran-pengaduan",
);

const SIGNED_URL_DURATION = 300;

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

async function sha256(value: string) {

  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );

  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Bound JSON size before decoding. Handles requests without Content-Length.
const MAX_JSON_BYTES = 16 * 1024;
async function readJson(req: Request): Promise<any> {
  if (Number(req.headers.get("content-length") || "0") > MAX_JSON_BYTES) {
    throw new RangeError("body-too-large");
  }
  const reader = req.body?.getReader();
  if (!reader) throw new SyntaxError("missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_JSON_BYTES) {
        await reader.cancel().catch(() => {});
        throw new RangeError("body-too-large");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text);
  } finally {
    reader.releaseLock();
  }
}

Deno.serve(async (req: Request) => {

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return response({
      success: false,
      message: "Method tidak diizinkan.",
    }, 405);
  }

  try {

    // Demo mode is disabled by default. Keep development access during migration.
    const publicDemo = Deno.env.get("CIVITAS_PUBLIC_DEMO") === "true";
    if (!publicDemo) {
      const testKey = Deno.env.get("SUBMIT_TEST_KEY");
      if (!testKey) {
        return response({ success: false, message: "API belum dikonfigurasi." }, 503);
      }
      if (req.headers.get("x-test-key") !== testKey) {
        return response({ success: false, message: "Akses pengujian ditolak." }, 403);
      }
    } else {
      // Shared endpoint budget for a small supervised classroom demo.
      // Bounds database work even when attackers vary email/ticket identifiers.
      const demoRateKey = await sha256("public-demo:track-ticket");
      const { data: demoAllowed, error: demoError } =
        await adminClient.rpc("check_login_attempt", { p_key: demoRateKey });
      if (demoError) throw demoError;
      if (demoAllowed !== true) {
        return response({
          success: false,
          code: "DEMO_RATE_LIMITED",
          message: "Batas permintaan demo tercapai. Coba lagi beberapa menit.",
        }, 429);
      }
    }

    // Parse request
    let body;

    try {
      body = await readJson(req);
    } catch (err) {
      if (err instanceof RangeError) {
        return response({ success: false, message: "Ukuran data terlalu besar." }, 413);
      }
      return response({
        success: false,
        message: "Format JSON tidak valid.",
      }, 400);
    }

    if (
      typeof body?.nomor !== "string" ||
      typeof body?.kode !== "string"
    ) {
      return response({
        success: false,
        message:
          "Nomor tiket dan kode pelacakan wajib diisi.",
      }, 400);
    }

    const nomor = body.nomor.trim().toUpperCase();
    const kode = body.kode.trim().toUpperCase();

    // Validate credentials format
    if (
      !/^UBS-[0-9A-F]{12}$/.test(nomor) ||
      !/^[0-9A-F]{32}$/.test(kode)
    ) {
      return response({
        success: false,
        message: "Format akses tiket tidak valid.",
      }, 400);
    }

    // Rate limiting
    const rateKey = await sha256(
      "track-ticket:" + nomor,
    );

    const { data: allowed, error: rateError } =
      await adminClient.rpc("check_login_attempt", {
        p_key: rateKey,
      });

    if (rateError) throw rateError;

    if (allowed !== true) {
      return response({
        success: false,
        message: "Terlalu banyak percobaan pelacakan.",
      }, 429);
    }

    // Hash private tracking code
    const tokenHash = await sha256(kode);

    // Retrieve authorized ticket
    const { data: ticket, error: ticketError } =
      await adminClient.rpc("track_ticket", {
        p_kode_tiket: nomor,
        p_token_hash: tokenHash,
      });

    if (ticketError) throw ticketError;

    if (!ticket) {
      return response({
        success: false,
        message:
          "Nomor tiket atau kode pelacakan tidak valid.",
      }, 404);
    }

    // Generate temporary signed URLs
    const attachments = [];

    for (const item of ticket.lampiran ?? []) {

      const {
        storage_path,
        ...metadata
      } = item;

      const { data, error } =
        await storage.createSignedUrl(
          storage_path,
          SIGNED_URL_DURATION,
        );

      if (error || !data?.signedUrl) {

        attachments.push({
          ...metadata,
          url: null,
          tersedia: false,
        });

        continue;
      }

      attachments.push({
        ...metadata,
        url: data.signedUrl,
        tersedia: true,
        expires_in: SIGNED_URL_DURATION,
      });

    }

    // Calculate SLA deadline
    const deadline = new Date(
      new Date(ticket.created_at).getTime()
      + ticket.estimasi_jam * 60 * 60 * 1000,
    );

    const comparisonTime =
      ticket.status === "resolved"
        ? new Date(ticket.resolved_at).getTime()
        : Date.now();

    const slaOverdue =
      comparisonTime > deadline.getTime();

    return response({
      success: true,
      message: "Pengaduan berhasil ditemukan.",

      tiket: {
        ...ticket,

        lampiran: attachments,

        sla_deadline: deadline.toISOString(),

        sla_terlampaui: slaOverdue,
      },
    });

  } catch {

    console.error("track-ticket: internal error");

    return response({
      success: false,
      message: "Terjadi kesalahan pada server.",
    }, 500);

  }
});
