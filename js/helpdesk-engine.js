// #BAGIAN_FILE - HISTORIS / PROTOTIPE: mesin JSON dan localStorage. Tidak dirujuk langsung oleh HTML pada ZIP ini; bukan sumber data live.
/**
 * ============================================================================
 * HelpDesk UBS - Core Engine (AJAX, JSON, Algoritma Prioritas & CRUD)
 * ============================================================================
 * Memenuhi ketentuan Pemrograman Web 1:
 * 1. AJAX (XMLHttpRequest & Fetch API) untuk pertukaran data dinamis tanpa reload
 * 2. JSON (data/tiket.json) sebagai format pertukaran data
 * 3. Logika & Algoritma: Function, Percabangan (if/else), Perulangan (for/while),
 *    Validasi Data, Penentuan Prioritas Otomatis, Status Tiket, & Estimasi SLA.
 * 4. CRUD Lengkap: Tampil (Read), Tambah (Create), Ubah (Update), Hapus (Delete),
 *    serta Pencarian & Filter Multi-Kriteria.
 */

// #DATA_LOKAL - Kunci penyimpanan data prototipe di browser.
const UBS_STORAGE_KEY = 'helpdesk_ubs_json_store_v2';

// #DATA_CONTOH - Data cadangan untuk demonstrasi prototipe.
const DEFAULT_TIKET_UBS = [
  {
    id: "UBS-2025-0891",
    short_id: "UBS-001",
    tanggal: "24 Feb 2025",
    pelapor: "Drs. Kurniawan, M.Kom",
    identitas: "Dosen Tetap • NIDN: 0412087501",
    prodi: "S1 Teknik Informatika",
    kategori: "Akademik",
    kategori_label: "Akademik & SIAKAD",
    judul: "Kegagalan Sinkronisasi Nilai Akhir Semester pada SIAKAD",
    deskripsi: "Form input nilai mata kuliah Pemrograman Terdistribusi mengalami timeout dan tidak tersimpan di basis data pusat.",
    prioritas: "Tinggi",
    status: "Open",
    estimasi_jam: 2,
    sla_teks: "2 Jam Tersisa",
    batas_waktu: "Hari ini 17:00"
  },
  {
    id: "UBS-2025-0888",
    short_id: "UBS-002",
    tanggal: "23 Feb 2025",
    pelapor: "Siti Aminah, S.E.",
    identitas: "Tendik • NIP: 198803122015042001",
    prodi: "Biro Administrasi Keuangan",
    kategori: "Keuangan",
    kategori_label: "Keuangan & UKT",
    judul: "Validasi Tagihan BPP & Dispensasi UKT Belum Masuk Sistem",
    deskripsi: "Mahasiswa sudah melakukan pembayaran via Virtual Account namun status KRS masih terkunci otomatis.",
    prioritas: "Tinggi",
    status: "In Progress",
    estimasi_jam: 4,
    sla_teks: "4 Jam Tersisa",
    batas_waktu: "Hari ini 19:00"
  },
  {
    id: "UBS-2025-0884",
    short_id: "UBS-003",
    tanggal: "22 Feb 2025",
    pelapor: "Rina Marlina",
    identitas: "Mahasiswa • NIM: 21102049",
    prodi: "S1 Farmasi",
    kategori: "Fasilitas",
    kategori_label: "Fasilitas & IT Kampus",
    judul: "Proyektor & Akses Wi-Fi Ruang Kuliah B-302 Mati Total",
    deskripsi: "Perangkat proyektor tidak menampilkan sinyal HDMI dan koneksi Wi-Fi kampus terputus sejak pukul 08.00 WIB.",
    prioritas: "Sedang",
    status: "Open",
    estimasi_jam: 12,
    sla_teks: "12 Jam Tersisa",
    batas_waktu: "Besok 10:00"
  },
  {
    id: "UBS-2025-0879",
    short_id: "UBS-004",
    tanggal: "20 Feb 2025",
    pelapor: "Budi Santoso",
    identitas: "Mahasiswa • NIM: 22104018",
    prodi: "S1 Manajemen",
    kategori: "Kemahasiswaan",
    kategori_label: "Kemahasiswaan & Surat",
    judul: "Permohonan Surat Keterangan Aktif Kuliah untuk Beasiswa",
    deskripsi: "Pengajuan surat keterangan aktif kuliah semester genap untuk kelengkapan berkas beasiswa eksternal.",
    prioritas: "Rendah",
    status: "Resolved",
    estimasi_jam: 24,
    sla_teks: "Selesai Tepat Waktu",
    batas_waktu: "Selesai"
  }
];

