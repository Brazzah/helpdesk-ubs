// #BAGIAN_FILE - Layanan Google Apps Script: nota awal dan pembaruan status melalui MailApp. BACKUP FORMAT LAMA: validator belum mendukung v1.3.
// HelpDesk UBS v1.1 - Receipt + progress notifications.
// Keep existing Script Properties: EMAIL_SERVICE_KEY, EMAIL_ALLOW_ALL,
// ALLOWED_RECIPIENTS, EMAIL_DATE, EMAIL_COUNT. No secrets in source.
// #KUOTA_EMAIL - Batas internal 80 percobaan per hari, bersama untuk nota awal dan email progres.
const DAILY_EMAIL_LIMIT = 80;
const PORTAL_URL = 'https://helpdesk-ubs.vercel.app/';
// #LABEL_STATUS - Pemetaan status dan kategori untuk isi email.
const STATUS_LABEL = {
  open: 'Diterima',
  'in-progress': 'Sedang Diproses',
  'waiting-confirmation': 'Menunggu Konfirmasi',
  resolved: 'Selesai'
};
const CATEGORY_LABEL = {
  akademik: 'Akademik & SIAKAD',
  fasilitas: 'Fasilitas & IT Kampus',
  administrasi: 'Administrasi & Keuangan',
  perpustakaan: 'Layanan Perpustakaan'
};
// #ANTI_DUPLIKAT - Kunci event sementara untuk mengurangi risiko pengiriman berulang.
const EVENT_PREFIX = 'PROGRESS_EVENT_';
const EVENT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
function result(success, code) { return jsonResponse({success, code}); }
function own(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
// #ESCAPE_HTML - Lindungi template HTML dari karakter khusus pada teks catatan.
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);
}
// #ENTRY_POINT - Terima POST dari backend dan validasi request serta secret.
function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty('EMAIL_SERVICE_KEY');
    if (!e || !e.postData || e.postData.length > 16384) {
      return result(false, 'INVALID_REQUEST');
    }
    let data;
    try { data = JSON.parse(e.postData.contents); }
    catch (_) { return result(false, 'INVALID_REQUEST'); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return result(false, 'INVALID_REQUEST');
    }
    if (!secret || data.secret !== secret) return result(false, 'UNAUTHORIZED');
    // No type in the existing submit-ticket payload means receipt.
    const type = data.type === undefined ? 'receipt' : data.type;
    if (!['receipt', 'progress'].includes(type)) return result(false, 'INVALID_TYPE');
    if (type === 'receipt' && e.postData.length > 4096) return result(false, 'INVALID_REQUEST');
    // #VALIDASI_PENERIMA - Normalisasi email dan periksa allowlist jika mode publik tidak aktif.
    const email = String(data.email || '').trim().toLowerCase();
    const allowAll = props.getProperty('EMAIL_ALLOW_ALL') === 'true';
    const allowed = (props.getProperty('ALLOWED_RECIPIENTS') || '')
      .split(',').map(v => v.trim().toLowerCase());
    if (email.length > 254 || !/^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) {
      return result(false, 'INVALID_EMAIL');
    }
    if (!allowAll && !allowed.includes(email)) return result(false, 'RECIPIENT_NOT_ALLOWED');
    // #VALIDASI_NOMOR - Periksa format nomor tiket sebelum menyiapkan email.
    const nomor = String(data.kode_tiket || '');
    if (!/^UBS-[0-9A-F]{12}$/.test(nomor)) return result(false, 'INVALID_TICKET');
    let mail, eventKey = null;
    // #EMAIL_NOTA - Susun nota awal dengan nomor dan kode pelacakan pribadi.
    if (type === 'receipt') {
      const kode = String(data.kode_pelacakan || '');
      const prioritas = data.prioritas;
      const sla = Number(data.estimasi_jam);
      const kuota = Number(data.kuota_tersedia);
      if (!/^[0-9A-F]{32}$/.test(kode) || !own(CATEGORY_LABEL, data.kategori) ||
          !['high','medium','low'].includes(prioritas) || ![2,12,24].includes(sla) ||
          ![0,1,2,3].includes(kuota)) return result(false, 'INVALID_TICKET');
      mail = {
        to: email, subject: 'Bukti Pengaduan - ' + nomor, name: 'Helpdesk UBS - Demo',
        body: 'Pengaduan Anda telah diterima.\n\nNomor tiket: ' + nomor +
          '\nKode pelacakan: ' + kode + '\nPrioritas: ' + prioritas +
          '\nTarget SLA: ' + sla + ' jam\nSisa kuota: ' + kuota + '/3\n\nLacak di ' + PORTAL_URL,
        htmlBody: buatNota(nomor, kode, CATEGORY_LABEL[data.kategori], prioritas, sla, kuota)
      };
    } else {
      // #EMAIL_PROGRES - Gunakan data riwayat dari backend; jangan sertakan kode pribadi atau catatan internal.
      // Only trusted backend may create this payload from committed ticket history.
      // Never send raw tracking code, email supplied by the browser, or internal notes.
      const eventId = String(data.event_id || '').toLowerCase();
      const status = data.status;
      const previous = data.status_lama;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(eventId) ||
          !own(STATUS_LABEL, status) || !own(STATUS_LABEL, previous) ||
          typeof data.tampil_ke_pelapor !== 'boolean' ||
          (data.catatan != null && typeof data.catatan !== 'string') ||
          (typeof data.catatan === 'string' && data.catatan.length > 2000)) {
        return result(false, 'INVALID_PROGRESS');
      }
      const note = data.tampil_ke_pelapor === true ? String(data.catatan || '').trim() : '';
      if (status === previous && !note) return result(true, 'EMAIL_NOT_REQUIRED');
      eventKey = EVENT_PREFIX + eventId;
      const statusText = STATUS_LABEL[status];
      const previousText = STATUS_LABEL[previous];
      const message = status === 'resolved'
        ? 'Pengaduan Anda telah diselesaikan.'
        : previous === 'resolved' && status === 'in-progress'
          ? 'Pengaduan Anda dibuka kembali untuk penanganan lanjutan.'
          : 'Pengaduan Anda mendapatkan pembaruan dari petugas layanan kampus.';
      mail = {
        to: email,
        subject: (status === 'resolved' ? 'Pengaduan Selesai - ' : 'Pembaruan Pengaduan - ') + nomor,
        name: 'Helpdesk UBS - Demo',
        body: message + '\n\nNomor tiket: ' + nomor + '\nStatus sebelumnya: ' + previousText +
          '\nStatus terbaru: ' + statusText + (note ? '\nCatatan petugas: ' + note : '') +
          '\n\nLacak di ' + PORTAL_URL + '\nGunakan nomor tiket dan kode pelacakan dari nota awal.',
        htmlBody: buatPembaruan(nomor, previousText, statusText, note, message)
      };
    }
    // #LOCK_EMAIL - Cegah persaingan pembaruan counter dan status event.
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) return result(false, 'SERVICE_BUSY');
    try {
      const now = new Date();
      const today = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyy-MM-dd');
      const savedDate = props.getProperty('EMAIL_DATE');
      // #RESET_KUOTA - Hitung percobaan pada tanggal WIB yang berjalan; hari baru mulai dari nol.
      const sent = savedDate === today ? Number(props.getProperty('EMAIL_COUNT') || 0) : 0;
      if (!Number.isSafeInteger(sent) || sent < 0) return result(false, 'EMAIL_COUNTER_INVALID');
      // Bound the temporary event store. Permanent dedup belongs in the database.
      if (props.getProperty('PROGRESS_PRUNE_DATE') !== today) {
        const all = props.getProperties();
        Object.keys(all).filter(k => k.indexOf(EVENT_PREFIX) === 0).forEach(k => {
          const ts = Number(all[k].split(':')[1]);
          if (Number.isFinite(ts) && now.getTime() - ts > EVENT_TTL_MS) props.deleteProperty(k);
        });
        props.setProperty('PROGRESS_PRUNE_DATE', today);
      }
      if (eventKey) {
        const old = props.getProperty(eventKey);
        if (old && old.indexOf('sent:') === 0) return result(true, 'EMAIL_ALREADY_SENT');
        if (old) return result(false, 'EMAIL_DELIVERY_UNKNOWN');
      }
      // #KUOTA_EMAIL - Periksa batas internal dan sisa kuota MailApp.
      if (sent >= DAILY_EMAIL_LIMIT || MailApp.getRemainingDailyQuota() < 1) {
        return result(false, 'EMAIL_LIMIT_REACHED');
      }
      // #RESERVASI_EMAIL - Catat percobaan sebelum mengirim agar pembatasan tetap berlaku.
      const reservation = {EMAIL_DATE: today, EMAIL_COUNT: String(sent + 1)};
      if (eventKey) reservation[eventKey] = 'reserved:' + now.getTime();
      props.setProperties(reservation);
      // Count attempts, not only successes. Do not automatically retry an ambiguous send.
      // #MAILAPP - Kirim email dan kembalikan hasil layanan.
      try { MailApp.sendEmail(mail); }
      catch (_) { return result(false, eventKey ? 'EMAIL_DELIVERY_UNKNOWN' : 'EMAIL_SERVICE_ERROR'); }
      if (eventKey) {
        try { props.setProperty(eventKey, 'sent:' + now.getTime()); }
        catch (_) { return result(false, 'EMAIL_DELIVERY_UNKNOWN'); }
      }
      return result(true, 'EMAIL_SENT');
    } finally { lock.releaseLock(); }
  } catch (_) { return result(false, 'EMAIL_SERVICE_ERROR'); }
}

