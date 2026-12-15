
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info, x-test-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const adminClient = createClient(
  supabaseUrl,
  serviceKey,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  },
);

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

function randomHex(length: number) {
  const bytes = crypto.getRandomValues(
    new Uint8Array(length),
  );

  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);

  const hash = await crypto.subtle.digest(
    "SHA-256",
    bytes,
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
      const demoRateKey = await sha256("public-demo:submit-ticket");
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

    // Validate JSON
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

    const fields = [
      "email",
      "kategori",
      "judul",
      "deskripsi",
      "urgensi",
    ];

    if (
      !body ||
      fields.some(
        (field) => typeof body[field] !== "string",
      )
    ) {
      return response({
        success: false,
        message: "Data pengaduan belum lengkap.",
      }, 400);
    }

    // Normalize input
    const email = body.email.trim().toLowerCase();
    const kategori = body.kategori.trim().toLowerCase();
    const judul = body.judul.trim();
    const deskripsi = body.deskripsi.trim();
    const urgensi = body.urgensi.trim().toLowerCase();

    // Validate email
    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return response({
        success: false,
        message: "Format email tidak valid.",
      }, 400);
    }

    // Validate complaint
    if (
      judul.length < 5 ||
      judul.length > 160 ||
      deskripsi.length < 8 ||
      deskripsi.length > 2000
    ) {
      return response({
        success: false,
        message: "Judul atau deskripsi tidak valid.",
      }, 400);
    }

    if (!["high", "medium", "low"].includes(urgensi)) {
      return response({
        success: false,
        message: "Tingkat urgensi tidak valid.",
      }, 400);
    }

    if (
      ![
        "akademik",
        "fasilitas",
        "administrasi",
        "perpustakaan",
      ].includes(kategori)
    ) {
      return response({
        success: false,
        message: "Kategori tidak valid.",
      }, 400);
    }

    // Rate limit: separate namespace from login
    const rateKey = await sha256(
      "submit-ticket:" + email,
    );

    const { data: allowed, error: rateError } =
      await adminClient.rpc("check_login_attempt", {
        p_key: rateKey,
      });

    if (rateError) throw rateError;

    if (allowed !== true) {
      return response({
        success: false,
        code: "RATE_LIMITED",
        message: "Terlalu banyak percobaan pengajuan.",
      }, 429);
    }

    // Generate ticket and private tracking code
    for (let attempt = 0; attempt < 3; attempt++) {

      const kodeTiket = "UBS-" + randomHex(6);
      const kodePelacakan = randomHex(16);

      const tokenHash = await sha256(kodePelacakan);

      // Save ticket through database function
      const { data, error } = await adminClient.rpc(
        "create_ticket",
        {
          p_email: email,
          p_kategori: kategori,
          p_judul: judul,
          p_deskripsi: deskripsi,
          p_urgensi: urgensi,
          p_kode_tiket: kodeTiket,
          p_token_hash: tokenHash,
        },
      );

      if (error) {

        if (error.code === "P3001") {
          return response({
            success: false,
            code: "QUOTA_FULL",
            message:
              "Kuota 3 pengaduan aktif telah habis.",
          }, 409);
        }

        if (
          error.code === "P3002" ||
          error.code === "P3003"
        ) {
          return response({
            success: false,
            message: "Data pengaduan tidak valid.",
          }, 400);
        }

        // Retry random identifier collision
        if (error.code === "23505") {
          continue;
        }

        throw error;
      }

      // Return receipt to reporter
      return response({
        success: true,
        message: "Pengaduan berhasil diterima.",
        tiket: {
          ...data,
          email_pelapor: email,
          kode_pelacakan: kodePelacakan,
        },
      }, 201);

    }

    throw new Error("Ticket generation failed");

  } catch {

    console.error("submit-ticket: internal error");

    return response({
      success: false,
      message: "Terjadi kesalahan pada server.",
    }, 500);

  }
});
