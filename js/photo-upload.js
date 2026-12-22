// #BAGIAN_FILE - Pemilih foto dan unggah lampiran secara berurutan.
(() => {
  'use strict';
  // #INPUT_FOTO - Simpan referensi input, daftar foto, dan state penguncian.
  const input=document.getElementById('complaint-photos');
  const list=document.getElementById('photo-list');
  const error=document.getElementById('photo-error');
  const count=document.getElementById('photo-count');
  const entries=[];
  let locked=false;
  // #PREVIEW_FOTO - Render pratinjau, jumlah foto, dan tombol hapus.
  function render(){
    list.replaceChildren();
    entries.forEach((entry,i)=>{
      const li=document.createElement('li');
      const img=document.createElement('img');img.src=entry.url;img.alt='Pratinjau foto '+(i+1);
      const name=document.createElement('span');name.className='photo-name';name.textContent=entry.file.name+' ('+(entry.file.size/1048576).toFixed(2)+' MB)';
      const remove=document.createElement('button');remove.type='button';remove.className='civitas-action civitas-action--quiet';remove.textContent='Hapus';remove.disabled=locked;remove.setAttribute('aria-label','Hapus '+entry.file.name);
      remove.addEventListener('click',()=>{if(locked)return;URL.revokeObjectURL(entry.url);entries.splice(i,1);error.hidden=true;render();});
      li.append(img,name,remove);list.append(li);
    });
    count.textContent=entries.length+'/3 foto dipilih';input.disabled=locked||entries.length===3;
  }
  // #RESET_FOTO - Lepas object URL dan kosongkan pilihan.
  function clear(){for(const entry of entries)URL.revokeObjectURL(entry.url);entries.length=0;input.value='';error.hidden=true;render();}
  // #VALIDASI_FOTO - Periksa jenis, ukuran, nama, dan batas jumlah foto.
  input.addEventListener('change',()=>{
    if(locked)return;
    const files=Array.from(input.files||[]);input.value='';
    const invalid=files.find(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size<1||f.size>5242880||!f.name||f.name.length>255);
    if(entries.length+files.length>3||invalid){error.textContent=invalid?'Foto harus JPG, PNG, atau WebP, maksimal 5 MB dan tidak kosong.':'Maksimal 3 foto. Hapus salah satu foto sebelum menambah.';error.hidden=false;return;}
    error.hidden=true;for(const file of files)entries.push({file,url:URL.createObjectURL(file)});render();
  });
  window.photoPicker={files:()=>entries.map(e=>e.file),lock:value=>{locked=value;render();},clear};
  // #UPLOAD_FOTO - Unggah foto satu per satu dan laporkan hasil setiap berkas.
  window.uploadTicketPhotos=async(tiket,files,onProgress)=>{
    const results=[];
    for(const [index,file] of files.entries()){
      onProgress(index+1,files.length);
      try{await window.uploadLampiran(tiket,file);results.push({name:file.name,ok:true});}
      catch(e){results.push({name:file.name,ok:false,message:e.message||'Unggahan belum terkonfirmasi.'});}
    }
    return results;
  };
  render();
})();
