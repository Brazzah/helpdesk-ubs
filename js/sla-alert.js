// #BAGIAN_FILE - Peringatan SLA terlampaui saat login manajemen.
(() => {
  "use strict";
  const key = "helpdesk_ubs_sla_login_pending";
  const $ = id => document.getElementById(id);
  const modal = $("sla-alert");
  let checking = false;
  const close = () => modal.close();
  $("sla-close").addEventListener("click", close);
  $("sla-later").addEventListener("click", close);
  // #SLA_OVERDUE - Ambil ringkasan tiket aktif terlambat dan tampilkan dialog jika perlu.
  async function check() {
    if (checking || sessionStorage.getItem(key) !== "1") return;
    checking = true;
    try {
      const { summary } = await HelpdeskAPI.manage({action:"sla-overdue-summary"});
      const keys = ["total", "high", "medium", "low"];
      if (!summary || keys.some(k => !Number.isSafeInteger(summary[k]) || summary[k] < 0) || summary.total !== summary.high + summary.medium + summary.low) throw new Error("Ringkasan SLA tidak valid.");
      for (const k of keys) $("sla-" + k).textContent = summary[k];
      if (summary.total > 0 && !modal.open) modal.showModal();
      sessionStorage.removeItem(key);
      $("sla-alert-status").textContent = "";
    } catch (e) {
      if (e.status === 401 || e.status === 403 || !HelpdeskAPI.session()?.access_token) { HelpdeskAPI.logout(); return; }
      $("sla-alert-status").textContent = "Peringatan SLA belum dapat diperiksa. Klik Perbarui Data untuk mencoba lagi.";
    } finally { checking = false; }
  }
  // #AUTH_EVENT - Jalankan pemeriksaan setelah sesi diverifikasi.
  document.addEventListener("ubs:management-verified", check);
  $("dashboard-refresh").addEventListener("click", check);
})();
