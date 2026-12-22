// #BAGIAN_FILE - Penghubung portal Civitas dengan Edge Functions Supabase; AJAX menggunakan Fetch API dan JSON.
(() => {
  'use strict';
  // #MASTER_LABEL - Pemetaan kode kategori, status, dan prioritas ke teks antarmuka.
  const kategori = {'akademik':'Akademik & SIAKAD','fasilitas':'Fasilitas & IT Kampus','administrasi':'Administrasi & Keuangan','perpustakaan':'Layanan Perpustakaan'};
  const status = {'open':'Diterima','in-progress':'Sedang Diproses','waiting-confirmation':'Menunggu Konfirmasi','resolved':'Selesai'};
  const prioritas = {high:'Tinggi',medium:'Sedang',low:'Rendah'};
  // #KONFIGURASI_API - Periksa URL proyek dan publishable key sebelum memanggil API.
  function config() {
    const c = window.HELPDESK_CONFIG;
    if (!c || typeof c.publishableKey !== 'string' || !c.publishableKey.startsWith('sb_publishable_')) {
      throw new Error('Isi Publishable Key di js/supabase-config.js terlebih dahulu.');
    }
    if (c.url !== 'https://gofsiqbyllojpleoomtd.supabase.co') throw new Error('URL project Supabase tidak sesuai.');
    return c;
  }
  // #AJAX - Kirim permintaan HTTP POST dan tangani respons atau kegagalan jaringan.
  async function call(endpoint, body, headers) {
    const c = config();
    let r;
    try {
      r = await fetch(c.url + '/functions/v1/' + endpoint, {
        method:'POST', headers:{apikey:c.publishableKey,...headers}, body, cache:'no-store', credentials:'omit', redirect:'error'
      });
    } catch {
      throw new Error(endpoint === 'submit-ticket'
        ? 'Koneksi terputus. Periksa apakah tiket sudah tersimpan sebelum mengirim ulang.'
        : 'Koneksi terputus. Coba lacak tiket kembali untuk memeriksa hasil.');
    }
    const data = await r.json().catch(()=>null);
    if (!r.ok || data?.success !== true) {
      const message = r.status === 403 && data?.message === 'Akses pengujian ditolak.'
        ? 'Portal civitas belum dibuka untuk demonstrasi. Hubungi petugas.'
        : data?.message || 'Permintaan gagal (HTTP '+r.status+').';
      const e = new Error(message); e.status=r.status; e.code=data?.code; throw e;
    }
    return data;
  }
  // #JSON - Kirim payload JSON dan ambil objek tiket dari respons.
  async function request(endpoint, payload) {
    return (await call(endpoint, JSON.stringify(payload), {'Content-Type':'application/json'})).tiket;
  }
  // #MAPPING_DATA - Ubah struktur data backend menjadi bentuk yang digunakan antarmuka.
  function map(t, kode) {
    if (!t?.kode_tiket || !t.created_at) throw new Error('Respons tiket tidak lengkap. Periksa database sebelum mengirim ulang.');
    return {nomor:t.kode_tiket,kode:kode || t.kode_pelacakan,kategori:t.nama_kategori || kategori[t.kategori] || t.kategori,judul:t.judul,deskripsi:t.deskripsi || '',prioritas:prioritas[t.prioritas] || t.prioritas,status:status[t.status] || t.status,dibuatPada:t.created_at,targetSla:t.sla_deadline || new Date(Date.parse(t.created_at)+t.estimasi_jam*3600000).toISOString(),estimasi:t.estimasi_jam,kuota:t.kuota_tersedia,riwayat:(t.riwayat || []).map(x=>({status:status[x.status_baru] || x.status_baru,waktu:x.created_at,catatan:x.catatan || ''})),lampiran:t.lampiran || [],terlambat:t.sla_terlampaui};
  }
  // #CREATE_TICKET - Normalisasi dan validasi form, lalu kirim pengaduan ke server.
  window.buatTiket = async ({email,kategori:kat,judul,deskripsi,urgensi}) => {
    const kodeKategori=Object.keys(kategori).find(k=>kategori[k]===kat);
    const kodeUrgensi=Object.keys(prioritas).find(k=>prioritas[k]===urgensi);
    email=String(email || '').trim().toLowerCase();judul=String(judul || '').trim();deskripsi=String(deskripsi || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254 || !kodeKategori || !kodeUrgensi || judul.length<5 || judul.length>160 || deskripsi.length<8 || deskripsi.length>2000) throw new Error('Periksa email, kategori, urgensi, judul dan rincian pengaduan.');
    const t=await request('submit-ticket',{email,kategori:kodeKategori,judul,deskripsi,urgensi:kodeUrgensi});
    if (!t?.kode_pelacakan) throw new Error('Kode pelacakan tidak tersedia. Periksa database sebelum mengirim ulang.');
    return map(t);
  };
  // #UPLOAD_FOTO - Validasi identitas tiket lama/baru dan foto; kirim berkas melalui API.
  window.uploadLampiran=async (tiket,file)=>{
    if (!/^UBS-(?:[0-9A-F]{12}|(?:AKD|FAS|ADM|PUS)-[0-9]{4,19})$/.test(tiket.nomor)||! /^(?:[0-9A-F]{32}|[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){3})$/.test(tiket.kode)) throw new Error('Identitas tiket tidak valid.');
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>5242880||!file.name||file.name.length>255) throw new Error('Foto tidak valid.');
    return call('upload-attachment',file,{'Content-Type':file.type,'x-ticket-code':tiket.nomor,'x-tracking-code':tiket.kode,'x-file-name':encodeURIComponent(file.name)});
  };
  // #TRACK_TICKET - Normalisasi format lama/baru dan minta detail tiket dari server.
  window.lacakTiket=async ({nomor,kode})=>{
    nomor=String(nomor || '').trim().toUpperCase();kode=String(kode || '').trim().toUpperCase();
    if (!/^UBS-(?:[0-9A-F]{12}|(?:AKD|FAS|ADM|PUS)-[0-9]{4,19})$/.test(nomor)||! /^(?:[0-9A-F]{32}|[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){3})$/.test(kode)) throw new Error('Format nomor tiket atau kode pelacakan tidak valid.');
    return map(await request('track-ticket',{nomor,kode}),kode);
  };
})();
