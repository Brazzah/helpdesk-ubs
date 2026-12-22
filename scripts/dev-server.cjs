// #BAGIAN_FILE - Server lokal untuk pengembangan dan pengujian; bukan backend live.
// Development only. Never expose this server to the network or deploy it.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'http://127.0.0.1:5501';
const UPSTREAM = 'https://gofsiqbyllojpleoomtd.supabase.co/functions/v1/';
const endpoints = new Set(['submit-ticket', 'track-ticket', 'upload-attachment']);
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml','.ico':'image/x-icon'};
function createServer({key, testKey, upstreamFetch = fetch}) {
  if (!key?.startsWith('sb_publishable_') || !/^[a-f0-9]{64}$/i.test(testKey || '')) throw new Error('Publishable Key atau kunci pengujian tidak valid.');
  return http.createServer(async (req,res) => {
    const json = (status, data) => {res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
    try {
      if (req.headers.host !== '127.0.0.1:5501') return json(403,{success:false,message:'Host ditolak.'});
      const pathname = new URL(req.url, ORIGIN).pathname;
      if (pathname.startsWith('/dev-api/')) {
        const endpoint = pathname.slice('/dev-api/'.length);
        if (!endpoints.has(endpoint)) return json(404,{success:false,message:'Endpoint tidak tersedia.'});
        if (req.method !== 'POST' || req.headers.origin !== ORIGIN) return json(403,{success:false,message:'Permintaan lokal tidak valid.'});
        const isUpload = endpoint === 'upload-attachment';
        const contentType = req.headers['content-type'] || '';
        const headers = {apikey:key,'x-test-key':testKey,'Content-Type':contentType};
        if (isUpload) {
          const number=req.headers['x-ticket-code'] || '', tracking=req.headers['x-tracking-code'] || '', name=req.headers['x-file-name'] || '';
          let decoded;try{decoded=decodeURIComponent(name);}catch{return json(400,{success:false,message:'Nama file tidak valid.'});}
          if (!['image/jpeg','image/png','image/webp'].includes(contentType)||!/^UBS-[0-9A-F]{12}$/.test(number)||! /^[0-9A-F]{32}$/.test(tracking)||!decoded||decoded.length>255||/[\x00-\x1f\x7f]/.test(decoded)) return json(400,{success:false,message:'Metadata foto tidak valid.'});
          Object.assign(headers,{'x-ticket-code':number,'x-tracking-code':tracking,'x-file-name':name});
        } else if (!/^application\/json(?:;|$)/i.test(contentType)) return json(403,{success:false,message:'Permintaan lokal tidak valid.'});
        const limit=isUpload?5242880:16384;
        if (Number(req.headers['content-length'])>limit) return json(413,{success:false,message:'Data terlalu besar.'});
        const chunks = []; let total = 0;
        for await (const chunk of req) {
          total += chunk.length;
          if (total > limit) {json(413,{success:false,message:'Data terlalu besar.'});return;}
          chunks.push(chunk);
        }
        let body=Buffer.concat(chunks);
        if (isUpload && !body.length) return json(400,{success:false,message:'Foto kosong.'});
        if (!isUpload) {try {body=JSON.stringify(JSON.parse(body.toString('utf8')));} catch {return json(400,{success:false,message:'JSON tidak valid.'});}}
        const upstream = await upstreamFetch(UPSTREAM + endpoint,{method:'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(isUpload?60000:30000)});
        const data = await upstream.json().catch(()=>null);
        return json(upstream.status, data && typeof data === 'object' ? data : {success:false,message:'Respons backend tidak valid.'});
      }
      if (!['GET','HEAD'].includes(req.method)) return json(405,{success:false,message:'Method tidak diizinkan.'});
      const rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname).slice(1);
      if (!/^(?:[a-z0-9-]+\.html|(?:assets|css|js)\/[a-z0-9_./-]+)$/i.test(rel) || rel.split('/').some(s=>s.startsWith('.'))) return json(404,{success:false,message:'File tidak tersedia.'});
      const file = path.resolve(ROOT,rel);
      const ext = path.extname(file).toLowerCase();
      if (!file.startsWith(ROOT + path.sep) || !mime[ext]) return json(404,{success:false,message:'File tidak tersedia.'});
      const bytes = await fs.readFile(file);
      res.writeHead(200,{'Content-Type':mime[ext],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch (e) {
      if (!res.headersSent) json(e.code === 'ENOENT' ? 404 : 502,{success:false,message:e.code === 'ENOENT' ? 'File tidak ditemukan.' : 'Server pengujian gagal menghubungi backend. Periksa data sebelum mengirim ulang.'});
      else res.end();
    }
  });
}
if (require.main === module) {
  (async()=>{
    const config = await fs.readFile(path.join(ROOT,'js/supabase-config.js'),'utf8');
    const key = config.match(/publishableKey\s*:\s*["'](sb_publishable_[^"']+)["']/)?.[1];
    const testKey = process.env.HELPDESK_DEV_TEST_KEY;
    delete process.env.HELPDESK_DEV_TEST_KEY;
    const server = createServer({key,testKey});
    server.on('error',()=>{console.error('Port 5501 tidak tersedia. Tutup server lama.');process.exitCode=1;});
    server.listen(5501,'127.0.0.1',()=>console.log('Helpdesk UBS (uji lokal): '+ORIGIN+' — Ctrl+C untuk berhenti.'));
  })().catch(e=>{console.error(e.message);process.exitCode=1;});
}
module.exports = {createServer};
