// #BAGIAN_FILE - Aksi penanganan tiket: transisi status, catatan, respons email, dan soft delete.
(() => {
  "use strict";
  const labels = {open:"Diterima", "in-progress":"Sedang Diproses", "waiting-confirmation":"Menunggu Konfirmasi", resolved:"Selesai"};
  // #TRANSISI_STATUS - Aturan pilihan status di UI; server tetap memvalidasi transisi.
  const transitions = {open:["in-progress"], "in-progress":["waiting-confirmation","resolved"], "waiting-confirmation":["in-progress","resolved"], resolved:["in-progress"]};
  // #EMAIL_RESULT - Terjemahkan status pengiriman email menjadi pesan informatif.
  function emailResult(result) {
    switch (result?.status) {
      case "sent": return {text:"Notifikasi email diterima layanan pengiriman.",kind:"success"};
      case "not_required": return {text:"Tidak ada notifikasi email (pembaruan internal).",kind:"success"};
      case "not_enabled": return {text:"Email tidak dikirim: layanan notifikasi dinonaktifkan.",kind:"warning"};
      case "not_sent":
        if (result.code === "EMAIL_LIMIT_REACHED") return {text:"Email tidak dikirim: batas pengiriman tercapai.",kind:"warning"};
        if (result.code === "RECIPIENT_NOT_ALLOWED") return {text:"Email tidak dikirim: penerima belum diizinkan.",kind:"warning"};
        if (result.code === "SERVICE_BUSY") return {text:"Email tidak dikirim: layanan sedang sibuk.",kind:"warning"};
        return {text:"Email tidak dikirim. Periksa layanan notifikasi.",kind:"warning"};
      default: return {text:"Hasil pengiriman email belum dapat dipastikan. Jangan menyimpan ulang hanya untuk mengirim email.",kind:"warning"};
    }
  }
  // #FORM_TINDAKAN - Hubungkan elemen form dan state tindakan tiket.
  function create({reloadDetail, reloadList, closeDetail, allowDelete}) {
    const $ = id => document.getElementById(id);
    let ticket = null, busy = false, blocked = false;
    const status = $("action-status"), note = $("action-note"), pub = $("action-public"), reason = $("delete-reason"), confirm = $("delete-confirm");
    const msg = (text, kind="info") => { const n=$("action-message"); n.textContent=text; n.dataset.kind=kind; };
    const listMsg = (text, kind="success") => { const n=$("ticket-action-notice"); n.textContent=text; n.dataset.kind=kind; };
    // #HAK_AKSES_UI - Atur tombol dan form sesuai status, peran, validasi, dan state proses.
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
    // #OPSI_STATUS - Bangun pilihan status serta reset catatan dan konfirmasi.
    function show(t) {
      ticket=t; blocked=false; status.replaceChildren();
      for(const s of [t.status,...(transitions[t.status]||[])]) {
        const o=document.createElement("option");o.value=s;o.textContent=labels[s]+(s===t.status?" (tetap / tambah catatan)":"");status.append(o);
      }
      status.value=t.status;note.value="";pub.checked=true;reason.value="";confirm.checked=false;sync();
    }
    // #ERROR_API - Tangani error dan wajibkan muat ulang detail sebelum mencoba ulang.
    function invalid(e) {
      if(e.status===401||!HelpdeskAPI.session()?.access_token){HelpdeskAPI.logout();return;}
      // A transport error may occur after the database committed. Reload before retrying.
      blocked=true;
      msg((e.message||"Permintaan gagal.")+" Perbarui detail sebelum mencoba lagi.","error");
    }
    // #UPDATE_SOFT_DELETE - Kirim status/catatan atau alasan penghapusan melalui API.
    async function submit(kind) {
      if(busy||blocked||!ticket)return;
      sync();
      if($(kind==="delete"?"action-delete":"action-save").disabled)return;
      const code=ticket.kode_tiket;
      const payload=kind==="delete"?{action:"delete",nomor:code,alasan:reason.value.trim()}:{action:"update-status",nomor:code,status:status.value,catatan:note.value.trim()||null,tampil_ke_pelapor:pub.checked};
      if(kind!=="delete"&&![ticket.status,...transitions[ticket.status]].includes(payload.status))return;
      busy=true;sync();
      // #EMAIL_PROGRES - Beri pesan proses apabila status berubah atau terdapat catatan publik.
      const expectsEmail=kind!=="delete" && (payload.status!==ticket.status || (payload.tampil_ke_pelapor && !!payload.catatan));
      msg(expectsEmail ? "Menyimpan perubahan dan memproses notifikasi email..." : "Menyimpan perubahan...");
      let data;
      try { data=await HelpdeskAPI.manage(payload); }
      catch(e){busy=false;invalid(e);sync();return;}
      busy=false;sync();
      document.dispatchEvent(new CustomEvent("ubs:ticket-changed"));
      // #SOFT_DELETE - Tutup detail dan muat ulang daftar setelah backend berhasil menyembunyikan tiket.
      if(kind==="delete") {
        closeDetail();listMsg("Tiket "+code+" berhasil dihapus dari daftar. Data audit tetap tersimpan.");reloadList();return;
      }
      // #HASIL_UPDATE - Tampilkan hasil simpan dan hasil pengiriman email secara terpisah.
      const email=emailResult(data.email_notification);
      const summary="Status/catatan berhasil disimpan. Kuota tersedia: "+(data.tiket?.kuota_tersedia??"—")+"/3.\n"+email.text;
      listMsg(summary,email.kind);reloadList();
      // Load authoritative detail again; retain list notice even when detail fails.
      await reloadDetail(code);
      if(ticket?.kode_tiket===code)msg(summary,email.kind);
    }
    for(const n of [status,note,pub,reason,confirm]) {n.addEventListener("input",sync);n.addEventListener("change",sync);}
    $("action-save").addEventListener("click",()=>submit("update"));
    $("action-delete").addEventListener("click",()=>submit("delete"));
    clear();
    return {show,clear,isBusy:()=>busy,clearNotice:()=>listMsg("")};
  }
  window.TicketActions=Object.freeze({create});
})();
