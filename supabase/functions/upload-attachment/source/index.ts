// #BAGIAN_FILE - API unggah foto: otorisasi tiket, rate limit, validasi berkas, Storage dan metadata. BACKUP FORMAT LAMA: file ZIP belum memuat patch v1.3; jangan deploy sebagai pengganti versi live.

import { createClient } from "npm:@supabase/supabase-js@2";

// #CORS - Atur izin header dan metode HTTP lintas origin.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info, x-test-key, x-ticket-code, x-tracking-code, x-file-name",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// #BATAS_FOTO - Batas ukuran foto 5 MiB.
const MAX_SIZE = 5 * 1024 * 1024;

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

// #SHA256 - Hitung hash SHA-256 untuk kunci pembatasan atau verifikasi identitas.
async function sha256(value: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );

  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Detect basic image signatures
// #SIGNATURE_FOTO - Periksa signature JPEG, PNG atau WebP dari isi berkas.
function detectImage(bytes: Uint8Array) {

  if (
    bytes.length >= 4 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return {
      mime: "image/jpeg",
      ext: "jpg",
    };
  }

  const pngSignature = [
    137, 80, 78, 71, 13, 10, 26, 10,
  ];

  if (
    bytes.length >= 8 &&
    pngSignature.every(
      (value, i) => bytes[i] === value,
    )
  ) {
    return {
      mime: "image/png",
      ext: "png",
    };
  }

  if (
    bytes.length >= 12 &&
    String.fromCharCode(
      ...bytes.slice(0, 4),
    ) === "RIFF" &&
    String.fromCharCode(
      ...bytes.slice(8, 12),
    ) === "WEBP"
  ) {
    return {
      mime: "image/webp",
      ext: "webp",
    };
  }

  return null;
}

