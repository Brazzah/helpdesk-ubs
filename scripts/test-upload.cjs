// #BAGIAN_FILE - Pengujian lokal dengan data atau respons simulasi; bukan bukti pengujian live.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const {createServer}=require('./dev-server.cjs');
const origin='http://127.0.0.1:5501',secret='b'.repeat(64),ticket={nomor:'UBS-ABCDEF123456',kode:'A'.repeat(32)};
const sample=Buffer.from([255,216,255,224,0,2,255,217]);
let calls=0;
const server=createServer({key:'sb_publishable_mock',testKey:secret,upstreamFetch:async(url,opts)=>{
  calls++;assert.ok(url.endsWith('/upload-attachment'));assert.equal(opts.headers['x-test-key'],secret);assert.equal(opts.headers['x-ticket-code'],ticket.nomor);assert.equal(opts.headers['x-tracking-code'],ticket.kode);assert.equal(opts.headers['Content-Type'],'image/jpeg');assert.deepEqual(opts.body,sample);
  if(decodeURIComponent(opts.headers['x-file-name'])==='gagal.jpg')return Response.json({success:false,message:'Upload ditolak'},{status:409});
  return Response.json({success:true,lampiran:{nama_file:decodeURIComponent(opts.headers['x-file-name'])}},{status:201});
}});
function el(){return {children:[],hidden:false,disabled:false,files:[],value:'',events:{},append(...x){this.children.push(...x);},replaceChildren(...x){this.children=x;},addEventListener(name,fn){this.events[name]=fn;},setAttribute(){}};}
(async()=>{
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(5501,'127.0.0.1',resolve)});
 const els=Object.fromEntries(['complaint-photos','photo-list','photo-error','photo-count'].map(id=>[id,el()]));
 const ctx={window:{},location:{origin},fetch:(url,opts)=>fetch(origin+url,{...opts,headers:{...opts.headers,Origin:origin}}),document:{getElementById:id=>els[id],createElement:el},URL:{createObjectURL:()=> 'blob:mock',revokeObjectURL:()=>{}},Date,Error};
 for(const name of ['civitas-api.js','photo-upload.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js',name),'utf8'),ctx);
 const f=name=>new File([sample],name,{type:'image/jpeg'});
 const input=els['complaint-photos'];
 input.files=[f('foto 1.jpg'),f('gagal.jpg'),f('foto 3.jpg'),f('foto 4.jpg')];input.events.change();assert.equal(ctx.window.photoPicker.files().length,0);assert.equal(els['photo-error'].hidden,false);
 input.files=[new File(['x'],'a.gif',{type:'image/gif'})];input.events.change();assert.equal(ctx.window.photoPicker.files().length,0);
 input.files=[new File([Buffer.alloc(5242881)],'big.jpg',{type:'image/jpeg'})];input.events.change();assert.equal(ctx.window.photoPicker.files().length,0);
 input.files=[f('foto 1.jpg'),f('gagal.jpg'),f('foto 3.jpg')];input.events.change();assert.equal(ctx.window.photoPicker.files().length,3);assert.equal(input.disabled,true);
 els['photo-list'].children[2].children[2].events.click();assert.equal(ctx.window.photoPicker.files().length,2);assert.equal(input.disabled,false);
 input.files=[f('foto 3.jpg')];input.events.change();ctx.window.photoPicker.lock(true);assert.equal(input.disabled,true);
 const progress=[];const results=await ctx.window.uploadTicketPhotos(ticket,ctx.window.photoPicker.files(),(i,n)=>progress.push([i,n]));assert.equal(JSON.stringify(results.map(x=>x.ok)),'[true,false,true]');assert.deepEqual(progress,[[1,3],[2,3],[3,3]]);assert.equal(calls,3);
 ctx.window.photoPicker.clear();ctx.window.photoPicker.lock(false);assert.equal(ctx.window.photoPicker.files().length,0);assert.equal(input.disabled,false);
 assert.equal((await ctx.window.uploadTicketPhotos(ticket,[],()=>{})).length,0);
 const headers={'Content-Type':'image/jpeg','x-ticket-code':ticket.nomor,'x-tracking-code':ticket.kode,'x-file-name':'foto.jpg',Origin:origin};
 for(const [h,body,status] of [[{...headers,Origin:'https://bad.example'},sample,403],[{...headers,'Content-Type':'image/gif'},sample,400],[{...headers,'x-tracking-code':'bad'},sample,400],[headers,Buffer.alloc(5242881),413],[headers,Buffer.alloc(0),400]]){
  const r=await fetch(origin+'/dev-api/upload-attachment',{method:'POST',headers:h,body});assert.equal(r.status,status);
 }
 assert.equal(calls,3);
 const html=await (await fetch(origin+'/beranda-pengaduan.html')).text();assert.ok(html.includes('id="complaint-photos"'));assert.ok(html.includes('js/photo-upload.js'));assert.ok(!html.includes(secret));
 const js=await (await fetch(origin+'/js/civitas-api.js')).text();assert.ok(!js.includes(secret));
 console.log('PASS: 3-photo limit, MIME and size rejection, remove, sequential partial success, no photos, proxy metadata/origin/size checks, secret absent');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
