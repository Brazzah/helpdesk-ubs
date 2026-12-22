// #BAGIAN_FILE - Pengujian lokal dengan data atau respons simulasi; bukan bukti pengujian live.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const url='https://gofsiqbyllojpleoomtd.supabase.co';
const ticket={kode_tiket:'UBS-ABCDEF123456',kode_pelacakan:'A'.repeat(32),kategori:'fasilitas',judul:'AC rusak',prioritas:'medium',estimasi_jam:12,status:'open',created_at:'2026-12-14T10:00:00Z',kuota_tersedia:2};
const input={email:' UJI@example.com ',kategori:'Fasilitas & IT Kampus',urgensi:'Rendah',judul:'AC rusak',deskripsi:'AC tidak berfungsi.'};
let calls=0,mode='normal';
const sample=Buffer.from([255,216,255,224,0,2,255,217]);
function el(){return {children:[],hidden:false,disabled:false,files:[],value:'',events:{},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},addEventListener(name,fn){this.events[name]=fn},setAttribute(){}}}
const els=Object.fromEntries(['complaint-photos','photo-list','photo-error','photo-count'].map(id=>[id,el()]));
const ctx={window:{HELPDESK_CONFIG:{url,publishableKey:'sb_publishable_mock'}},document:{getElementById:id=>els[id],createElement:el},URL:{createObjectURL:()=> 'blob:mock',revokeObjectURL:()=>{}},Date,Error,fetch:async(u,o)=>{
 calls++;assert.ok(u.startsWith(url+'/functions/v1/'));assert.equal(o.method,'POST');assert.equal(o.headers.apikey,'sb_publishable_mock');assert.ok(!('x-test-key' in o.headers));assert.ok(!('Authorization' in o.headers));assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');
 if(mode==='closed')return Response.json({success:false,message:'Akses pengujian ditolak.'},{status:403});
 if(mode==='limit')return Response.json({success:false,code:'DEMO_RATE_LIMITED',message:'Batas permintaan demo tercapai.'},{status:429});
 if(mode==='quota')return Response.json({success:false,code:'QUOTA_FULL',message:'Kuota habis.'},{status:409});
 if(mode==='network')throw new Error('offline');
 if(u.endsWith('/submit-ticket')){assert.deepEqual(JSON.parse(o.body),{email:'uji@example.com',kategori:'fasilitas',judul:'AC rusak',deskripsi:'AC tidak berfungsi.',urgensi:'low'});return Response.json({success:true,tiket:ticket},{status:201})}
 if(u.endsWith('/track-ticket')){const b=JSON.parse(o.body);assert.equal(b.nomor,ticket.kode_tiket);if(b.kode!==ticket.kode_pelacakan)return Response.json({success:false,message:'Kode salah'},{status:404});return Response.json({success:true,tiket:{...ticket,status:'resolved',kuota_tersedia:3,riwayat:[{status_baru:'resolved',catatan:'Selesai',created_at:ticket.created_at}],lampiran:[{nama_file:'foto.jpg',tersedia:true}]}})}
 assert.ok(u.endsWith('/upload-attachment'));assert.equal(o.headers['Content-Type'],'image/jpeg');assert.equal(o.headers['x-ticket-code'],ticket.kode_tiket);assert.equal(o.headers['x-tracking-code'],ticket.kode_pelacakan);assert.deepEqual(Buffer.from(await o.body.arrayBuffer()),sample);if(decodeURIComponent(o.headers['x-file-name'])==='gagal.jpg')return Response.json({success:false,message:'Upload ditolak'},{status:409});return Response.json({success:true,lampiran:{nama_file:decodeURIComponent(o.headers['x-file-name'])}},{status:201})
}};
for(const name of ['civitas-api.js','photo-upload.js'])vm.runInNewContext(fs.readFileSync(path.join(root,'js',name),'utf8'),ctx);
(async()=>{
 const a=ctx.window; const t=await a.buatTiket(input);assert.equal(t.kuota,2);assert.equal(t.prioritas,'Sedang');assert.equal(t.kode,ticket.kode_pelacakan);assert.equal(t.targetSla,'2026-12-14T22:00:00.000Z');
 const tracked=await a.lacakTiket({nomor:t.nomor.toLowerCase(),kode:t.kode.toLowerCase()});assert.equal(tracked.status,'Selesai');assert.equal(tracked.kuota,3);assert.equal(tracked.riwayat[0].catatan,'Selesai');assert.equal(tracked.lampiran.length,1);
 await assert.rejects(a.lacakTiket({nomor:t.nomor,kode:'0'.repeat(32)}),/Kode salah/);
 let before=calls;await assert.rejects(a.buatTiket({...input,email:'bad'}),/Periksa/);await assert.rejects(a.lacakTiket({nomor:'bad',kode:'bad'}),/Format/);assert.equal(calls,before);
 for(const [m,rx] of [['closed',/belum dibuka/],['limit',/Batas permintaan/],['quota',/Kuota habis/],['network',/Koneksi terputus/]]){mode=m;await assert.rejects(a.buatTiket(input),rx)}mode='normal';
 const c=a.HELPDESK_CONFIG;before=calls;a.HELPDESK_CONFIG={...c,publishableKey:'placeholder'};await assert.rejects(a.buatTiket(input),/Publishable Key/);a.HELPDESK_CONFIG={...c,url:'https://other.example'};await assert.rejects(a.buatTiket(input),/URL project/);a.HELPDESK_CONFIG=c;assert.equal(calls,before);
 const f=name=>new File([sample],name,{type:'image/jpeg'}),picker=els['complaint-photos'];
 picker.files=[f('1.jpg'),f('2.jpg'),f('3.jpg'),f('4.jpg')];picker.events.change();assert.equal(a.photoPicker.files().length,0);
 picker.files=[new File(['x'],'a.gif',{type:'image/gif'})];picker.events.change();assert.equal(a.photoPicker.files().length,0);
 picker.files=[new File([Buffer.alloc(5242881)],'big.jpg',{type:'image/jpeg'})];picker.events.change();assert.equal(a.photoPicker.files().length,0);
 picker.files=[f('foto 1.jpg'),f('gagal.jpg'),f('foto 3.jpg')];picker.events.change();assert.equal(a.photoPicker.files().length,3);assert.equal(picker.disabled,true);
 els['photo-list'].children[2].children[2].events.click();assert.equal(a.photoPicker.files().length,2);picker.files=[f('foto 3.jpg')];picker.events.change();a.photoPicker.lock(true);assert.equal(picker.disabled,true);
 const progress=[];const results=await a.uploadTicketPhotos(t,a.photoPicker.files(),(i,n)=>progress.push([i,n]));assert.equal(JSON.stringify(results.map(x=>x.ok)),'[true,false,true]');assert.deepEqual(progress,[[1,3],[2,3],[3,3]]);
 a.photoPicker.clear();a.photoPicker.lock(false);assert.equal(a.photoPicker.files().length,0);assert.equal(picker.disabled,false);assert.equal((await a.uploadTicketPhotos(t,[],()=>{})).length,0);
 before=calls;await assert.rejects(a.uploadLampiran(t,new File(['x'],'a.gif',{type:'image/gif'})),/Foto tidak valid/);assert.equal(calls,before);
 const html=fs.readFileSync(path.join(root,'beranda-pengaduan.html'),'utf8');assert.ok(html.indexOf('js/supabase-config.js')>=0&&html.indexOf('js/supabase-config.js')<html.indexOf('js/civitas-api.js'));assert.ok(!html.includes('tiket-demo.js'));
 console.log('PASS: direct URL/headers, submit, tracking, validation, closed mode, rate limit, quota, network error, config, three-photo limit, format/size, removal, partial upload, no-photo, script order');
})().catch(e=>{console.error(e);process.exitCode=1});