// #TEMPLATE_EMAIL - Kerangka visual email HelpDesk UBS.
function emailLayout(heading, content) {
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #ddd;border-radius:12px;overflow:hidden;background:#fff;">
    <div style="background:#5e5651;color:white;padding:28px;text-align:center;">
      <h2 style="margin:0;">HelpDesk UBS</h2><p>Universitas Bani Saleh</p><b>${heading}</b>
    </div><div style="padding:25px;color:#333;">${content}
    <div style="text-align:center;margin:25px 0;"><a href="${PORTAL_URL}" style="background:#5e5651;color:white;padding:14px 24px;border-radius:8px;text-decoration:none;display:inline-block;">Lacak Pengaduan</a></div>
    <p style="font-size:13px;color:#666;">Simpan nomor tiket dan kode pelacakan dari nota awal. Jangan membagikan kode pribadi. Jika Anda tidak membuat pengaduan ini, abaikan email tersebut.</p></div>
    <div style="background:#f5f5f5;padding:18px;text-align:center;font-size:12px;">Helpdesk Universitas Bani Saleh<br>Demonstrasi Project Pemrograman Web</div></div>`;
}
function row(label, value) {
  return `<tr><td style="padding:10px;">${escapeHtml(label)}</td><td><b>${escapeHtml(value)}</b></td></tr>`;
}
// #TEMPLATE_NOTA - Template HTML bukti penerimaan.
function buatNota(nomor, kode, kategori, prioritas, sla, kuota) {
  return emailLayout('BUKTI PENERIMAAN PENGADUAN', `<h3 style="color:#15803d;">Pengaduan Berhasil Diterima</h3>
    <p>Halo Civitas UBS,</p><p>Pengaduan Anda telah diterima oleh sistem.</p>
    <div style="background:#f5f5f5;padding:20px;border-radius:8px;"><p>Nomor Tiket</p><h2>${escapeHtml(nomor)}</h2><p>Kode Pelacakan Pribadi</p><b style="font-family:monospace;overflow-wrap:anywhere;">${escapeHtml(kode)}</b></div>
    <table style="width:100%;margin-top:20px;border-collapse:collapse;">${row('Kategori',kategori)}${row('Prioritas',prioritas.toUpperCase())}${row('Target SLA',sla+' jam')}${row('Status','Diterima')}${row('Sisa Kuota',kuota+'/3')}</table>`);
}
// #TEMPLATE_PROGRES - Template HTML perubahan status dan catatan publik.
function buatPembaruan(nomor, previous, status, note, message) {
  const noteHtml = note ? `<div style="background:#f5f5f5;padding:16px;margin-top:18px;border-radius:8px;overflow-wrap:anywhere;"><b>Catatan Petugas</b><p>${escapeHtml(note).replace(/\r\n|\r|\n/g,'<br>')}</p></div>` : '';
  return emailLayout('PEMBARUAN PENGADUAN', `<h3 style="color:${status === 'Selesai' ? '#15803d' : '#5e5651'};">${escapeHtml(status)}</h3><p>Halo Civitas UBS,</p><p>${escapeHtml(message)}</p>
    <div style="background:#f5f5f5;padding:20px;border-radius:8px;"><p>Nomor Tiket</p><h2>${escapeHtml(nomor)}</h2></div>
    <table style="width:100%;margin-top:20px;border-collapse:collapse;">${row('Status Sebelumnya',previous)}${row('Status Terbaru',status)}</table>${noteHtml}`);
}
