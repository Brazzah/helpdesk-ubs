// #BAGIAN_FILE - Direktori tiket: pencarian, filter, pagination, detail, dan pengelolaan tiket.
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const statusLabels = {open:"Diterima", "in-progress":"Sedang Diproses", "waiting-confirmation":"Menunggu Konfirmasi", resolved:"Selesai"};
  const priorities = {high:"Tinggi", medium:"Sedang", low:"Rendah"};
  // #PAGINATION - Batasi jumlah tiket per halaman dan simpan state pencarian.
  const limit = 20;
  let offset = 0, total = 0, seq = 0, detailSeq = 0, timer, currentTicket = null, lastFocus = null, ready = false;
  const filters = ["filter-search","filter-kategori","filter-status","filter-prioritas","filter-dari","filter-sampai","filter-sla"];
  if (new URLSearchParams(location.search).get("sla") === "overdue") $("filter-sla").value = "overdue";
  const txt = (n,v) => n.textContent = v ?? "—";
  const el = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; if (text != null) txt(n,text); return n; };
  const date = v => { const d = new Date(v); return v && Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}).format(d)+" WIB" : "—"; };
  // #FILTER_TANGGAL - Ubah tanggal akhir inklusif WIB menjadi batas hari berikutnya.
  function untilWib(v) { const d = new Date(v+"T00:00:00Z"); d.setUTCDate(d.getUTCDate()+1); return d.toISOString().slice(0,10)+"T00:00:00+07:00"; }
  // #FILTER_TIKET - Susun action, kata pencarian, tanggal, kategori, prioritas, status, dan SLA.
  function payload() {
    const overdue = $("filter-sla").value === "overdue";
    const p = {action:overdue ? "list-overdue" : "list", sort:overdue ? "priority" : "newest", limit, offset};
    for (const k of ["search","kategori","status","prioritas"]) { const v = $("filter-"+k).value.trim(); if(v) p[k]=v; }
    const from=$("filter-dari").value, to=$("filter-sampai").value;
    if(from && to && from>to) throw new Error("Tanggal awal tidak boleh setelah tanggal akhir.");
    if(from) p.dari=from+"T00:00:00+07:00";
    if(to) p.sampai=untilWib(to);
    return p;
  }
  function badge(value,kind) { const b=el("span","admin-ticket-badge rounded px-space-sm py-space-xs font-label-md text-label-md", (kind==="status"?statusLabels:priorities)[value]||"—"); b.dataset[kind==="status"?"badgeStatus":"badgePriority"]=b.textContent; return b; }
  // #PAGINATION - Atur tombol halaman berdasarkan posisi dan total.
  function paging(busy=false) { $("page-prev").disabled=busy||offset===0; $("page-next").disabled=busy||offset+limit>=total; txt($("page-number"),Math.floor(offset/limit)+1); }
  // #ERROR_API - Tangani kegagalan akses atau sesi kedaluwarsa.
  function failure(e,node) { if([401,403].includes(e.status)||!HelpdeskAPI.session()?.access_token){HelpdeskAPI.logout();return;} txt(node,e.message||"Permintaan gagal. Coba lagi."); }
  // #RENDER_TIKET - Isi tabel dari respons server dan perbarui navigasi halaman.
  function render(data) {
    if(!Array.isArray(data.items)||!Number.isSafeInteger(data.total)||data.total<0) throw new Error("Format daftar tiket tidak valid.");
    total=data.total;
    if(offset>=total && offset>0){offset=Math.max(0,Math.floor((total-1)/limit)*limit);load();return;}
    const body=$("ticket-table-body");body.replaceChildren();
    for(const t of data.items){
      const tr=el("tr","border-b border-outline-variant/40 hover:bg-surface-container-low/50");
      function cell(v){const td=el("td","py-space-md px-space-lg ubs-ticket-cell"); if(v instanceof Node)td.append(v);else txt(td,v);tr.append(td);return td;}
      cell(el("span","font-mono font-semibold text-primary",t.kode_tiket));
      const subject=el("div","flex flex-col gap-1");subject.append(el("span","font-semibold",t.judul),el("span","text-body-sm text-on-surface-variant",t.nama_kategori||t.kategori));cell(subject);
      cell(t.email_pelapor);cell(badge(t.prioritas,"priority"));
      const statusCell=cell(badge(t.status,"status"));
      if (["open","in-progress","waiting-confirmation"].includes(t.status) && t.sla_terlampaui === true) statusCell.append(el("span","ubs-overdue-label","SLA Terlampaui"));
      cell(date(t.created_at));
      const btn=el("button","ubs-directory-button","Detail");btn.type="button";btn.addEventListener("click",()=>openDetail(t.kode_tiket,btn));cell(btn).classList.add("text-right");body.append(tr);
    }
    $("empty-state").classList.toggle("hidden",data.items.length>0);$("empty-state").classList.toggle("flex",data.items.length===0);
    txt($("pagination-info"),total?`Menampilkan ${offset+1}–${offset+data.items.length} dari ${total} tiket`:"0 tiket");
    txt($("directory-status"),($("filter-sla").value === "overdue" ? "Filter SLA Terlampaui · " : "")+"Data Supabase · Terakhir diperbarui: "+date(new Date()));paging();
  }
  // #AJAX - Ambil daftar tiket terbaru; abaikan respons pencarian yang sudah usang.
  async function load(){
    if(!ready)return;
    clearTimeout(timer);const ticketSeq=++seq;
    $("ticket-table-body").replaceChildren();$("empty-state").classList.add("hidden");$("empty-state").classList.remove("flex");
    txt($("pagination-info"),"Memuat data...");txt($("directory-status"),"Memuat data Supabase...");paging(true);
    try{const data=await HelpdeskAPI.manage(payload());if(ticketSeq===seq)render(data);}
    catch(e){if(ticketSeq!==seq)return;txt($("pagination-info"),"Data belum tersedia");failure(e,$("directory-status"));paging(true);}
  }
  // #DEBOUNCE - Tunda pencarian agar tidak mengirim permintaan setiap ketukan tombol.
  function schedule(){clearTimeout(timer);offset=0;++seq;$("ticket-table-body").replaceChildren();$("empty-state").classList.add("hidden");paging(true);txt($("directory-status"),"Menunggu pencarian...");timer=setTimeout(load,300);}
  // #SIGNED_URL - Pastikan tautan foto berasal dari jalur Storage yang diizinkan.
  function safePhotoUrl(v){try{const url=new URL(v);const base=new URL(HELPDESK_CONFIG.url);return url.protocol==="https:"&&url.origin===base.origin&&url.pathname.startsWith("/storage/v1/object/sign/lampiran-pengaduan/")?url.href:null;}catch{return null;}}
  // #DETAIL_TIKET - Tampilkan rincian, riwayat, dan lampiran.
  function showDetail(t){
    txt($("modal-ticket-id"),t.kode_tiket);txt($("modal-ticket-title"),t.judul);txt($("modal-ticket-reporter"),t.email_pelapor);txt($("modal-ticket-unit"),t.nama_kategori||t.kategori);
    for(const [id,value,kind] of [["modal-ticket-priority",t.prioritas,"priority"],["modal-ticket-status",t.status,"status"]]){const b=badge(value,kind);txt($(id),b.textContent);$(id).dataset[kind==="status"?"badgeStatus":"badgePriority"]=b.textContent;}
    txt($("detail-description"),t.deskripsi);txt($("detail-sla"),`Target SLA: ${t.estimasi_jam ?? "—"} jam · ${date(t.sla_deadline)} · ${t.sla_terlampaui?"Terlampaui":"Belum terlampaui"}`);txt($("detail-quota"),`Kuota pelapor: ${t.kuota_tersedia ?? "—"}/3 tersedia`);
    const history=$("detail-history");history.replaceChildren();
    for(const h of t.riwayat||[]){const n=el("div","ubs-history-item");n.append(el("strong","",statusLabels[h.status_baru]||h.status_baru),el("small","",`${date(h.created_at)} · ${h.nama_petugas||"Sistem"} · ${h.tampil_ke_pelapor?"Publik":"Internal"}`),el("p","ubs-preserve",h.catatan||"—"));history.append(n);}
    if(!history.children.length)history.append(el("p","","Belum ada riwayat."));
    const photos=$("detail-photos");photos.replaceChildren();
    for(const f of t.lampiran||[]){const n=el("div","ubs-photo");const url=f.tersedia?safePhotoUrl(f.url):null;if(url){const a=el("a","","");a.href=url;a.target="_blank";a.rel="noopener noreferrer";const img=el("img","",null);img.alt=f.nama_file||"Lampiran foto";img.referrerPolicy="no-referrer";img.addEventListener("error",()=>{img.remove();txt(a,"Foto tidak dapat dimuat; perbarui detail.");});a.append(img,el("span","","Buka foto"));img.src=url;n.append(a);}else n.append(el("span","","Foto tidak tersedia"));n.append(el("span","",f.nama_file),el("small","",`${f.ukuran_byte ?? 0} byte`));photos.append(n);}
    if(!photos.children.length)photos.append(el("p","","Tidak ada lampiran foto."));
    actions.show(t);$("detail-content").hidden=false;txt($("detail-status"),"");
  }
  // #GET_DETAIL - Minta detail tiket dan buka modal.
  async function openDetail(code,trigger){
    if(actions.isBusy())return;if(trigger){lastFocus=trigger;actions.clearNotice();}actions.clear();currentTicket=code;const request=++detailSeq;
    const modal=$("ticket-modal");modal.classList.remove("hidden");modal.classList.add("flex");$("btn-close-modal").focus();
    $("detail-content").hidden=true;$("detail-photos").replaceChildren();$("detail-history").replaceChildren();txt($("modal-ticket-id"),code);txt($("modal-ticket-title"),"Detail tiket");
    for(const id of ["modal-ticket-reporter","modal-ticket-unit","modal-ticket-priority","modal-ticket-status"])txt($(id),"—");
    txt($("detail-status"),"Memuat detail...");
    try{const data=await HelpdeskAPI.manage({action:"detail",nomor:code});if(request===detailSeq)showDetail(data.tiket);}
    catch(e){if(request===detailSeq)failure(e,$("detail-status"));}
  }
  function close(){if(actions.isBusy())return;actions.clear();++detailSeq;currentTicket=null;$("ticket-modal").classList.add("hidden");$("ticket-modal").classList.remove("flex");$("detail-photos").replaceChildren();if(lastFocus?.isConnected)lastFocus.focus();else $("directory-refresh").focus();}
  // #SOFT_DELETE - Hubungkan form tindakan; backend tetap memeriksa hak akses admin.
  const actions=TicketActions.create({reloadDetail:openDetail,reloadList:load,closeDetail:close,allowDelete:true});
  $("btn-close-modal").addEventListener("click",close);$("btn-modal-ok").addEventListener("click",close);
  $("ticket-modal").addEventListener("click",e=>{if(e.target===$("ticket-modal"))close();});
  document.addEventListener("keydown",e=>{if(!currentTicket)return;if(e.key==="Escape")close();if(e.key==="Tab"){const f=Array.from($("ticket-modal").querySelectorAll("button,a[href],select,textarea,input")).filter(n=>!n.disabled&&n.getClientRects().length);if(!f.length)return;const first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
  $("detail-refresh").addEventListener("click",()=>{if(currentTicket)openDetail(currentTicket);});
  $("filter-search").addEventListener("input",schedule);
  for(const id of filters.slice(1))$(id).addEventListener("change",()=>{offset=0;load();});
  $("btn-reset-filter").addEventListener("click",()=>{for(const id of filters)$(id).value="";offset=0;load();});
  $("directory-refresh").addEventListener("click",load);$("page-prev").addEventListener("click",()=>{offset=Math.max(0,offset-limit);load();});$("page-next").addEventListener("click",()=>{if(offset+limit<total){offset+=limit;load();}});
  // #AUTH_EVENT - Muat daftar setelah verifikasi sesi dan tangani tautan dari notifikasi.
  document.addEventListener("ubs:management-verified",()=>{ready=true;const u=HelpdeskAPI.session()?.user;document.querySelectorAll("[data-admin-name]").forEach(n=>txt(n,u?.nama||"Pengguna Manajemen"));document.querySelectorAll("[data-admin-unit]").forEach(n=>txt(n,`${u?.identitas||"—"} · ${u?.role==="admin"?"Administrator":"Petugas"}`));load();
    const url=new URL(location.href), code=url.searchParams.get("ticket");
    if(code && /^UBS-[0-9A-F]{12}$/.test(code)) {
      url.searchParams.delete("ticket");
      history.replaceState(history.state,"",url.href);
      openDetail(code);
    }
  });
})();
