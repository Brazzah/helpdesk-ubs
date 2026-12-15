(() => {
  "use strict";
  const labels = {open:"Diterima", "in-progress":"Sedang Diproses", "waiting-confirmation":"Menunggu Konfirmasi", resolved:"Selesai"};
  const transitions = {open:["in-progress"], "in-progress":["waiting-confirmation","resolved"], "waiting-confirmation":["in-progress","resolved"], resolved:["in-progress"]};
  function create({reloadDetail, reloadList, closeDetail, allowDelete}) {
    const $ = id => document.getElementById(id);
    let ticket = null, busy = false, blocked = false;
    const status = $("action-status"), note = $("action-note"), pub = $("action-public"), reason = $("delete-reason"), confirm = $("delete-confirm");
    const msg = (text, kind="info") => { const n=$("action-message"); n.textContent=text; n.dataset.kind=kind; };
    const listMsg = text => { $("ticket-action-notice").textContent=text; };
    function sync() {
      const valid = !!ticket && !!transitions[ticket.status];
      const canDelete = valid && allowDelete && ticket.status === "resolved" && HelpdeskAPI.session()?.user?.role === "admin";
      $("ticket-actions").hidden = !valid;
      $("delete-section").hidden = !canDelete;
      const lock = busy || blocked || !valid;
      for (const n of [status,note,pub,reason,confirm]) n.disabled=lock;
      $("action-save").disabled=lock || (!note.value.trim() && status.value===ticket?.status) || note.value.trim().length>2000;
      $("action-delete").disabled=lock || !canDelete || !confirm.checked || reason.value.trim().length<3 || reason.value.trim().length>500;
      for (const id of ["btn-close-modal","btn-modal-ok","detail-refresh"]) $(id).disabled=busy;
      $("ticket-modal").setAttribute("aria-busy",String(busy));
    }
    function clear() { ticket=null; blocked=false; msg(""); sync(); }
    function show(t) {
      ticket=t; blocked=false; status.replaceChildren();
      for(const s of [t.status,...(transitions[t.status]||[])]) {
        const o=document.createElement("option");o.value=s;o.textContent=labels[s]+(s===t.status?" (tetap / tambah catatan)":"");status.append(o);
      }
      status.value=t.status;note.value="";pub.checked=true;reason.value="";confirm.checked=false;sync();
    }
    function invalid(e) {
      if(e.status===401||!HelpdeskAPI.session()?.access_token){HelpdeskAPI.logout();return;}
      // A transport error may occur after the database committed. Reload before retrying.
      blocked=true;
      msg((e.message||"Permintaan gagal.")+" Perbarui detail sebelum mencoba lagi.","error");
    }
    async function submit(kind) {
      if(busy||blocked||!ticket)return;
      sync();
      if($(kind==="delete"?"action-delete":"action-save").disabled)return;
      const code=ticket.kode_tiket;
      const payload=kind==="delete"?{action:"delete",nomor:code,alasan:reason.value.trim()}:{action:"update-status",nomor:code,status:status.value,catatan:note.value.trim()||null,tampil_ke_pelapor:pub.checked};
      if(kind!=="delete"&&![ticket.status,...transitions[ticket.status]].includes(payload.status))return;
      busy=true;sync();msg("Menyimpan perubahan...");
      let data;
      try { data=await HelpdeskAPI.manage(payload); }
      catch(e){busy=false;invalid(e);sync();return;}
      busy=false;sync();
      if(kind==="delete") {
        closeDetail();listMsg("Tiket "+code+" berhasil dihapus dari daftar. Data audit tetap tersimpan.");reloadList();return;
      }
      const summary="Status/catatan berhasil disimpan. Kuota tersedia: "+(data.tiket?.kuota_tersedia??"—")+"/3.";
      listMsg(summary);reloadList();
      // Load the authoritative detail again, including fresh history, quota and attachment links.
      await reloadDetail(code);
      if(ticket?.kode_tiket===code)msg(summary,"success");
    }
    for(const n of [status,note,pub,reason,confirm]) {n.addEventListener("input",sync);n.addEventListener("change",sync);}
    $("action-save").addEventListener("click",()=>submit("update"));
    $("action-delete").addEventListener("click",()=>submit("delete"));
    clear();
    return {show,clear,isBusy:()=>busy,clearNotice:()=>listMsg("")};
  }
  window.TicketActions=Object.freeze({create});
})();
