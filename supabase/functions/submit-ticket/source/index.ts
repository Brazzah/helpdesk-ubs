// #BAGIAN_FILE - API pengajuan Civitas: validasi, rate limit, generator identitas, penyimpanan, dan nota email. BACKUP FORMAT LAMA: file ZIP belum memuat patch v1.3; jangan deploy sebagai pengganti versi live.

import { createClient } from "npm:@supabase/supabase-js@2";

// #CORS - Atur izin header dan metode HTTP lintas origin.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info, x-test-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// #ENV - Baca konfigurasi server dari environment; jangan memublikasikan service role key.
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

// #GENERATOR_LAMA - Buat nilai acak heksadesimal menggunakan generator kriptografis.
function randomHex(length: number) {
  const bytes = crypto.getRandomValues(
    new Uint8Array(length),
  );

  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

// #SHA256 - Hitung hash SHA-256 untuk kunci pembatasan atau verifikasi identitas.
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
// #VALIDASI_JSON - Baca body dengan batas ukuran sebelum parsing JSON.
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

// Email is best-effort and runs only AFTER a ticket was committed.
// The Apps Script enforces the recipient allowlist and its daily budget.
type EmailStatus = "sent" | "not_enabled" | "not_allowed" | "not_sent" | "unconfirmed";

// #EMAIL_NOTA - Kirim nota setelah transaksi tiket berhasil; kegagalan email tidak membatalkan tiket.
async function sendReceiptEmail(ticket: Record<string, unknown>): Promise<EmailStatus> {
  if (Deno.env.get("EMAIL_RECEIPTS_ENABLED") !== "true") return "not_enabled";
  try {
    const url = new URL(Deno.env.get("EMAIL_SERVICE_URL") || "");
    const secret = Deno.env.get("EMAIL_SERVICE_KEY");
    if (!secret || url.origin !== "https://script.google.com" ||
        !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname) ||
        url.username || url.password || url.search || url.hash) {
      console.warn("submit-ticket: email configuration invalid");
      return "not_sent";
    }
    // One deadline for the POST and the ContentService response retrieval.
    // Never retry automatically: a timeout can occur AFTER MailApp sent mail.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      let result = await fetch(url.href, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...ticket, secret }),
        redirect: "manual",
        signal: controller.signal,
      });
      // Apps Script ContentService returns a one-time Google URL.
      // Follow only that host with a GET, never resend the secret or POST body.
      if ([301, 302, 303].includes(result.status)) {
        const location = result.headers.get("location");
        if (!location) return "unconfirmed";
        const next = new URL(location, url);
        if (next.origin !== "https://script.googleusercontent.com" ||
            next.username || next.password) return "unconfirmed";
        await result.body?.cancel().catch(() => {});
        result = await fetch(next.href, {
          method: "GET", redirect: "error", signal: controller.signal,
        });
      }
      if (!result.ok) return "unconfirmed";
      const outcome = await result.json();
      if (outcome?.success === true && outcome?.code === "EMAIL_SENT") return "sent";
      if (outcome?.success === false && outcome?.code === "RECIPIENT_NOT_ALLOWED") return "not_allowed";
      if (outcome?.success === false && ["UNAUTHORIZED", "INVALID_REQUEST", "INVALID_TICKET", "SERVICE_BUSY", "EMAIL_LIMIT_REACHED"].includes(outcome.code)) return "not_sent";
      return "unconfirmed";
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Do not log the email, tracking code, secret, URL, or upstream response.
    console.warn("submit-ticket: email result unavailable");
    return "unconfirmed";
  }
}

// #ENTRY_POINT - Titik masuk Edge Function; tangani OPTIONS dan POST.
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

    // #MODE_DEMO - Periksa mode demo publik atau akses pengujian.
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
      // #RATE_LIMIT_DEMO - Batasi anggaran permintaan bersama pada endpoint pengajuan demo.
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

    // #VALIDASI_JSON - Baca JSON dan pastikan tipe field sesuai.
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

    // #NORMALISASI - Rapikan email, kategori, judul, deskripsi dan urgensi.
    // Normalize input
    const email = body.email.trim().toLowerCase();
    const kategori = body.kategori.trim().toLowerCase();
    const judul = body.judul.trim();
    const deskripsi = body.deskripsi.trim();
    const urgensi = body.urgensi.trim().toLowerCase();

    // #VALIDASI_EMAIL - Periksa panjang dan format alamat email.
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

    // #VALIDASI_PENGADUAN - Periksa panjang judul/deskripsi, urgensi, dan kategori.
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

    // #RATE_LIMIT - Batasi percobaan pengajuan per email.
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

    // #GENERATOR_TIKET - Bentuk identitas dan kode pribadi sesuai versi generator pada file ini.
    // Generate ticket and private tracking code
    for (let attempt = 0; attempt < 3; attempt++) {

      const kodeTiket = "UBS-" + randomHex(6);
      const kodePelacakan = randomHex(16);

      // #HASH_KODE - Hash kode pelacakan sebelum menyimpannya ke database.
      const tokenHash = await sha256(kodePelacakan);

      // #CREATE_TICKET - Panggil fungsi database untuk membuat tiket secara transaksional.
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

      // Use the actual server-generated receipt, not client-supplied values.
      const emailStatus = await sendReceiptEmail({
        email,
        kode_tiket: kodeTiket,
        kode_pelacakan: kodePelacakan,
        kategori,
        prioritas: data?.prioritas,
        estimasi_jam: data?.estimasi_jam,
        kuota_tersedia: data?.kuota_tersedia,
      });
      console.info("submit-ticket: email status " + emailStatus);

      // Keep the existing frontend contract even if email is unavailable.
      return response({
        email_status: emailStatus,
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
