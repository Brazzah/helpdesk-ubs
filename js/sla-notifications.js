// #BAGIAN_FILE - Pusat notifikasi SLA v1.2: lonceng, dropdown, toast, dan polling.
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const button = $("sla-notification-button"), panel = $("admin-popover-notifications");
  if (!button || !panel) return;
  // #POLLING - Ukuran halaman API, interval 60 detik, dan kunci state sesi.
  const PAGE = 50, POLL = 60000, SEEN = "helpdesk_ubs_sla_seen_v12";
  const labels = {high:"Tinggi", medium:"Sedang", low:"Rendah"};
  const statuses = {open:"Diterima", "in-progress":"Sedang Diproses", "waiting-confirmation":"Menunggu Konfirmasi"};
  // #ANTI_SPAM_TOAST - Simpan tahap peringatan yang sudah ditampilkan dalam sesi.
  const seen = new Set();
  try { const saved = JSON.parse(sessionStorage.getItem(SEEN) || "[]"); if(Array.isArray(saved)) saved.filter(v=>typeof v==="string").forEach(v=>seen.add(v)); } catch {}
  let ready=false, busy=false, queued=false, lastCheck=0, items=[], displayCount=10, toast=null, toastKey=null, toastTimer, firstCheck=true;
  const text = (id,value) => { $(id).textContent = String(value); };
  function node(tag, cls, value){const e=document.createElement(tag);if(cls)e.className=cls;if(value!=null)e.textContent=String(value);return e;}
  function icon(value,cls=""){const e=node("span","material-symbols-outlined "+cls,value);e.setAttribute("aria-hidden","true");return e;}
  function detailUrl(t){return "direktori-tiket.html?ticket="+encodeURIComponent(t.kode_tiket);}
  // #FORMAT_SLA - Ubah selisih detik menjadi teks durasi.
  function duration(seconds){const mins=Math.ceil(Math.abs(seconds)/60);if(!mins)return "kurang dari 1 menit";const hours=Math.floor(mins/60);return [hours?hours+" jam":"",mins%60?mins%60+" menit":""].filter(Boolean).join(" ");}
  function timeText(t){return t.sla_state==="overdue"?"SLA terlampaui · "+duration(t.seconds_remaining):"Sisa SLA · "+duration(t.seconds_remaining);}
  // #VALIDASI_RESPONS - Periksa struktur respons notifikasi sebelum digunakan.
  function validate(data,offset){
    if(!data || !Array.isArray(data.items) || data.offset!==offset || data.limit!==PAGE || data.items.length>PAGE || ![data.total,data.near_due,data.overdue].every(n=>Number.isSafeInteger(n)&&n>=0) || data.total!==data.near_due+data.overdue || !Number.isFinite(Date.parse(data.checked_at)))throw new Error("Format notifikasi tidak valid.");
    for(const t of data.items)if(!t || typeof t.id!=="string" || typeof t.judul!=="string" || !/^UBS-[0-9A-F]{12}$/.test(t.kode_tiket) || !Object.hasOwn(labels,t.prioritas) || !Object.hasOwn(statuses,t.status) || !["near_due","overdue"].includes(t.sla_state) || !Number.isFinite(t.seconds_remaining))throw new Error("Format tiket notifikasi tidak valid.");
    return data;
  }
  function message(value,error=false){const n=$("sla-notification-status");n.textContent=value;n.dataset.error=String(error);}
  // #DROPDOWN_SLA - Render jumlah tiket, daftar peringatan, dan tautan detail.
  function render(){
    const list=$("sla-notification-list"); list.replaceChildren();
    for(const t of items.slice(0,displayCount)){
      const cls=t.sla_state==="overdue"?"late":"near";
      const a=node("a","ubs-sla-row");a.href=detailUrl(t);
      const img=node("span","ubs-sla-row-icon "+cls);img.append(icon(cls==="late"?"warning":"schedule"));
      const body=node("span","ubs-sla-row-body");body.append(node("span","ubs-sla-row-title",t.judul),node("span","ubs-sla-row-meta",t.kode_tiket+" · "+labels[t.prioritas]+" · "+statuses[t.status]),node("span","ubs-sla-row-time "+cls,timeText(t)));
      a.append(img,body,icon("chevron_right","ubs-sla-row-arrow"));list.append(a);
    }
    $("sla-notification-more").hidden=items.length<=displayCount;
  }
  // #TOAST - Tutup notifikasi toast aktif dan bersihkan timer.
  function closeToast(){clearTimeout(toastTimer);if(toast){toast.remove();toast=null;toastKey=null;}}
  // #TOAST_SLA - Tampilkan peringatan untuk kondisi SLA baru.
  function notify(newItems){
    if(!newItems.length)return;
    closeToast();const t=newItems[0],cls=t.sla_state==="overdue"?"late":"near";
    toastKey=t.id+":"+t.sla_state;toast=node("aside","ubs-sla-toast");toast.setAttribute("role","status");toast.setAttribute("aria-live","polite");
    const head=node("div","ubs-sla-toast-head"),img=node("span","ubs-sla-toast-icon "+cls);img.append(icon(cls==="late"?"warning":"schedule"));
    const body=node("div","ubs-sla-toast-body");body.append(node("strong","",cls==="late"?"SLA Terlampaui":"SLA Hampir Terlampaui"),node("p","",t.judul),node("p","ubs-sla-row-time "+cls,timeText(t)));
    if(newItems.length>1)body.append(node("p","",`Dan ${newItems.length-1} peringatan baru lainnya.`));
    const close=node("button","ubs-sla-toast-close");close.type="button";close.setAttribute("aria-label","Tutup peringatan SLA");close.append(icon("close"));close.addEventListener("click",closeToast);head.append(img,body,close);
    const a=node("a","","Lihat detail tiket");a.href=detailUrl(t);toast.append(head,a);document.body.append(toast);toastTimer=setTimeout(closeToast,12000);
  }
  // #POLLING - Ambil ringkasan dan daftar dari backend, lalu sinkronkan state sesi.
  async function refresh(){
    if(!ready||document.hidden)return;
    if(busy){queued=true;return;}
    if(!HelpdeskAPI.session()?.access_token)return;
    busy=true;queued=false;$("sla-notification-refresh").disabled=true;
    const loginOverdue=firstCheck && !!$("sla-alert") && sessionStorage.getItem("helpdesk_ubs_sla_login_pending")==="1";
    try{
      const summary=validate(await HelpdeskAPI.manage({action:"sla-notifications",limit:PAGE,offset:0}),0);
      const map=new Map(summary.items.map(t=>[t.id,t]));
      // Read every page for notifications; display 10 at a time locally.
      for(let offset=PAGE;offset<summary.total && offset<=1000000;offset+=PAGE){
        const data=validate(await HelpdeskAPI.manage({action:"sla-notifications",limit:PAGE,offset}),offset);
        for(const t of data.items)map.set(t.id,t);
        if(data.items.length<PAGE)break;
      }
      if(!HelpdeskAPI.session()?.access_token)return;
      items=Array.from(map.values()).sort((a,b)=>Date.parse(a.sla_deadline)-Date.parse(b.sla_deadline)||a.id.localeCompare(b.id));
      const badge=$("sla-notification-count");badge.hidden=summary.total===0;badge.textContent=summary.total>99?"99+":String(summary.total);badge.dataset.state=summary.overdue?"late":"near";
      button.setAttribute("aria-label",`Notifikasi SLA: ${summary.total} tiket, ${summary.near_due} mendekati tenggat, ${summary.overdue} terlambat`);
      text("sla-near-count",summary.near_due);text("sla-late-count",summary.overdue);
      message(summary.total?`Terakhir diperiksa ${new Intl.DateTimeFormat("id-ID",{timeZone:"Asia/Jakarta",hour:"2-digit",minute:"2-digit"}).format(new Date(summary.checked_at))} WIB`:"Tidak ada pengaduan yang memerlukan peringatan SLA.");
      render();
      const fresh=[];
      for(const t of items){const key=t.id+":"+t.sla_state;if(!seen.has(key)){seen.add(key);if(!(loginOverdue && t.sla_state==="overdue"))fresh.push(t);}}
      try{sessionStorage.setItem(SEEN,JSON.stringify([...seen]));}catch{}
      if(toast && !items.some(t=>t.id+":"+t.sla_state===toastKey))closeToast();
      notify(fresh);firstCheck=false;lastCheck=Date.now();
    }catch(e){
      if(e.status===401||e.status===403||!HelpdeskAPI.session()?.access_token){closeToast();HelpdeskAPI.logout();return;}
      message("Notifikasi belum dapat diperbarui. Data terakhir mungkin tidak mutakhir.",true);
    }finally{busy=false;$("sla-notification-refresh").disabled=false;if(queued){queued=false;refresh();}}
  }
  // #AUTH_EVENT - Mulai pemantauan setelah verifikasi; refresh saat tiket berubah.
  document.addEventListener("ubs:management-verified",()=>{ready=true;refresh();});
  document.addEventListener("ubs:ticket-changed",refresh);
  $("sla-notification-refresh").addEventListener("click",refresh);
  $("sla-notification-more").addEventListener("click",()=>{displayCount+=10;render();});
  button.addEventListener("click",()=>{if(!panel.classList.contains("hidden")&&Date.now()-lastCheck>=POLL)refresh();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.classList.contains("hidden")){toggleAdminPopover("");button.focus();}});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&Date.now()-lastCheck>=POLL)refresh();});
  setInterval(refresh,POLL);
})();
