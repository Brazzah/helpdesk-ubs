// #BAGIAN_FILE - Navigasi portal Civitas, bantuan, dan penanda bagian aktif.
const tombolBantuan = document.getElementById('btn-topbar-help');
const bantuan = document.getElementById('popover-help');

// #POPOVER_BANTUAN - Atur keadaan popover panduan.
function tampilkanBantuan(terbuka) {
  bantuan.classList.toggle('hidden', !terbuka);
  tombolBantuan.setAttribute('aria-expanded', String(terbuka));
}

tombolBantuan.addEventListener('click', () => tampilkanBantuan(bantuan.classList.contains('hidden')));
document.addEventListener('click', event => {
  if (!tombolBantuan.contains(event.target) && !bantuan.contains(event.target)) tampilkanBantuan(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !bantuan.classList.contains('hidden')) {
    tampilkanBantuan(false);
    tombolBantuan.focus();
  }
});

// #NAVIGASI - Petakan link navigasi ke bagian halaman.
const tautanDashboard = Array.from(document.querySelectorAll('#dashboard-nav a'));
const bagianDashboard = tautanDashboard.map(tautan => document.getElementById(tautan.hash.slice(1)));
const posisiAwalBagian = bagian => parseFloat(getComputedStyle(bagian).scrollMarginTop);
let tujuanGulir = bagianDashboard.find(bagian => `#${bagian.id}` === location.hash);

// #NAVIGASI_AKTIF - Perbarui penanda navigasi berdasarkan bagian aktif.
function tandaiBagian(aktif) {
  for (const [indeks, tautan] of tautanDashboard.entries()) {
    if (bagianDashboard[indeks] === aktif) tautan.setAttribute('aria-current', 'location');
    else tautan.removeAttribute('aria-current');
  }
}

// #SCROLL - Sinkronkan penanda dengan posisi gulir.
function perbaruiBagianAktif() {
  const batasGulir = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  if (tujuanGulir) {
    const posisiTujuan = scrollY + tujuanGulir.getBoundingClientRect().top - posisiAwalBagian(tujuanGulir);
    const posisiAkhir = Math.min(batasGulir, Math.max(0, posisiTujuan));
    if (Math.abs(scrollY - posisiAkhir) <= 2) {
      tandaiBagian(tujuanGulir);
      return;
    }
    tujuanGulir = undefined;
  }

  if (batasGulir > 0 && scrollY >= batasGulir - 1) {
    tandaiBagian(bagianDashboard.at(-1));
    return;
  }
  const aktif = bagianDashboard.findLast(bagian => bagian.getBoundingClientRect().top <= posisiAwalBagian(bagian) + 2);
  tandaiBagian(aktif ?? bagianDashboard[0]);
}

// #HASH_NAVIGATION - Sinkronkan tujuan navigasi dari URL.
function tandaiTujuanTautan() {
  tujuanGulir = bagianDashboard.find(bagian => `#${bagian.id}` === location.hash);
  if (tujuanGulir) tandaiBagian(tujuanGulir);
  else perbaruiBagianAktif();
}

for (const tautan of [...tautanDashboard, document.getElementById('receipt-track')]) {
  tautan.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    tujuanGulir = bagianDashboard.find(bagian => `#${bagian.id}` === tautan.hash);
    tandaiBagian(tujuanGulir);
  });
}

window.addEventListener('hashchange', tandaiTujuanTautan);
window.addEventListener('scroll', perbaruiBagianAktif, { passive: true });
window.addEventListener('resize', perbaruiBagianAktif);
tandaiTujuanTautan();
