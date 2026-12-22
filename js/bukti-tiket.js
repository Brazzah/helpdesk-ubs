// #BAGIAN_FILE - Bukti pengaduan PNG; format waktu dan pembuatan gambar melalui Canvas.
// #WAKTU_WIB - Format tanggal dan jam pengajuan dalam zona waktu yang ditetapkan.
const formatWaktuTiket = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short',
});

function waktuTiket(tanggal) {
  return `${formatWaktuTiket.format(new Date(tanggal))} WIB`;
}

// #BUKTI_PNG - Siapkan logo, kanvas, dan isi nota tiket.
async function unduhBuktiTiket(tiket) {
  const logo = new Image();
  logo.src = 'assets/img/logo-helpdesk-ubs.png';
  await logo.decode();

  const kanvas = document.createElement('canvas');
  kanvas.width = 960;
  kanvas.height = 630;
  const gambar = kanvas.getContext('2d');
  gambar.fillStyle = '#fdf9f5';
  gambar.fillRect(0, 0, 960, 630);
  gambar.fillStyle = '#6c5b51';
  gambar.fillRect(0, 0, 960, 155);
  gambar.fillStyle = '#ffffff';
  gambar.fillRect(52, 36, 84, 84);
  const skala = Math.min(72 / logo.naturalWidth, 72 / logo.naturalHeight);
  const lebar = logo.naturalWidth * skala;
  const tinggi = logo.naturalHeight * skala;
  gambar.drawImage(logo, 94 - lebar / 2, 78 - tinggi / 2, lebar, tinggi);
  gambar.font = 'bold 35px Arial';
  gambar.fillText('HelpDesk UBS', 162, 76);
  gambar.font = '22px Arial';
  gambar.fillText('Bukti Pengaduan', 162, 112);

  // #ISI_NOTA - Susun informasi nomor, kode pribadi, kategori, dan waktu.
  const bagian = [
    ['NOMOR TIKET', tiket.nomor],
    ['KODE PELACAKAN PRIBADI', tiket.kode],
    ['KATEGORI', tiket.kategori],
    ['WAKTU PENGAJUAN', waktuTiket(tiket.dibuatPada)],
  ];
  bagian.forEach(([label, nilai], indeks) => {
    const y = 210 + indeks * 94;
    gambar.fillStyle = '#6c5b51';
    gambar.font = 'bold 18px Arial';
    gambar.fillText(label, 52, y);
    gambar.fillStyle = '#171c24';
    gambar.font = indeks < 2 ? 'bold 29px monospace' : '29px Arial';
    gambar.fillText(nilai, 52, y + 35, 856);
  });
  gambar.fillStyle = '#6c5b51';
  gambar.font = '20px Arial';
  gambar.fillText('Simpan bukti ini dan rahasiakan kode pelacakan.', 52, 592);

  // #UNDUH_PNG - Konversi gambar menjadi file PNG dan mulai unduhan.
  const blob = await new Promise(resolve => kanvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Bukti PNG tidak dapat dibuat.');
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement('a');
  tautan.href = url;
  tautan.download = `${tiket.nomor}.png`;
  document.body.append(tautan);
  tautan.click();
  tautan.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
