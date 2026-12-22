// #BAGIAN_FILE - Penjaga akses halaman manajemen; keputusan otorisasi utama berada pada backend.
(() => {
  "use strict";
  // #AUTH_GUARD - Periksa sesi melalui API sebelum membuka isi halaman.
  async function verify() {
    document.documentElement.classList.add("ubs-auth-pending");
    try {
      if (!HelpdeskAPI.session()?.access_token) throw new Error("Login diperlukan.");
      const dashboard = Boolean(document.getElementById("dashboard-status"));
      // #VERIFIKASI_SERVER - Minta data awal untuk memastikan sesi diakui server.
      const data = await HelpdeskAPI.manage({ action: "list", limit: dashboard ? 5 : 1, sort: "newest" });
      if (dashboard) document.dispatchEvent(new CustomEvent("ubs:dashboard-verified", { detail: data }));
      document.documentElement.classList.remove("ubs-auth-pending");
      document.dispatchEvent(new CustomEvent("ubs:management-verified"));
    } catch {
      HelpdeskAPI.clear();
      location.replace("login-admin.html");
    }
  }
  // #INIT - Jalankan verifikasi saat halaman dibuka.
  document.addEventListener("DOMContentLoaded", verify, { once: true });
  window.addEventListener("pageshow", e => { if (e.persisted) verify(); });
})();
