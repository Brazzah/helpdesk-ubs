// #BAGIAN_FILE - Pengujian lokal dengan data atau respons simulasi; bukan bukti pengujian live.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const { createServer } = require('./dev-server.cjs');
const origin='http://127.0.0.1:5501';
const dummy='a'.repeat(64);
const ticket={kode_tiket:'UBS-ABCDEF123456',kode_pelacakan:'A'.repeat(32),kategori:'fasilitas',judul:'AC ruang kelas rusak',prioritas:'medium',estimasi_jam:12,status:'open',created_at:'2026-12-14T10:00:00Z',kuota_tersedia:2};
let calls=0;
const server=createServer({key:'sb_publishable_mock',testKey:dummy,upstreamFetch:async(url,opts)=>{
  calls++;
  assert.equal(opts.headers['x-test-key'],dummy);
  assert.equal(opts.headers.apikey,'sb_publishable_mock');
  const body=JSON.parse(opts.body);
  if(url.endsWith('submit-ticket')) {
    assert.equal(body.kategori,'fasilitas');assert.equal(body.urgensi,'low');assert.equal(body.email,'uji@example.com');assert.equal(body.turnstile_token,'mock-token');
    return Response.json({success:true,tiket:ticket},{status:201});
  }
  if(body.kode==='0'.repeat(32)) return Response.json({success:false,message:'Kode salah'},{status:404});
  assert.equal(body.nomor,ticket.kode_tiket);
  const {kode_pelacakan,...rest}=ticket;
  return Response.json({success:true,tiket:{...rest,status:'resolved',kuota_tersedia:3,riwayat:[{status_baru:'resolved',catatan:'Selesai',created_at:ticket.created_at}],lampiran:[]}});
}});
(async()=>{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(5501,'127.0.0.1',resolve)});
  const context={window:{},location:{origin},fetch:(url,opts)=>fetch(origin+url,{...opts,headers:{...opts.headers,Origin:origin}}),Date,Error};
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../js/civitas-api.js'),'utf8'),context);
  const input={email:' UJI@example.com ',kategori:'Fasilitas & IT Kampus',urgensi:'Rendah',judul:'AC ruang kelas rusak',deskripsi:'AC tidak berfungsi.',turnstile_token:'mock-token'};
  const t=await context.window.buatTiket(input);assert.equal(t.kuota,2);assert.equal(t.prioritas,'Sedang');assert.equal(t.kode,ticket.kode_pelacakan);assert.equal(t.targetSla,'2026-12-14T22:00:00.000Z');
  const tracked=await context.window.lacakTiket({nomor:t.nomor,kode:t.kode});assert.equal(tracked.status,'Selesai');assert.equal(tracked.kuota,3);assert.equal(tracked.riwayat[0].catatan,'Selesai');
  await assert.rejects(context.window.lacakTiket({nomor:t.nomor,kode:'0'.repeat(32)}),/Kode salah/);
  await assert.rejects(context.window.buatTiket({...input,email:'bad'}),/Periksa/);
  await assert.rejects(context.window.buatTiket({...input,turnstile_token:''}),/verifikasi keamanan/);
  assert.equal(calls,3);
  const denied=await fetch(origin+'/dev-api/submit-ticket',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://other.example'},body:'{}'});assert.equal(denied.status,403);
  const noOrigin=await fetch(origin+'/dev-api/submit-ticket',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(noOrigin.status,403);
  const deniedFile=await fetch(origin+'/scripts/dev-server.cjs');assert.equal(deniedFile.status,404);
  const page=await fetch(origin+'/beranda-pengaduan.html');assert.equal(page.status,200);const html=await page.text();assert.ok(html.includes('js/civitas-api.js'));assert.ok(!html.includes('tiket-demo.js'));assert.ok(!html.includes(dummy));
  const js=await fetch(origin+'/js/civitas-api.js');assert.equal(js.status,200);assert.ok(!(await js.text()).includes(dummy));
  assert.equal(calls,3);
  console.log('PASS: submit, mapping, tracking, invalid token, validation, origin check, static file allowlist, secret not in frontend');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
