// #BAGIAN_FILE - Antrean prioritas: data aktif dari server, hitung tampilan sisa SLA, dan tindakan tiket.
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const statusLabels = {open:"Diterima", "in-progress":"Sedang Diproses", "waiting-confirmation":"Menunggu Konfirmasi", resolved:"Selesai"};
  const priorities = {high:"Tinggi", medium:"Sedang", low:"Rendah"};
  // #PAGINATION - Atur batas halaman dan state prioritas.
  const limit = 20;
  let offset = 0, seq = 0, detailSeq = 0, currentTicket = null, lastFocus = null, ready = false, priority = "all", hasNext = false;
  const txt = (n,v) => n.textContent = v ?? "—";
  const el = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; if (text != null) txt(n,text); return n; };
  const date = v => { const d = new Date(v); return v && Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}).format(d)+" WIB" : "—"; };
  function badge(value,kind) { const b=el("span","admin-ticket-badge rounded px-space-sm py-space-xs font-label-md text-label-md", (kind==="status"?statusLabels:priorities)[value]||"—"); b.dataset[kind==="status"?"badgeStatus":"badgePriority"]=b.textContent; return b; }
  function failure(e,node) { if([401,403].includes(e.status)||!HelpdeskAPI.session()?.access_token){HelpdeskAPI.logout();return;} txt(node,e.message||"Permintaan gagal. Coba lagi."); }
  // #STATUS_AKTIF - Daftar status yang masih membutuhkan penanganan.
  const active = new Set(["open","in-progress","waiting-confirmation"]);
  function paging(busy=false) { $("page-prev").disabled=busy||offset===0; $("page-next").disabled=busy||!hasNext; txt($("page-number"),Math.floor(offset/limit)+1); }
  // #SLA_COUNTDOWN - Hitung teks sisa waktu atau keterlambatan dari deadline server.
  function remaining(t) {
    const ms = Date.parse(t.sla_deadline) - Date.now();
    if (!Number.isFinite(ms)) return {text:"Batas waktu tidak tersedia",late:false};
    if (t.sla_terlampaui || ms < 0) {
      const minutes = Math.max(0, Math.floor(-ms/60000));
      const days = Math.floor(minutes/1440);
      const hours = Math.floor(minutes/60)%24;
      return {text:"SLA Terlampaui",late:true,elapsed:"Terlambat " + (days ? days+" hari " : "") + hours+" jam "+minutes%60+" menit"};
    }
    const minutes = Math.ceil(ms/60000);
    return {text: Math.floor(minutes/60)+" jam "+minutes%60+" menit tersisa",late:false};
  }
  // #FIFO - Tampilkan antrean aktif berdasarkan urutan prioritas dari backend.
  function render(data) {
    if(!Array.isArray(data.items)||!data.statistik||["aktif","high_aktif","sla_terlampaui"].some(k=>!Number.isSafeInteger(data.statistik[k])||data.statistik[k]<0)) throw new Error("Format data antrean tidak valid.");
    const stats=data.statistik;
    txt($("queue-active"),stats.aktif);txt($("queue-high"),stats.high_aktif);txt($("queue-overdue"),stats.sla_terlampaui);
    // Backend priority order guarantees resolved rows come after all active rows.
    // Look ahead one row to avoid a blank next page when only resolved rows remain.
    const tickets=data.items.filter(t=>active.has(t.status));
    hasNext=tickets.length>limit;
    const page=tickets.slice(0,limit);
    if(!page.length&&offset>0){offset=0;load();return;}
    const container=$("ticketCardsContainer");container.replaceChildren();
    for(const [i,t] of page.entries()){
      const card=el("article","ubs-queue-card bg-surface-container-lowest rounded-xl p-space-md shadow-sm admin-hover-card");card.dataset.priority=t.prioritas;
      const top=el("div","ubs-queue-top");const left=el("div","ubs-queue-tabs");
      left.append(el("span","font-semibold text-primary",`${offset+i+1}. ${t.kode_tiket}`),badge(t.prioritas,"priority"),badge(t.status,"status"));
      const rem=remaining(t);const sla=el("div","ubs-queue-sla");sla.dataset.late=String(rem.late);sla.append(el("strong","",rem.text),el("span","",`Target: ${t.estimasi_jam ?? "—"} jam`));
      if(rem.elapsed) sla.append(el("span","ubs-sla-elapsed",rem.elapsed));
      top.append(left,sla);
      const title=el("h2","ubs-queue-title",t.judul);
      const meta=el("p","text-body-sm text-on-surface-variant",`${t.nama_kategori||t.kategori||"—"} · Masuk ${date(t.created_at)}`);
      const bottom=el("div","ubs-queue-top");bottom.append(el("span","text-body-sm text-on-surface-variant",`Deadline: ${date(t.sla_deadline)}`));
      const button=el("button","ubs-directory-button","Detail Tiket");button.type="button";button.addEventListener("click",()=>openDetail(t.kode_tiket,button));bottom.append(button);card.append(top,title,meta,bottom);container.append(card);
    }
    $("queue-empty").hidden=page.length>0;
    txt($("queue-page-info"),page.length?`Menampilkan ${offset+1}–${offset+page.length} tiket aktif${priority==="all"?" dari "+stats.aktif:""}`:"0 tiket aktif");
    txt($("queue-status"),"Data Supabase · Terakhir diperbarui: "+date(new Date()));paging();
  }
  // #AJAX - Minta daftar tiket dengan sort priority dan filter pilihan.
  async function load(){
    if(!ready)return;
    const request=++seq;hasNext=false;paging(true);$("queue-empty").hidden=true;$("ticketCardsContainer").replaceChildren();
    txt($("queue-page-info"),"Memuat data...");txt($("queue-status"),"Memuat data Supabase...");
    for(const k of ["active","high","overdue"])txt($("queue-"+k),"—");
    const payload={action:"list",sort:"priority",limit:limit+1,offset};if(priority!=="all")payload.prioritas=priority;
    try{const data=await HelpdeskAPI.manage(payload);if(request===seq)render(data);}
    catch(e){if(request!==seq)return;txt($("queue-page-info"),"Data belum tersedia");failure(e,$("queue-status"));paging(true);}
  }
  // #SIGNED_URL - Periksa asal dan jalur tautan foto privat.
  function safePhotoUrl(v){try{const url=new URL(v);const base=new URL(HELPDESK_CONFIG.url);return url.protocol==="https:"&&url.origin===base.origin&&url.pathname.startsWith("/storage/v1/object/sign/lampiran-pengaduan/")?url.href:null;}catch{return null;}}
  // #DETAIL_TIKET - Render detail, riwayat dan lampiran.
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
  function close(){if(actions.isBusy())return;actions.clear();++detailSeq;currentTicket=null;$("ticket-modal").classList.add("hidden");$("ticket-modal").classList.remove("flex");$("detail-photos").replaceChildren();if(lastFocus?.isConnected)lastFocus.focus();else $("queue-refresh").focus();}
  // #UPDATE_STATUS - Hubungkan tindakan tiket; penghapusan tidak disediakan pada halaman ini.
  const actions=TicketActions.create({reloadDetail:openDetail,reloadList:load,closeDetail:close,allowDelete:false});
  $("btn-close-modal").addEventListener("click",close);$("btn-modal-ok").addEventListener("click",close);
  $("ticket-modal").addEventListener("click",e=>{if(e.target===$("ticket-modal"))close();});
  document.addEventListener("keydown",e=>{if(!currentTicket)return;if(e.key==="Escape")close();if(e.key==="Tab"){const f=Array.from($("ticket-modal").querySelectorAll("button,a[href],select,textarea,input")).filter(n=>!n.disabled&&n.getClientRects().length);if(!f.length)return;const first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
  $("detail-refresh").addEventListener("click",()=>{if(currentTicket)openDetail(currentTicket);});
  // #FILTER_PRIORITAS - Hubungkan tombol filter prioritas.
  const tabs=Array.from($("filterTabs").querySelectorAll("button[data-filter]"));
  for(const tab of tabs)tab.addEventListener("click",()=>{priority=tab.dataset.filter;offset=0;for(const b of tabs)b.setAttribute("aria-pressed",String(b===tab));load();});
  $("queue-refresh").addEventListener("click",load);
  $("page-prev").addEventListener("click",()=>{offset=Math.max(0,offset-limit);load();});
  $("page-next").addEventListener("click",()=>{if(hasNext){offset+=limit;load();}});
  // #AUTH_EVENT - Muat antrean setelah verifikasi sesi.
  document.addEventListener("ubs:management-verified",()=>{ready=true;const u=HelpdeskAPI.session()?.user;document.querySelectorAll("[data-admin-name]").forEach(n=>txt(n,u?.nama||"Pengguna Manajemen"));document.querySelectorAll("[data-admin-unit]").forEach(n=>txt(n,`${u?.identitas||"—"} · ${u?.role==="admin"?"Administrator":"Petugas"}`));load();});
})();
