# 4. Laporan Progres Mingguan & Panduan Demonstrasi Klien

## A. Log Progres Pengerjaan Proyek (Pertemuan 10 – 16)

| Pertemuan | Fokus Pengembangan | Hasil yang Dicapai | Status |
| :--- | :--- | :--- | :--- |
| **Pertemuan 10** | Pemilihan Proyek & Analisis Kebutuhan | Mengunci pilihan Proyek 4 (Sistem Informasi Pengaduan & Layanan Pelanggan), pembentukan 5 peran tim, serta spesifikasi kebutuhan Civitas & Admin. | Selesai |
| **Pertemuan 11** | Perancangan UI/UX & Design System | Menyusun dokumen `DESIGN.md` (palet *Urban Slate Academic*), wireframe alur login, portal mahasiswa, dan dashboard admin. | Selesai |
| **Pertemuan 12** | Implementasi Struktur HTML & CSS/Bootstrap | Membangun 8 halaman antarmuka responsif (`index.html`, `lupa-kata-sandi.html`, `beranda-pengaduan.html`, `progres-aktif.html`, `riwayat-sebelumnya.html`, `dashboard-manajemen.html`, `antrean-prioritas.html`, `rekap-laporan.html`). | Selesai |
| **Pertemuan 13** | Perancangan Struktur JSON & Algoritma | Membuat skema `data/tiket.json` dan fungsi algoritma penentuan prioritas otomatis (`if/else`, `for`) serta kalkulasi target SLA. | Selesai |
| **Pertemuan 14** | Integrasi AJAX & Fitur CRUD Lengkap | Menghubungkan seluruh tampilan dengan `js/helpdesk-engine.js` menggunakan `fetch()` untuk fitur tampil, tambah, ubah status, hapus, cari, dan filter tanpa reload. | Selesai |
| **Pertemuan 15** | Pengujian Fungsional & Validasi Input | Menguji skenario input kosong, kata kunci darurat otomatis menjadi prioritas Tinggi, dan sinkronisasi data antarhalaman pada server lokal Laragon. | Selesai |
| **Pertemuan 16** | Finalisasi Dokumentasi & Presentasi Klien | Menyusun paket dokumentasi lengkap, perekaman video demonstrasi aplikasi, dan simulasi presentasi kepada klien. | Siap Demo |

---

## B. Skenario Demonstrasi & Naskah Video Demo
1. **Pembukaan & Latar Belakang (1 Menit):** Perkenalan anggota tim dan penjelasan masalah lambatnya penanganan keluhan manual di kampus.
2. **Demo Portal Civitas (`beranda-pengaduan.html`) (2 Menit):**
   - Ajukan keluhan dengan kata kunci darurat seperti *Koneksi WiFi lab terputus saat ujian*, lalu lacak tiketnya untuk melihat prioritas **Tinggi** dan target **2 jam**.
3. **Demo Portal Admin (2 Menit)**
   - Buka Dashboard untuk melihat ringkasan data contoh. Di Direktori, cari dan filter tiket berdasarkan kategori, prioritas, atau status.
   - Buka tiket di Antrean Prioritas, pilih status penanganan, lalu klik **Simulasikan Status** untuk melihat pratinjau.
4. **Penjelasan Kode AJAX, JSON & Algoritma (`js/helpdesk-engine.js`) (1 Menit):** Menunjukkan struktur `fetch('./data/tiket.json')`, percabangan `if/else`, dan perulangan `for/while` pada kode sumber.
