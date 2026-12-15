# 3. Dokumentasi Penerapan AJAX & JSON

## A. Arsitektur Pertukaran Data Asinkron
`js/helpdesk-engine.js` memuat contoh pembacaan `data/tiket.json` melalui Fetch API dan operasi CRUD untuk pembelajaran. Demo antarmuka memakai data contoh admin dan penyimpanan lokal untuk pengajuan civitas.

## B. Struktur Skema JSON (`data/tiket.json`)
```json
{
  "meta": {
    "aplikasi": "HelpDesk UBS - Sistem Informasi Pengaduan dan Layanan Pelanggan",
    "versi": "2.0-AJAX",
    "semester_aktif": "2024/2025 Genap"
  },
  "tiket": [
    {
      "id": "UBS-2025-0891",
      "short_id": "UBS-001",
      "tanggal": "24 Feb 2025",
      "pelapor": "Drs. Kurniawan, M.Kom",
      "identitas": "Dosen Tetap • NIDN: 0412087501",
      "prodi": "S1 Teknik Informatika",
      "kategori": "Akademik",
      "kategori_label": "Akademik & SIAKAD",
      "judul": "Kegagalan Sinkronisasi Nilai Akhir Semester pada SIAKAD",
      "deskripsi": "Form input nilai mata kuliah Pemrograman Terdistribusi mengalami timeout...",
      "prioritas": "Tinggi",
      "status": "Open",
      "estimasi_jam": 2,
      "sla_teks": "2 Jam Tersisa",
      "batas_waktu": "Hari ini 17:00"
    }
  ]
}
```

## C. Alur Eksekusi AJAX pada Halaman Web
1. **Pengajuan civitas.** Formulir memvalidasi masukan, menentukan prioritas, menyimpan metadata tiket di browser, lalu menampilkan nomor dan kode pelacakan.
2. **Pencarian dan filter admin.** Direktori menyaring baris contoh berdasarkan kata kunci, kategori, status, dan prioritas tanpa memuat ulang halaman.
3. **Simulasi status.** Antrean Prioritas menampilkan pratinjau status pilihan. Pembaruan dan penghapusan tiket merupakan bagian dari integrasi yang akan dihubungkan ke penyimpanan tiket.