// Read request body with a strict size limit
// #READ_FILE - Baca isi permintaan dengan batas ukuran.
async function readFile(req: Request) {

  const reader = req.body?.getReader();

  if (!reader) {
    return new Uint8Array(0);
  }

  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {

    const { done, value } = await reader.read();

    if (done) break;

    total += value.byteLength;

    if (total > MAX_SIZE) {
      await reader.cancel();
      return null;
    }

    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return bytes;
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
      // Shared endpoint budget for a small supervised classroom demo.
      // Bounds database work even when attackers vary email/ticket identifiers.
      const demoRateKey = await sha256("public-demo:upload-attachment");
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

    // #VALIDASI_KODE - Ambil dan validasi nomor/kode tiket dari header.
    // Read ticket credentials
    const kodeTiket = (
      req.headers.get("x-ticket-code") || ""
    ).trim().toUpperCase();

    const kodePelacakan = (
      req.headers.get("x-tracking-code") || ""
    ).trim().toUpperCase();

    if (
      !/^UBS-[0-9A-F]{12}$/.test(kodeTiket) ||
      !/^[0-9A-F]{32}$/.test(kodePelacakan)
    ) {
      return response({
        success: false,
        message: "Data akses tiket tidak valid.",
      }, 400);
    }

    let namaFile: string;

    try {
      namaFile = decodeURIComponent(
        req.headers.get("x-file-name") || "",
      ).trim();
    } catch {
      return response({
        success: false,
        message: "Nama file tidak valid.",
      }, 400);
    }

    if (
      !namaFile ||
      namaFile.length > 255 ||
      /[/\\\x00-\x1f\x7f]/.test(namaFile)
    ) {
      return response({
        success: false,
        message: "Nama file tidak valid.",
      }, 400);
    }

    const tokenHash = await sha256(kodePelacakan);

    // #OTORISASI_TIKET - Periksa hash, status dan hak unggah terhadap tiket.
    // Verify ticket access
    const { data: ticket, error: ticketError } =
      await adminClient
        .from("pengaduan")
        .select("id, status")
        .eq("kode_tiket", kodeTiket)
        .eq("tracking_token_hash", tokenHash)
        .is("deleted_at", null)
        .in("status", [
          "open",
          "in-progress",
          "waiting-confirmation",
        ])
        .maybeSingle();

    if (ticketError) throw ticketError;

    if (!ticket) {
      return response({
        success: false,
        message: "Akses tiket ditolak.",
      }, 403);
    }

    // #RATE_LIMIT - Batasi percobaan unggah.
    // Rate limit upload attempts
    const rateKey = await sha256(
      "upload-attachment:" + ticket.id,
    );

    const { data: allowed, error: rateError } =
      await adminClient.rpc("check_login_attempt", {
        p_key: rateKey,
      });

    if (rateError) throw rateError;

    if (allowed !== true) {
      return response({
        success: false,
        message: "Terlalu banyak percobaan upload.",
      }, 429);
    }

    // #SLOT_FOTO - Periksa ketersediaan slot lampiran.
    // Check existing attachments
    const { count, error: countError } =
      await adminClient
        .from("lampiran_tiket")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("pengaduan_id", ticket.id);

    if (countError) throw countError;

    if ((count ?? 0) >= 3) {
      return response({
        success: false,
        code: "ATTACHMENT_LIMIT_REACHED",
        message: "Maksimal tiga foto per pengaduan.",
      }, 409);
    }

    // #VALIDASI_UKURAN - Tolak foto melebihi batas sebelum membaca isinya.
    // Validate size before reading the file
    const contentLength = Number(
      req.headers.get("content-length") || "0",
    );

    if (contentLength > MAX_SIZE) {
      return response({
        success: false,
        message: "Ukuran foto maksimal 5 MB.",
      }, 413);
    }

    const bytes = await readFile(req);

    if (bytes === null) {
      return response({
        success: false,
        message: "Ukuran foto maksimal 5 MB.",
      }, 413);
    }

    if (bytes.length === 0) {
      return response({
        success: false,
        message: "File tidak boleh kosong.",
      }, 400);
    }

    // #VALIDASI_MIME - Bandingkan signature isi foto dengan MIME type.
    // Verify image signature and MIME type
    const image = detectImage(bytes);

    const declaredMime = (
      req.headers.get("content-type") || ""
    ).split(";")[0].trim().toLowerCase();

    if (!image || image.mime !== declaredMime) {
      return response({
        success: false,
        message: "Format foto tidak valid.",
      }, 415);
    }

    // #STORAGE_PATH - Bentuk jalur penyimpanan privat.
    // Generate private storage path
    const randomName = crypto.randomUUID()
      .replaceAll("-", "");

    const storagePath =
      `${ticket.id}/${randomName}.${image.ext}`;

    // #UPLOAD_FOTO - Unggah foto ke bucket privat.
    // Upload to private storage
    const { error: uploadError } =
      await storage.upload(
        storagePath,
        bytes.buffer,
        {
          contentType: image.mime,
          upsert: false,
          cacheControl: "0",
        },
      );

    if (uploadError) throw uploadError;

    // #REGISTER_FOTO - Simpan metadata dan slot; tangani kegagalan registrasi.
    // Register attachment metadata
    const { data: attachment, error: registerError } =
      await adminClient.rpc("register_attachment", {
        p_kode_tiket: kodeTiket,
        p_token_hash: tokenHash,
        p_nama_file: namaFile,
        p_storage_path: storagePath,
        p_mime_type: image.mime,
        p_ukuran_byte: bytes.byteLength,
      });

    if (registerError) {

      // Clean up after definitive database rejection
      if (
        ["P3004", "P3005", "P3006", "23505"]
          .includes(registerError.code)
      ) {

        const { error: cleanupError } =
          await storage.remove([storagePath]);

        if (cleanupError) {
          console.error(
            "Attachment cleanup required:",
            storagePath,
          );
        }

      } else {

        // Unknown outcome: preserve file for reconciliation
        console.error(
          "Attachment reconciliation required:",
          storagePath,
        );
      }

      if (registerError.code === "P3004") {
        return response({
          success: false,
          message: "Akses tiket ditolak.",
        }, 403);
      }

      if (registerError.code === "P3005") {
        return response({
          success: false,
          message: "Maksimal tiga foto per pengaduan.",
        }, 409);
      }

      if (registerError.code === "P3006") {
        return response({
          success: false,
          message: "Data lampiran tidak valid.",
        }, 400);
      }

      throw registerError;
    }

    return response({
      success: true,
      message: "Foto berhasil diunggah.",
      lampiran: attachment,
    }, 201);

  } catch {

    console.error("upload-attachment: internal error");

    return response({
      success: false,
      message: "Terjadi kesalahan pada server.",
    }, 500);

  }
});
