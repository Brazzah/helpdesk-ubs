const dialogPengaduan = document.getElementById('complaint-modal');
const dialogBukti = document.getElementById('receipt-modal');
const formPengaduan = document.getElementById('new-complaint-form');
const tombolKirim = formPengaduan.querySelector('[type="submit"]');
const pesanForm = document.getElementById('complaint-error');
const pesanBukti = document.getElementById('receipt-error');
const uploadProgress = document.getElementById('upload-progress');
let tiketTerbit;
let sending=false;

document.getElementById('btn-open-modal').addEventListener('click', () => dialogPengaduan.showModal());
if (location.hash === '#ajukan') dialogPengaduan.showModal();
for (const id of ['btn-close-modal', 'btn-cancel-modal']) {
  document.getElementById(id).addEventListener('click', () => {if(!sending)dialogPengaduan.close();});
}
dialogPengaduan.addEventListener('cancel', event=>{if(sending)event.preventDefault();});
window.addEventListener('beforeunload',event=>{if(sending){event.preventDefault();event.returnValue='';}});
document.getElementById('btn-close-receipt').addEventListener('click', () => dialogBukti.close());

function fillReceipt(tiket){
  document.getElementById('receipt-number').textContent=tiket.nomor;
  document.getElementById('receipt-code').textContent=tiket.kode;
  document.getElementById('receipt-category').textContent=tiket.kategori;
  document.getElementById('receipt-date').textContent=waktuTiket(tiket.dibuatPada);
  document.getElementById('receipt-sla').textContent=`${tiket.prioritas} / ${tiket.estimasi} jam`;
  document.getElementById('receipt-quota').textContent=`${tiket.kuota}/3`;
}
function showPhotoResults(results){
  const target=document.getElementById('receipt-photos');target.replaceChildren();
  const title=document.createElement('strong');title.textContent=results.length?'Foto terkonfirmasi: '+results.filter(r=>r.ok).length+'/'+results.length:'Tidak ada foto yang dilampirkan.';target.append(title);
  if(!results.length)return;
  const list=document.createElement('ul');for(const item of results){const li=document.createElement('li');li.className=item.ok?'photo-ok':'photo-failed';li.textContent=item.name+' — '+(item.ok?'Berhasil':item.message);list.append(li);}target.append(list);
  if(results.some(r=>!r.ok)){const note=document.createElement('p');note.textContent='Tiket sudah tersimpan. Jangan kirim ulang formulir. Simpan bukti dan lacak tiket untuk memastikan foto mana yang tersimpan. Unggahan ulang belum tersedia pada versi ini.';target.append(note);}
}
formPengaduan.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending) return;
  const isian=Object.fromEntries(new FormData(formPengaduan));
  const files=photoPicker.files();
  const disabled=[];
  sending=true;pesanForm.hidden=true;tombolKirim.textContent='Mengirim tiket...';
  for(const el of formPengaduan.querySelectorAll('input,select,textarea,button'))if(!el.disabled){el.disabled=true;disabled.push(el);}
  photoPicker.lock(true);document.getElementById('btn-close-modal').disabled=true;
  try {
    try{tiketTerbit=await buatTiket(isian);}catch(error){pesanForm.textContent=error.message;pesanForm.hidden=false;return;}
    // A receipt exists independently of attachment success. Never submit again to retry a photo.
    fillReceipt(tiketTerbit);
    const results=await uploadTicketPhotos(tiketTerbit,files,(i,n)=>{uploadProgress.hidden=false;uploadProgress.textContent=`Tiket tersimpan. Mengunggah foto ${i}/${n}...`;tombolKirim.textContent=`Mengunggah foto ${i}/${n}`;});
    showPhotoResults(results);pesanBukti.hidden=true;
    formPengaduan.reset();photoPicker.clear();dialogPengaduan.close();dialogBukti.showModal();
  }finally{
    sending=false;for(const el of disabled)el.disabled=false;photoPicker.lock(false);document.getElementById('btn-close-modal').disabled=false;
    tombolKirim.textContent='Kirim Pengaduan Sekarang';uploadProgress.hidden=true;
  }
});
document.getElementById('btn-download-receipt').addEventListener('click', async event => {
  const tombol=event.currentTarget;tombol.disabled=true;pesanBukti.hidden=true;
  try{await unduhBuktiTiket(tiketTerbit);}catch{pesanBukti.textContent='Bukti PNG gagal diunduh. Silakan coba lagi.';pesanBukti.hidden=false;}finally{tombol.disabled=false;}
});
document.getElementById('receipt-track').addEventListener('click',()=>{dialogBukti.close();lacakDenganIsian(tiketTerbit);});