// 1. AJAX FETCH DATA DARI data/tiket.json TANPA RELOAD HALAMAN
// #AJAX_DEMO - Ambil data JSON lokal atau gunakan cache.
async function fetchTiketJSON() {
  try {
    const cached = localStorage.getItem(UBS_STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }

    // Menggunakan Fetch API (AJAX) ke berkas data/tiket.json
    const response = await fetch('./data/tiket.json');
    if (!response.ok) {
      throw new Error('Gagal mengambil data/tiket.json: ' + response.status);
    }
    const payload = await response.json();
    const list = (payload.tiket && payload.tiket.length > 0) ? payload.tiket : DEFAULT_TIKET_UBS;
    saveTiketStore(list);
    return list;
  } catch (err) {
    console.warn('Fallback data lokal digunakan (akses tanpa server Laragon):', err);
    saveTiketStore(DEFAULT_TIKET_UBS);
    return DEFAULT_TIKET_UBS;
  }
}

// #CACHE - Simpan daftar tiket lokal.
function saveTiketStore(list) {
  localStorage.setItem(UBS_STORAGE_KEY, JSON.stringify(list));
}

function resetTiketStore() {
  localStorage.removeItem(UBS_STORAGE_KEY);
  location.reload();
}

// 2. ALGORITMA PENENTUAN PRIORITAS, STATUS & ESTIMASI PENYELESAIAN (If/Else + For Loop)
// #PRIORITAS_DEMO - Algoritma prototipe; aturan final dihitung di database.
function algoritmaPrioritasDanSLA(kategori, judul, deskripsi, prioritasManual = '') {
  const teks = `${judul} ${deskripsi}`.toLowerCase();
  const kataKunciKritis = [
    'terputus', 'mati', 'down', 'timeout', 'gagal', 'error', 'korsleting',
    'ujian', 'terkunci', 'darurat', 'hilang', 'kebakaran', 'bocor'
  ];

  let isKritis = false;
  // Perulangan (for) untuk memindai kata kunci darurat pada laporan
  for (let i = 0; i < kataKunciKritis.length; i++) {
    if (teks.includes(kataKunciKritis[i])) {
      isKritis = true;
      break;
    }
  }

  let prioritas = 'Rendah';
  let estimasiJam = 24;

  // Percabangan (if / else if / else) penentuan prioritas & target waktu penyelesaian
  if (prioritasManual === 'Tinggi' || isKritis || kategori === 'Keuangan') {
    prioritas = 'Tinggi';
    estimasiJam = 2;
  } else if (prioritasManual === 'Sedang' || kategori === 'Akademik' || kategori === 'Fasilitas') {
    prioritas = 'Sedang';
    estimasiJam = 12;
  } else {
    prioritas = 'Rendah';
    estimasiJam = 24;
  }

  const now = new Date();
  const deadline = new Date(now.getTime() + estimasiJam * 60 * 60 * 1000);
  const jam = String(deadline.getHours()).padStart(2, '0');
  const menit = String(deadline.getMinutes()).padStart(2, '0');

  return {
    prioritas: prioritas,
    status: 'Open',
    estimasi_jam: estimasiJam,
    sla_teks: `${estimasiJam} Jam Tersisa`,
    batas_waktu: `Target: ${jam}:${menit} WIB`
  };
}

// 3. VALIDASI INPUT DATA PENGADUAN
// #VALIDASI_DEMO - Validasi input untuk prototipe.
function validasiTiketInput(input) {
  const errors = [];
  if (!input.judul || input.judul.trim().length < 5) {
    errors.push('Subjek/Judul pengaduan minimal 5 karakter.');
  }
  if (!input.deskripsi || input.deskripsi.trim().length < 8) {
    errors.push('Deskripsi kronologi minimal 8 karakter.');
  }
  if (!input.kategori || input.kategori.trim() === '') {
    errors.push('Kategori layanan wajib dipilih.');
  }
  return {
    valid: errors.length === 0,
    errors: errors
  };
}

