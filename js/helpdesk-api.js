// #BAGIAN_FILE - API manajemen: sesi, login, permintaan dengan bearer token, dan logout.
(() => {
  "use strict";
  // #SESSION - Kunci penyimpanan sesi manajemen di sessionStorage.
  const KEY = "helpdesk_ubs_b_management_session";
  // #READ_SESSION - Baca sesi manajemen yang tersimpan.
  function session() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); }
    catch { return null; }
  }
  const SLA_KEY = "helpdesk_ubs_sla_login_pending";
  // #CLEAR_SESSION - Hapus sesi dan state notifikasi saat keluar.
  function clear() { sessionStorage.removeItem(KEY); sessionStorage.removeItem(SLA_KEY); sessionStorage.removeItem("helpdesk_ubs_sla_seen_v12"); }
  // #AJAX - Kirim JSON ke Edge Function; token digunakan untuk permintaan terautentikasi.
  async function request(endpoint, payload, token) {
    const c = window.HELPDESK_CONFIG;
    if (!c || !c.publishableKey.startsWith("sb_publishable_")) {
      throw new Error("Isi Publishable Key di js/supabase-config.js terlebih dahulu.");
    }
    const headers = { apikey: c.publishableKey, "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const r = await fetch(c.url + "/functions/v1/" + endpoint, {
      method: "POST", headers, body: JSON.stringify(payload), cache: "no-store"
    });
    const data = await r.json().catch(() => null);
    if (!r.ok || data?.success !== true) {
      const e = new Error(data?.message || "Permintaan gagal (HTTP " + r.status + ").");
      e.status = r.status;
      throw e;
    }
    return data;
  }
  // #LOGIN - Verifikasi identitas melalui backend dan simpan sesi dari hasil autentikasi.
  async function login(identitas, password) {
    clear();
    const data = await request("auth-login", { identitas, password });
    if (!data.session?.access_token || !["admin", "petugas"].includes(data.user?.role)) {
      throw new Error("Sesi manajemen tidak valid.");
    }
    sessionStorage.setItem(KEY, JSON.stringify({
      access_token: data.session.access_token,
      user: { identitas: data.user.identitas, nama: data.user.nama, role: data.user.role }
    }));
    sessionStorage.setItem(SLA_KEY, "1");
    return data.user;
  }
  // #MANAGEMENT_API - Kirim action manajemen dengan token akses.
  async function manage(payload) {
    const s = session();
    if (!s?.access_token) throw new Error("Login diperlukan.");
    try { return await request("manage-tickets", payload, s.access_token); }
    catch (e) { if (e.status === 401) clear(); throw e; }
  }
  // #LOGOUT - Hapus sesi dan kembali ke halaman login.
  function logout() { clear(); location.replace("login-admin.html"); }
  window.HelpdeskAPI = Object.freeze({ login, manage, session, logout, clear });
})();
