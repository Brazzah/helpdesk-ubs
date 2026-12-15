
function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty("EMAIL_SERVICE_KEY");

    if (!e || !e.postData || e.postData.length > 4096) {
      return jsonResponse({
        success: false,
        code: "INVALID_REQUEST"
      });
    }

    const data = JSON.parse(e.postData.contents);

    if (!secret || data.secret !== secret) {
      return jsonResponse({
        success: false,
        code: "UNAUTHORIZED"
      });
    }


const email = String(data.email || "")
  .trim().toLowerCase();

const allowAll =
  props.getProperty("EMAIL_ALLOW_ALL") === "true";

const allowed = (
  props.getProperty("ALLOWED_RECIPIENTS") || ""
).split(",").map(v => v.trim().toLowerCase());

// Validasi format satu alamat email
if (
  email.length > 254 ||
  !/^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)
) {
  return jsonResponse({
    success: false,
    code: "INVALID_EMAIL"
  });
}

// Pembatasan penerima jika mode publik nonaktif
if (!allowAll && !allowed.includes(email)) {
  return jsonResponse({
    success: false,
    code: "RECIPIENT_NOT_ALLOWED"
  });
}


    const nomor = String(data.kode_tiket || "");
    const kode = String(data.kode_pelacakan || "");

    const kategoriMap = {
      akademik: "Akademik & SIAKAD",
      fasilitas: "Fasilitas & IT Kampus",
      administrasi: "Administrasi & Keuangan",
      perpustakaan: "Layanan Perpustakaan"
    };

    const kategori = kategoriMap[data.kategori];
    const prioritas = data.prioritas;
    const sla = Number(data.estimasi_jam);
    const kuota = Number(data.kuota_tersedia);

    if (
      !/^UBS-[0-9A-F]{12}$/.test(nomor) ||
      !/^[0-9A-F]{32}$/.test(kode) ||
      !Object.hasOwn(kategoriMap, data.kategori) ||
      !["high", "medium", "low"].includes(prioritas) ||
      ![2, 12, 24].includes(sla) ||
      ![0, 1, 2, 3].includes(kuota)
    ) {
      return jsonResponse({
        success: false,
        code: "INVALID_TICKET"
      });
    }

    // Batasi pengiriman untuk kebutuhan demo.
    const lock = LockService.getScriptLock();

    if (!lock.tryLock(5000)) {
      return jsonResponse({
        success: false,
        code: "SERVICE_BUSY"
      });
    }

    try {
      const today = Utilities.formatDate(
        new Date(),
        "Asia/Jakarta",
        "yyyy-MM-dd"
      );

      const savedDate = props.getProperty("EMAIL_DATE");

      const sent = savedDate === today
        ? Number(props.getProperty("EMAIL_COUNT") || 0)
        : 0;

      if (sent >= 20 || MailApp.getRemainingDailyQuota() < 1) {
        return jsonResponse({
          success: false,
          code: "EMAIL_LIMIT_REACHED"
        });
      }

      props.setProperties({
        EMAIL_DATE: today,
        EMAIL_COUNT: String(sent + 1)
      });

      const html = buatNota(
        nomor, kode, kategori, prioritas, sla, kuota
      );

      MailApp.sendEmail({
        to: email,
        subject: "Bukti Pengaduan - " + nomor,
        name: "Helpdesk UBS - Demo",
        body:
          "Pengaduan Anda telah diterima.\n\n" +
          "Nomor tiket: " + nomor + "\n" +
          "Kode pelacakan: " + kode + "\n" +
          "Prioritas: " + prioritas + "\n" +
          "Target SLA: " + sla + " jam\n" +
          "Sisa kuota: " + kuota + "/3\n\n" +
          "Lacak di https://helpdesk-ubs.vercel.app/",
        htmlBody: html
      });

      return jsonResponse({
        success: true,
        code: "EMAIL_SENT"
      });

    } finally {
      lock.releaseLock();
    }

  } catch (error) {
    return jsonResponse({
      success: false,
      code: "EMAIL_SERVICE_ERROR"
    });
  }
}

function buatNota(nomor, kode, kategori, prioritas, sla, kuota) {
  return `
    <div style="font-family:Arial,sans-serif;
                max-width:600px;margin:auto;
                border:1px solid #ddd;border-radius:12px;
                overflow:hidden;background:#ffffff;">

      <div style="background:#5e5651;color:white;
                  padding:28px;text-align:center;">
        <h2 style="margin:0;">HelpDesk UBS</h2>
        <p>Universitas Bani Saleh</p>
        <b>BUKTI PENERIMAAN PENGADUAN</b>
      </div>

      <div style="padding:25px;color:#333;">
        <h3 style="color:#15803d;">
          Pengaduan Berhasil Diterima
        </h3>

        <p>Halo Civitas UBS,</p>
        <p>Pengaduan Anda telah diterima oleh sistem.</p>

        <div style="background:#f5f5f5;padding:20px;
                    border-radius:8px;">
          <p>Nomor Tiket</p>
          <h2>${nomor}</h2>

          <p>Kode Pelacakan Pribadi</p>
          <b style="font-family:monospace;
                    overflow-wrap:anywhere;">${kode}</b>
        </div>

        <table style="width:100%;margin-top:20px;
                      border-collapse:collapse;">
          <tr>
            <td style="padding:10px;">Kategori</td>
            <td><b>${kategori}</b></td>
          </tr>
          <tr>
            <td style="padding:10px;">Prioritas</td>
            <td><b>${prioritas.toUpperCase()}</b></td>
          </tr>
          <tr>
            <td style="padding:10px;">Target SLA</td>
            <td><b>${sla} jam</b></td>
          </tr>
          <tr>
            <td style="padding:10px;">Status</td>
            <td><b>Diterima</b></td>
          </tr>
          <tr>
            <td style="padding:10px;">Sisa Kuota</td>
            <td><b>${kuota}/3</b></td>
          </tr>
        </table>

        <div style="text-align:center;margin:25px 0;">
          <a href="https://helpdesk-ubs.vercel.app/"
             style="background:#5e5651;color:white;
                    padding:14px 24px;border-radius:8px;
                    text-decoration:none;display:inline-block;">
            Lacak Pengaduan
          </a>
        </div>

        <p style="font-size:13px;color:#666;">
          Simpan nomor tiket dan kode pelacakan.
          Jangan membagikan kode pribadi kepada orang lain.
          Jika Anda tidak membuat pengaduan ini,
          abaikan email tersebut.
        </p>
      </div>

      <div style="background:#f5f5f5;padding:18px;
                  text-align:center;font-size:12px;">
        Helpdesk Universitas Bani Saleh<br>
        Demonstrasi Project Pemrograman Web
      </div>
    </div>
  `;
}
