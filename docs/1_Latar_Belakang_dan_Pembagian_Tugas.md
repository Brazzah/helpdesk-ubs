# 1. Dokumen Deskripsi Proyek, Latar Belakang Masalah & Pembagian Tugas Tim
**Proyek Pilihan:** Nomor 4 — Sistem Informasi Pengaduan dan Layanan Pelanggan (**HelpDesk UBS**)  
**Mata Kuliah:** Pemrograman Web 1  

---

## A. Latar Belakang Masalah
Proses penanganan keluhan akademik, fasilitas kampus, jaringan IT, dan administrasi keuangan pada lingkungan kampus sering kali masih dilakukan secara manual melalui pesan singkat atau loket tatap muka. Hal ini menimbulkan beberapa kendala operasional:
1. **Tidak adanya pencatatan terpusat**, sehingga keluhan mahasiswa maupun dosen berisiko terlewat atau lambat ditindaklanjuti.
2. **Penentuan prioritas yang subjektif**, di mana keluhan kritis (seperti gangguan server ujian atau jaringan laboratorium terputus) tercampur dengan permintaan administratif biasa.
3. **Minimnya transparansi progres**, membuat pelapor tidak mengetahui estimasi waktu penyelesaian (SLA) maupun status terkini tiketnya.

## B. Solusi yang Ditawarkan
Aplikasi web **HelpDesk UBS** hadir sebagai pusat layanan terpadu (*single point of contact*) berbasis web dinamis dengan dua antarmuka utama:
- **Portal Civitas (Mahasiswa & Dosen):** Pengajuan tiket keluhan dengan validasi otomatis, pemantauan progres aktif, serta arsip riwayat penyelesaian.
- **Portal Administrator & Unit Layanan:** Dashboard manajemen antrean dengan operasi CRUD penuh, pencarian & filter multi-parameter secara real-time menggunakan **AJAX & JSON**, antrean prioritas darurat SLA, serta rekapitulasi laporan audit.

---

## C. Pembagian Tugas Anggota Kelompok (5 Orang)

| No | Peran dalam Tim | Tanggung Jawab Utama | Artefak / Luaran |
| :--- | :--- | :--- | :--- |
| 1 | **Project Manager (PM)** | Mengatur jadwal pengerjaan 6 minggu (Pertemuan 10–16), mengoordinasikan laporan progres mingguan, dan menyusun skenario demonstrasi klien. | Laporan Progres Mingguan, Slide Presentasi & Video Demo |
| 2 | **System Analyst** | Menganalisis kebutuhan pengguna (Civitas & Admin), menyusun alur kerja tiket, aturan SLA, serta merancang struktur data JSON. | Dokumen Latar Belakang, Flowchart Algoritma & Skema `data/tiket.json` |
| 3 | **UI/UX Designer** | Merancang sistem desain (*Urban Slate Academic*), tata letak responsif, tipografi, dan konsistensi komponen antarhalaman. | `DESIGN.md`, Prototipe 8 Layar Antarmuka |
| 4 | **Frontend Developer** | Mengimplementasikan struktur HTML5, styling CSS + Bootstrap 5, interaktivitas modal/tabel, serta integrasi antarmuka dengan engine AJAX. | 8 Halaman HTML, `css/style.css` |
| 5 | **Backend / Logic Developer** | Mengembangkan logika algoritma penentuan prioritas (`if/else`), perulangan pencarian (`for/while`), validasi form, dan operasi CRUD JSON. | `js/helpdesk-engine.js`, Dokumentasi AJAX & JSON |
