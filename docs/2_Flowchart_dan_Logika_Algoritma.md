# 2. Flowchart & Dokumentasi Logika Algoritma Pemrograman

Aplikasi menerapkan seluruh struktur logika pemrograman yang dipersyaratkan pada `js/helpdesk-engine.js`:

## A. Flowchart Algoritma Penentuan Prioritas & Estimasi Penyelesaian (SLA)

```mermaid
flowchart TD
    A([Mulai: Pengguna Submit Form Pengaduan]) --> B[Validasi Input Form: Judul, Deskripsi, Kategori]
    B --> C{Data Valid?}
    C -- Tidak --> D[Tampilkan Pesan Error Validasi]
    D --> A
    C -- Ya --> E[Gabungkan Teks Judul + Deskripsi menjadi Lowercase]
    E --> F[Inisialisasi Array kataKunciKritis & indeks i = 0]
    F --> G{Perulangan FOR: i < panjang kataKunciKritis?}
    G -- Ya --> H{Teks mengandung kataKunciKritis[i]?}
    H -- Ya --> I[Set isKritis = true & Break Loop]
    H -- Tidak --> J[i = i + 1]
    J --> G
    G -- Selesai --> K{IF isKritis == true OR Kategori == Keuangan?}
    I --> K
    K -- Ya --> L[Prioritas = 'Tinggi', Estimasi = 2 Jam]
    K -- Tidak --> M{ELSE IF Kategori == Akademik OR Fasilitas?}
    M -- Ya --> N[Prioritas = 'Sedang', Estimasi = 12 Jam]
    M -- Tidak --> O[ELSE: Prioritas = 'Rendah', Estimasi = 24 Jam]
    L --> P[Hitung Target Waktu Selesai = Waktu Sekarang + Estimasi Jam]
    N --> P
    O --> P
    P --> Q[Set Status Awal = 'Open' & Simpan Objek ke JSON Store]
    Q --> R[Perbarui Tabel DOM Tanpa Reload Halaman]
    R --> S([Selesai])
```

## B. Penjelasan Implementasi Struktur Pemrograman
1. **Fungsi (`function`):**
   - `fetchTiketJSON()` — Mengambil data dari `data/tiket.json` secara asynchronous.
   - `algoritmaPrioritasDanSLA()` — Menghitung tingkat urgensi dan estimasi penyelesaian.
   - `validasiTiketInput()` — Memastikan kelengkapan dan panjang karakter input.
   - `createTiketAJAX()`, `updateTiketStatusAJAX()`, `deleteTiketAJAX()`, `searchFilterTiketAJAX()` — Operasi CRUD lengkap.
2. **Perulangan (`for` & `while`):**
   - Perulangan `for` digunakan untuk memindai daftar kata kunci darurat (`terputus`, `mati`, `down`, `timeout`, `ujian`, dll.) serta iterasi pembaruan/penghapusan data pada array JSON.
   - Perulangan `while` digunakan pada fungsi `searchFilterTiketAJAX()` untuk menyaring tiket berdasarkan kata kunci pencarian, kategori, prioritas, dan status.
3. **Percabangan (`if / else if / else`):**
   - Menentukan klasifikasi prioritas **Tinggi (SLA 2 Jam)**, **Sedang (SLA 12 Jam)**, dan **Rendah (SLA 24 Jam)** secara otomatis saat tiket baru dibuat.
