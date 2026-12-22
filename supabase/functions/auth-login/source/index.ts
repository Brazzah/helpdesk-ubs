// #BAGIAN_FILE - Autentikasi admin/petugas; validasi identitas, rate limit, dan profil.

import { createClient } from "npm:@supabase/supabase-js@2";

// #CORS - Atur izin header dan metode HTTP lintas origin.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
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

// #LOGIN_FAILED - Berikan pesan kegagalan login yang umum.
function loginFailed() {
  return response({
    success: false,
    message: "Identitas atau password tidak valid.",
  }, 401);
}

// #SHA256 - Hitung hash SHA-256 untuk kunci pembatasan atau verifikasi identitas.
async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);

  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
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
    return response({
      success: false,
      message: "Method tidak diizinkan.",
    }, 405);
  }

  try {

    let body;

    try {
      body = await req.json();
    } catch {
      return response({
        success: false,
        message: "Format JSON tidak valid.",
      }, 400);
    }

    if (
      typeof body?.identitas !== "string" ||
      typeof body?.password !== "string"
    ) {
      return response({
        success: false,
        message: "Identitas dan password wajib diisi.",
      }, 400);
    }

    const identitas = body.identitas.trim();
    const password = body.password;

    if (
      !identitas ||
      !password ||
      identitas.length > 254 ||
      password.length > 1024
    ) {
      return response({
        success: false,
        message: "Input login tidak valid.",
      }, 400);
    }

    let email = identitas.toLowerCase();
    let expectedId: string | null = null;
    let accountFound = true;

    // #RESOLVE_ID - Cari email akun dari identitas petugas atau admin.
    // Resolve Admin ID or Staff ID to email
    if (!identitas.includes("@")) {

      const { data: profile, error: profileError } =
        await adminClient
          .from("profiles")
          .select("id")
          .eq("identitas", identitas.toUpperCase())
          .maybeSingle();

      if (profileError) throw profileError;

      if (!profile) {
        accountFound = false;
      } else {

        const { data, error } =
          await adminClient.auth.admin.getUserById(
            profile.id,
          );

        if (error) throw error;

        if (!data.user?.email) {
          accountFound = false;
        } else {
          email = data.user.email.toLowerCase();
          expectedId = profile.id;
        }
      }
    }

    // #RATE_LIMIT - Batasi percobaan login melalui RPC check_login_attempt.
    // Rate limiting
    const rateKey = await sha256(
      "login:" + email,
    );

    const { data: allowed, error: rateError } =
      await adminClient.rpc("check_login_attempt", {
        p_key: rateKey,
      });

    if (rateError) throw rateError;

    if (allowed !== true) {
      return response({
        success: false,
        message:
          "Terlalu banyak percobaan login. Coba kembali beberapa menit lagi.",
      }, 429);
    }

    if (!accountFound) {
      return loginFailed();
    }

    // #SUPABASE_AUTH - Gunakan client autentikasi terpisah untuk verifikasi password.
    // Separate client for password authentication
    const authClient = createClient(
      supabaseUrl,
      anonKey,
      clientOptions,
    );

    const { data: authData, error: authError } =
      await authClient.auth.signInWithPassword({
        email,
        password,
      });

    if (authError?.status === 429) {
      return response({
        success: false,
        message: "Terlalu banyak percobaan login.",
      }, 429);
    }

    if (
      authError ||
      !authData.user ||
      !authData.session
    ) {
      return loginFailed();
    }

    if (
      expectedId &&
      authData.user.id !== expectedId
    ) {
      return loginFailed();
    }

    if (!authData.user.email_confirmed_at) {
      return loginFailed();
    }

    // #RBAC - Pastikan profil dan peran manajemen sah.
    // Verify management role
    const { data: profile, error: profileError } =
      await adminClient
        .from("profiles")
        .select("id, identitas, nama, role, aktif")
        .eq("id", authData.user.id)
        .maybeSingle();

    if (profileError) throw profileError;

    if (
      !profile ||
      !profile.aktif ||
      !["admin", "petugas"].includes(profile.role)
    ) {
      return loginFailed();
    }

    return response({
      success: true,
      message: "Login berhasil.",

      user: {
        id: profile.id,
        identitas: profile.identitas,
        nama: profile.nama,
        role: profile.role,
      },

      session: {
        access_token: authData.session.access_token,
        refresh_token: authData.session.refresh_token,
        expires_at: authData.session.expires_at,
        token_type: authData.session.token_type,
      },

      redirect: "dashboard-manajemen.html",
    });

  } catch {
    console.error("auth-login: internal error");

    return response({
      success: false,
      message: "Terjadi kesalahan pada server.",
    }, 500);
  }
});