// 4. CRUD: CREATE (Tambah Tiket Baru via AJAX/JSON State)
// #CREATE_DEMO - Pembuatan tiket lokal.
async function createTiketAJAX(input) {
  const cek = validasiTiketInput(input);
  if (!cek.valid) {
    return { sukses: false, errors: cek.errors };
  }

  const list = await fetchTiketJSON();
  const algo = algoritmaPrioritasDanSLA(
    input.kategori,
    input.judul,
    input.deskripsi,
    input.prioritas || ''
  );

  const nextNum = 892 + list.length;
  const shortNum = String(list.length + 1).padStart(3, '0');
  const today = new Date().toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric'
  });

  const kategoriMap = {
    'Akademik': 'Akademik & SIAKAD',
    'Keuangan': 'Keuangan & UKT',
    'Fasilitas': 'Fasilitas & IT Kampus',
    'Kemahasiswaan': 'Kemahasiswaan & Surat'
  };

  const tiketBaru = {
    id: `UBS-2025-0${nextNum}`,
    short_id: `UBS-${shortNum}`,
    tanggal: today,
    pelapor: input.pelapor || 'Ahmad Fauzi (Mahasiswa)',
    identitas: input.identitas || 'Mahasiswa • NIM: 2431070006',
    prodi: input.prodi || 'S1 Teknik Informatika',
    kategori: input.kategori,
    kategori_label: kategoriMap[input.kategori] || input.kategori,
    judul: input.judul.trim(),
    deskripsi: input.deskripsi.trim(),
    prioritas: algo.prioritas,
    status: algo.status,
    estimasi_jam: algo.estimasi_jam,
    sla_teks: algo.sla_teks,
    batas_waktu: algo.batas_waktu
  };

  list.unshift(tiketBaru);
  saveTiketStore(list);
  return { sukses: true, tiket: tiketBaru };
}

// 5. CRUD: UPDATE (Ubah Status / Prioritas Tiket)
// #UPDATE_DEMO - Pembaruan status lokal.
async function updateTiketStatusAJAX(ticketId, statusBaru) {
  const list = await fetchTiketJSON();
  let updated = null;
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === ticketId || list[i].short_id === ticketId) {
      list[i].status = statusBaru;
      if (statusBaru === 'Resolved') {
        list[i].sla_teks = 'Selesai Tepat Waktu';
        list[i].batas_waktu = 'Selesai';
      } else if (statusBaru === 'In Progress') {
        list[i].sla_teks = 'Sedang Ditangani Teknisi';
      }
      updated = list[i];
      break;
    }
  }
  if (updated) saveTiketStore(list);
  return updated;
}

// 6. CRUD: DELETE (Hapus Tiket)
// #DELETE_DEMO - Penghapusan data lokal; bukan mekanisme soft delete live.
async function deleteTiketAJAX(ticketId) {
  const list = await fetchTiketJSON();
  const filtered = [];
  for (let i = 0; i < list.length; i++) {
    if (list[i].id !== ticketId && list[i].short_id !== ticketId) {
      filtered.push(list[i]);
    }
  }
  saveTiketStore(filtered);
  return true;
}

// 7. SEARCH & FILTER MULTI-KRITERIA
// #FILTER_DEMO - Pencarian dan filter pada daftar lokal.
async function searchFilterTiketAJAX(keyword = '', cat = 'all', prio = 'all', stat = 'all') {
  const list = await fetchTiketJSON();
  const q = keyword.toLowerCase().trim();
  const result = [];

  let i = 0;
  while (i < list.length) {
    const t = list[i];
    const matchText = !q ||
      t.id.toLowerCase().includes(q) ||
      t.short_id.toLowerCase().includes(q) ||
      t.pelapor.toLowerCase().includes(q) ||
      t.judul.toLowerCase().includes(q) ||
      t.deskripsi.toLowerCase().includes(q);
    const matchCat = (cat === 'all') || (t.kategori === cat);
    const matchPrio = (prio === 'all') || (t.prioritas === prio);
    const matchStat = (stat === 'all') || (t.status === stat);

    if (matchText && matchCat && matchPrio && matchStat) {
      result.push(t);
    }
    i++;
  }
  return result;
}
