// #BAGIAN_FILE - Dashboard manajemen: statistik dan daftar pengaduan terbaru dari backend.
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  // #LABEL_STATUS - Pemetaan status dan prioritas ke bahasa antarmuka.
  const labels = { open: "Diterima", "in-progress": "Sedang Diproses", "waiting-confirmation": "Menunggu Konfirmasi", resolved: "Selesai" };
  const priorities = { high: "Tinggi", medium: "Sedang", low: "Rendah" };
  // #FORMAT_WAKTU - Format waktu pembaruan dan tanggal tiket.
  const formatDate = value => {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) && value ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(date) + " WIB" : "—";
  };
  // #STATISTIK - Hitung persentase dari jumlah tiket dan total.
  const percent = (count, total) => total > 0 ? Math.min(100, Math.max(0, count / total * 100)) : 0;
  const pctLabel = (count, total) => total ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(percent(count, total)) + "%" : "—";
  function el(tag, cls, value) {
    const node = document.createElement(tag);
    node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  }
  // #RENDER_DASHBOARD - Isi kartu metrik, distribusi status, SLA, dan pengaduan terbaru.
  function render(data) {
    const s = data?.statistik;
    const keys = ["total", "aktif", "resolved", "open", "in_progress", "waiting_confirmation", "high_aktif", "sla_terlampaui"];
    if (!s || keys.some(k => !Number.isSafeInteger(s[k]) || s[k] < 0) || !Array.isArray(data.items)) throw new Error("Format data dashboard tidak valid.");
    for (const key of ["total", "aktif", "resolved"]) {
      $("metric-" + key).textContent = s[key];
      $("metric-pct-" + key).textContent = pctLabel(s[key], s.total);
      $("metric-bar-" + key).style.width = percent(s[key], s.total) + "%";
    }
    $("metric-sub-aktif").textContent = `${s.open} Diterima · ${s.in_progress} Diproses · ${s.waiting_confirmation} Konfirmasi`;
    for (const key of keys.slice(2)) {
      const denominator = ["high_aktif", "sla_terlampaui"].includes(key) ? s.aktif : s.total;
      $("count-" + key).textContent = `${s[key]} tiket (${pctLabel(s[key], denominator)})`;
      $("bar-" + key).style.width = percent(s[key], denominator) + "%";
    }
    const rows = $("dashboard-recent");
    rows.replaceChildren();
    if (!data.items.length) rows.append(el("p", "p-space-md text-body-sm text-on-surface-variant", "Belum ada pengaduan."));
    for (const t of data.items.slice(0, 5)) {
      const row = el("div", "px-space-md py-space-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-surface-container-low/50 transition-colors");
      const left = el("div", "flex min-w-0 flex-col gap-1");
      const headline = el("div", "flex items-center gap-2 flex-wrap");
      headline.append(el("span", "font-mono font-semibold text-primary text-body-sm", t.kode_tiket), el("span", "font-semibold text-on-surface text-body-md", t.judul));
      left.append(headline, el("span", "text-body-sm text-on-surface-variant", `${t.nama_kategori || t.kategori || "—"} · Prioritas ${priorities[t.prioritas] || "—"} · SLA ${t.estimasi_jam ?? "—"} jam`));
      const right = el("div", "flex items-center gap-space-sm sm:shrink-0 flex-wrap");
      const label = labels[t.status] || "Tidak diketahui";
      const badge = el("span", "px-2 py-0.5 rounded text-[11px] font-semibold tracking-wider uppercase admin-ticket-badge", label);
      badge.dataset.badgeStatus = label;
      right.append(badge, el("span", "font-body-sm text-body-sm text-outline", formatDate(t.created_at)));
      row.append(left, right); rows.append(row);
    }
    const user = HelpdeskAPI.session()?.user;
    document.querySelectorAll("[data-admin-name]").forEach(n => n.textContent = user?.nama || "Pengguna Manajemen");
    document.querySelectorAll("[data-admin-unit]").forEach(n => n.textContent = `${user?.identitas || "—"} · ${user?.role === "admin" ? "Administrator" : "Petugas"}`);
    $("dashboard-status").textContent = "Data Supabase · Terakhir diperbarui: " + formatDate(new Date());
  }
  // #AUTH_EVENT - Render setelah sesi manajemen berhasil diverifikasi.
  document.addEventListener("ubs:dashboard-verified", event => {
    try { render(event.detail); }
    catch (error) { $("dashboard-status").textContent = error.message + " Klik Perbarui Data."; }
  });
  // #REFRESH - Ambil data terbaru tanpa reload halaman.
  $("dashboard-refresh").addEventListener("click", async () => {
    const button = $("dashboard-refresh");
    if (button.disabled) return;
    button.disabled = true;
    $("dashboard-status").textContent = "Memperbarui data...";
    try { render(await HelpdeskAPI.manage({ action: "list", sort: "newest", limit: 5 })); }
    catch (error) {
      if ([401, 403].includes(error.status) || !HelpdeskAPI.session()?.access_token) { HelpdeskAPI.logout(); return; }
      $("dashboard-status").textContent = "Gagal memperbarui data. Data sebelumnya (jika ada) belum diperbarui. Coba lagi.";
    } finally { button.disabled = false; }
  });
})();
