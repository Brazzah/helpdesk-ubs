# Panduan tag kode HelpDesk UBS

Komentar bahasa Indonesia untuk memudahkan review dan presentasi. Cari tag dengan Ctrl+Shift+F di VS Code. `#BAGIAN_FILE` menjelaskan tanggung jawab setiap file. Komentar tidak mengubah aturan program.

| Tag | Lokasi utama | Fungsi |
|---|---|---|
| `#CREATE_TICKET` | js/pengaduan.js, js/civitas-api.js, submit-ticket, migration 008 | Pengajuan dan penyimpanan tiket |
| `#TRACK_TICKET` | js/pelacakan.js, js/civitas-api.js, track-ticket, migration 011 | Pelacakan dengan nomor dan kode pribadi |
| `#AJAX`, `#JSON` | js/civitas-api.js, js/helpdesk-api.js | Fetch API, request dan response JSON tanpa reload |
| `#RATE_LIMIT`, `#RATE_LIMIT_DEMO` | auth-login, submit-ticket, track-ticket, upload-attachment | Pembatasan percobaan |
| `#SHA256`, `#HASH_KODE` | Edge Functions | Hash kunci pembatasan atau kode pribadi |
| `#RBAC`, `#AUTH_GUARD` | manage-tickets, auth-login, js/management-guard.js | Otorisasi role dan verifikasi sesi |
| `#PRIORITAS`, `#FIFO`, `#FILTER_FIFO` | migration 007/013, js/queue-live.js | Prioritas otomatis dan antrean |
| `#KUOTA` | migration 006 | Alokasi slot tiket aktif |
| `#UPLOAD_FOTO`, `#SIGNED_URL` | photo-upload.js, upload-attachment, track-ticket | Unggah dan tautan foto privat |
| `#SLA_OVERDUE`, `#SLA_EARLY_WARNING` | migration 016/018, manage-tickets, sla-alert.js | Peringatan keterlambatan dan mendekati tenggat |
| `#POLLING`, `#TOAST_SLA`, `#DROPDOWN_SLA` | js/sla-notifications.js | Cek berkala dan pusat notifikasi |
| `#UPDATE_STATUS`, `#SOFT_DELETE` | js/ticket-actions.js, manage-tickets, migration 012/014 | Penanganan, catatan, penghapusan logis |
| `#EMAIL_PROGRES`, `#EMAIL_NOTA`, `#KUOTA_EMAIL` | email-service/Kode.gs, Edge Functions | Pengiriman email dan batas percobaan |
| `#AUDIT_EMAIL` | migration 017, manage-tickets | Pencatatan hasil email |
| `#BUKTI_PNG` | js/bukti-tiket.js, pengaduan.js, pelacakan.js | Unduhan nota |
| `#SEQUENCE`, `#CREATE_TICKET_V13` | migration 019 dalam patch backup v1.3 terpisah | Nomor tiket global baru |

## Catatan versi (hasil inspeksi ZIP asli)

- Frontend `js/civitas-api.js` sudah menerima nomor dan kode format lama dan v1.3.
- Empat backup Edge Function (`submit-ticket`, `track-ticket`, `upload-attachment`, `manage-tickets`) dan `email-service/Kode.gs` masih berisi generator/validator format lama. Migration 019 belum terdapat di repository yang diunggah. Jangan deploy ulang backup lama ke Supabase/Apps Script.
- Backup v1.3 terpisah berisi kode dari Step 2, Step 3, Step 5, dan Migration 019 yang sudah diberikan sebelumnya. Bandingkan dengan kode live jika ada edit manual setelah pemasangan. Migration 019 hanya disimpan sebagai backup; tidak dijalankan ulang.
- `helpdesk-engine.js`, `tiket-demo.js`, dan `turnstile-form.js` merupakan modul lama yang tidak dirujuk langsung oleh HTML pada ZIP ini. Jangan menganggapnya jalur live.
- File migration 003/004/005/015 berisi query pemeriksaan, bukan definisi schema/fungsi lengkap. Jangan menganggap seluruh backup database dapat membangun sistem dari nol. Ekspor schema aktual jika diperlukan.
- CSS `tailwind-*.css` adalah hasil build; tidak diubah. JSON, font, gambar, aset, package manifest, konfigurasi deployment, dan dokumentasi historis tidak diubah.

## Pemasangan

Ekstrak patch ke folder repository yang ada, pertahankan struktur direktori. Review diff di GitHub/VS Code. Ini hanya perubahan komentar dan penambahan panduan. Tidak perlu menjalankan SQL atau deploy ulang Edge Functions/Apps Script. Apabila hendak menyelaraskan backup versi v1.3, gunakan patch sinkronisasi terpisah setelah membandingkan sumber live.
