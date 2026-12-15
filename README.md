# Helpdesk UBS B - Integrasi 09 (Final Edition untuk demo kuliah)

## Menjalankan

1. Hentikan server versi 07/08 bila masih berjalan. Ekstrak ZIP ke folder baru dan buka folder yang berisi `index.html` di VS Code.
2. Isi `publishableKey` di `js/supabase-config.js` dengan Publishable Key project Helpdesk UBS. URL sudah disiapkan. Jangan masukkan secret backend, service-role key, password, kode pelacakan atau signed URL ke repository.
3. Pastikan ketiga Edge Function versi Backend Demo Tanpa CAPTCHA sudah dideploy, dan audit akses tabel, RLS, Storage dan pendaftaran publik sudah sesuai. Simpan `SUBMIT_TEST_KEY` di Supabase selama transisi.
4. Untuk uji yang diawasi, ubah secret `CIVITAS_PUBLIC_DEMO` ke `true`. Ini membuka ketiga endpoint civitas ke internet, termasuk bila frontend masih berjalan lokal. Hanya gunakan data fiktif. Set kembali ke `false` segera setelah selesai uji/demo.
5. Klik kanan `index.html` > Open with Live Server. Contoh: http://127.0.0.1:5500/index.html. Portal manajemen: http://127.0.0.1:5500/login-admin.html (sesuaikan port aktual). Tidak perlu server relay, Node.js, npm install, CAPTCHA, atau kunci pengujian pada browser. Internet diperlukan untuk Supabase.
6. Buat tiket dummy dan simpan bukti PNG secara pribadi. Cek pelacakan, lampiran, dashboard, filter, catatan publik/internal, penyelesaian dan kuota. Gunakan akun petugas dan admin yang sudah tersedia. Jangan tampilkan kode pelacakan, password, token sesi, atau signed URL dalam screenshot.

## Arsitektur aktif

Browser -> Supabase Edge Functions via Fetch API (AJAX). `js/civitas-api.js` mengirim JSON untuk `submit-ticket` dan `track-ticket`, serta body biner untuk `upload-attachment`, dengan publishable key. `js/helpdesk-api.js` menggunakan `auth-login` dan `manage-tickets` dengan bearer token untuk manajemen. Database PostgreSQL mengelola kuota, prioritas, SLA, FIFO, riwayat dan soft delete. Storage private untuk foto; signed URL lima menit. Halaman aktif tidak menggunakan data JSON demo atau localStorage tiket lama. `data/tiket.json` dan `js/helpdesk-engine.js` adalah arsip pembelajaran, bukan sumber data aktif. CSS yang sudah dibangun menggunakan Tailwind dan CSS khusus, bukan Bootstrap. Jika syarat dosen mewajibkan Bootstrap, perlu diselaraskan sebelum pengumpulan.

## Batasan demo

- Endpoint civitas saat mode demo true dapat dipanggil siapa pun. Rate limit bersama 8 request per 5 menit per endpoint (ditambah batas asli) dapat membuat pengguna lain harus menunggu. CORS bukan autentikasi; email pelapor belum diverifikasi. Bukan layanan kampus resmi.
- Tidak ada CAPTCHA, SMTP, atau pengiriman nota email otomatis. Bukti PNG tersedia. Tidak ada retry foto setelah tiket terbit. Jangan mengulang pengajuan ketika hasil jaringan tidak pasti tanpa memeriksa database.
- Sesi manajemen di sessionStorage, belum ada refresh token otomatis atau pencabutan token di server saat logout. Login kembali bila kedaluwarsa.
- Aset CSS dan font sudah tersedia. Node/npm hanya diperlukan bila mengubah build CSS (`npm ci`, `npm run build:css`) atau menjalankan tes mock (`node scripts/test-direct-api.cjs`).
- Dokumen lama di docs dan DESIGN.md merupakan arsip perancangan; belum diselaraskan sepenuhnya dengan implementasi final. Deployment GitHub dan dokumentasi akhir belum dilakukan.

## Pemeriksaan lokal

Jalankan `node scripts/test-direct-api.cjs` (Node 18+). Tes memakai mock fetch, tidak membuat tiket sungguhan. Verifikasi browser/Supabase asli tetap diperlukan.
