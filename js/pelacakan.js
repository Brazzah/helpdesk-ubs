// #BAGIAN_FILE - Interaksi pelacakan Civitas, linimasa progres dan unduhan bukti.
// #FORM_TRACKING - Referensi form dan elemen hasil pelacakan.
const formLacak = document.getElementById('tracking-form');
const hasilLacak = document.getElementById('tracking-result');
const pesanLacak = document.getElementById('tracking-message');
const riwayat = document.getElementById('tracking-history');
let tiketAktif;
let permintaanTerakhir = 0;

function setTeks(id, nilai) {
  document.getElementById(id).textContent = nilai;
}

// #RENDER_TRACKING - Tampilkan nomor, isi, kuota, status, prioritas, dan SLA.
function tampilkanTiket(tiket) {
  setTeks('tracking-number', tiket.nomor);
  setTeks('tracking-subject', tiket.judul);
  setTeks('tracking-description', tiket.deskripsi);
  setTeks('tracking-quota', `${tiket.kuota}/3`);
  setTeks('tracking-sla-note', tiket.terlambat ? 'Target SLA telah terlampaui.' : 'Target SLA belum terlampaui.');
  // #LAMPIRAN - Tampilkan tautan sementara lampiran yang tersedia.
  const lampiran = document.getElementById('tracking-attachments');
  lampiran.replaceChildren();
  const label = document.createElement('strong');
  label.textContent = `Lampiran (${tiket.lampiran.length})`;
  lampiran.append(label);
  for (const item of tiket.lampiran) {
    const p = document.createElement('p');
    let url; try { url = new URL(item.url); } catch {}
    if (item.tersedia && url?.protocol === 'https:' && url.hostname === 'gofsiqbyllojpleoomtd.supabase.co') {
      const a = document.createElement('a'); a.href = url.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = item.nama_file; p.append(a);
    } else p.textContent = item.nama_file + ' (tidak tersedia)';
    lampiran.append(p);
  }
  if (tiket.lampiran.length) {const p = document.createElement('p'); p.textContent='Tautan foto berlaku 5 menit. Lacak ulang bila kedaluwarsa.';lampiran.append(p);}
  setTeks('tracking-category', tiket.kategori);
  setTeks('tracking-status', tiket.status);
  setTeks('tracking-priority', `Prioritas ${tiket.prioritas}`);
  setTeks('tracking-date', waktuTiket(tiket.dibuatPada));
  setTeks('tracking-deadline', waktuTiket(tiket.targetSla));

  // #TIMELINE - Tandai tahapan penanganan dan waktu tiap status.
  for (const tahap of hasilLacak.querySelectorAll('[data-tahap]')) {
    const aktif = tahap.dataset.tahap === tiket.status;
    const kegiatan = tiket.riwayat.findLast(item => item.status === tahap.dataset.tahap);
    const dilewati = !kegiatan && tiket.status === 'Selesai' && tahap.dataset.tahap === 'Menunggu Konfirmasi';
    const tuntas = Boolean(kegiatan) || dilewati;
    const gelembung = tahap.querySelector('[data-penanda]');
    tahap.dataset.keadaan = aktif ? 'aktif' : tuntas ? 'tuntas' : 'menunggu';
    if (aktif) tahap.setAttribute('aria-current', 'step');
    else tahap.removeAttribute('aria-current');
    gelembung.firstElementChild.textContent = aktif ? 'radio_button_checked' : tuntas ? 'check' : 'radio_button_unchecked';
    tahap.querySelector('[data-waktu]').textContent = kegiatan ? waktuTiket(kegiatan.waktu) : dilewati ? 'Tidak diperlukan' : 'Menunggu';
  }

  // #RIWAYAT_PUBLIK - Render riwayat yang dikembalikan API kepada pelapor.
  riwayat.replaceChildren(...tiket.riwayat.map(kegiatan => {
    const baris = document.createElement('li');
    baris.className = 'border-l-2 border-primary-container pl-3';
    const status = document.createElement('strong');
    status.textContent = kegiatan.status;
    const waktu = document.createElement('time');
    waktu.className = 'block civitas-text-small';
    waktu.dateTime = kegiatan.waktu;
    waktu.textContent = waktuTiket(kegiatan.waktu);
    const catatan = document.createElement('p');
    catatan.textContent = kegiatan.catatan;
    baris.append(status, waktu, catatan);
    return baris;
  }));
  hasilLacak.hidden = false;
}

// #TRACK_TICKET - Kirim form dan cegah respons lama menimpa hasil terbaru.
formLacak.addEventListener('submit', async event => {
  event.preventDefault();
  const urutan = ++permintaanTerakhir;
  tiketAktif = undefined;
  hasilLacak.hidden = true;
  pesanLacak.textContent = '';
  try {
    const tiket = await lacakTiket(Object.fromEntries(new FormData(formLacak)));
    if (urutan !== permintaanTerakhir) return;
    if (!tiket) {
      pesanLacak.textContent = 'Nomor tiket atau kode pelacakan tidak sesuai.';
      return;
    }
    tiketAktif = tiket;
    tampilkanTiket(tiket);
    pesanLacak.textContent = 'Tiket ditemukan.';
  } catch (error) {
    if (urutan === permintaanTerakhir) pesanLacak.textContent = error.message;
  }
});

// #ISI_OTOMATIS - Gunakan nomor dan kode dari nota yang baru dibuat.
function lacakDenganIsian(tiket) {
  formLacak.elements.nomor.value = tiket.nomor;
  formLacak.elements.kode.value = tiket.kode;
  formLacak.requestSubmit();
}

// #BUKTI_PNG - Unduh kembali bukti dari tiket yang berhasil dilacak.
document.getElementById('btn-download-tracked').addEventListener('click', async event => {
  const tombol = event.currentTarget;
  tombol.disabled = true;
  try {
    await unduhBuktiTiket(tiketAktif);
  } catch {
    pesanLacak.textContent = 'Bukti PNG gagal diunduh. Silakan coba lagi.';
  } finally {
    tombol.disabled = false;
  }
});

