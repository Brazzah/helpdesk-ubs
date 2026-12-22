// #BAGIAN_FILE - HISTORIS / DEMO LOKAL: bukan API produksi; tidak dirujuk langsung oleh HTML pada ZIP ini.
const awalanTiketDemo = 'helpdesk_ubs_tiket_demo:';

const contohTiketDemo = [
  { nomor: 'UBS-DEMO-01', kode: 'DEMO-PROSES', kategori: 'Fasilitas & IT Kampus', prioritas: 'Tinggi', tahap: ['Diterima', 'Sedang Diproses'] },
  { nomor: 'UBS-DEMO-02', kode: 'DEMO-KONFIRMASI', kategori: 'Administrasi & Keuangan', prioritas: 'Tinggi', tahap: ['Diterima', 'Sedang Diproses', 'Menunggu Konfirmasi'] },
  { nomor: 'UBS-DEMO-03', kode: 'DEMO-SELESAI', kategori: 'Layanan Perpustakaan', prioritas: 'Rendah', tahap: ['Diterima', 'Sedang Diproses', 'Selesai'] },
];

// #KODE_DEMO - Bentuk kode acak untuk simulasi.
function teksAcak(jumlahByte) {
  const byteAcak = crypto.getRandomValues(new Uint8Array(jumlahByte));
  return Array.from(byteAcak, byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// #CREATE_DEMO - Buat tiket di penyimpanan lokal.
async function buatTiket({ email, kategori, judul, deskripsi, urgensi }) {
  const validasi = validasiTiketInput({ kategori, judul, deskripsi });
  const emailPelapor = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (emailPelapor.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPelapor)) {
    throw new Error('Masukkan alamat email pelapor yang valid.');
  }
  if (!validasi.valid) throw new Error(validasi.errors[0]);

  const kategoriAlgoritma = {
    'Akademik & SIAKAD': 'Akademik',
    'Fasilitas & IT Kampus': 'Fasilitas',
    'Administrasi & Keuangan': 'Keuangan',
    'Layanan Perpustakaan': 'Perpustakaan',
  }[kategori];
  const hasil = algoritmaPrioritasDanSLA(kategoriAlgoritma, judul, deskripsi, urgensi);
  const waktu = new Date();
  const dibuatPada = waktu.toISOString();
  const tiket = {
    nomor: `UBS-${teksAcak(6)}`,
    kode: teksAcak(16),
    email: emailPelapor,
    kategori,
    prioritas: hasil.prioritas,
    status: 'Diterima',
    dibuatPada,
    targetSla: new Date(waktu.getTime() + hasil.estimasi_jam * 3600000).toISOString(),
    riwayat: [{ status: 'Diterima', waktu: dibuatPada, catatan: 'Pengaduan tersimpan untuk demo di browser ini.' }],
  };

  try {
    localStorage.setItem(`${awalanTiketDemo}${tiket.nomor}`, JSON.stringify(tiket));
  } catch {
    throw new Error('Penyimpanan browser tidak tersedia. Pengaduan belum tersimpan.');
  }
  return tiket;
}

// #TRACK_DEMO - Cari tiket simulasi secara lokal.
async function lacakTiket({ nomor, kode }) {
  nomor = nomor.trim().toUpperCase();
  kode = kode.trim().toUpperCase();
  const contoh = contohTiketDemo.find(tiket => tiket.nomor === nomor && tiket.kode === kode);
  if (contoh) {
    const dibuat = Date.parse('2026-02-23T08:00:00+07:00');
    const catatan = {
      Diterima: 'Pengaduan diterima HelpDesk.',
      'Sedang Diproses': 'Petugas memeriksa kendala yang dilaporkan.',
      'Menunggu Konfirmasi': 'Petugas sedang menunggu konfirmasi hasil pemeriksaan.',
      Selesai: 'Kendala ditangani dan tiket diselesaikan.',
    };
    return {
      nomor, kode, kategori: contoh.kategori, prioritas: contoh.prioritas,
      status: contoh.tahap.at(-1),
      dibuatPada: new Date(dibuat).toISOString(),
      targetSla: new Date(dibuat + (contoh.prioritas === 'Tinggi' ? 2 : 24) * 3600000).toISOString(),
      riwayat: contoh.tahap.map((status, urutan) => ({
        status, waktu: new Date(dibuat + urutan * 1800000).toISOString(), catatan: catatan[status],
      })),
    };
  }

  try {
    const tiket = JSON.parse(localStorage.getItem(`${awalanTiketDemo}${nomor}`));
    return tiket?.kode === kode ? tiket : null;
  } catch {
    throw new Error('Penyimpanan browser tidak dapat dibaca. Coba lagi di browser tempat tiket dibuat.');
  }
}
