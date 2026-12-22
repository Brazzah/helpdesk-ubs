// #BAGIAN_FILE - Pengujian lokal dengan data atau respons simulasi; bukan bukti pengujian live.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function element(){return {hidden:false,textContent:'',dataset:{},events:{},replaceChildren(){},addEventListener(name,fn){this.events[name]=fn;}};}
const els=Object.fromEntries(['turnstile-widget','captcha-status','captcha-retry'].map(id=>[id,element()]));
let callbacks, renders=0, removals=0, expired=false;
const window={HELPDESK_CONFIG:{turnstileSiteKey:'mock-site-key'},turnstile:{render(container,opts){assert.equal(container,els['turnstile-widget']);assert.equal(opts.action,'submit-ticket');assert.equal(opts.sitekey,'mock-site-key');assert.equal(opts['response-field'],false);callbacks=opts;return 'widget-'+(++renders);},remove(){removals++;},isExpired(){return expired;}}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/turnstile-form.js'),'utf8'),{window,document:{getElementById:id=>els[id]},setTimeout,clearTimeout,Promise,Error});
(async()=>{
 const c=window.captchaForm;
 await c.open();assert.equal(c.take(),'');
 callbacks.callback('valid-mock-token');assert.equal(els['captcha-status'].dataset.state,'ready');assert.equal(c.take(),'valid-mock-token');assert.equal(c.take(),'');
 callbacks.callback('late-token');assert.equal(c.take(),'');
 const old=callbacks;await c.refresh();old.callback('old-token');assert.equal(c.take(),'');
 callbacks.callback('next-token');callbacks['expired-callback']();assert.equal(c.take(),'');assert.equal(els['captcha-retry'].hidden,false);
 await c.refresh();callbacks.callback('next-token');expired=true;assert.equal(c.take(),'');expired=false;
 await c.refresh();callbacks['error-callback']();assert.equal(c.take(),'');assert.equal(els['captcha-retry'].hidden,false);
 await c.refresh();callbacks['timeout-callback']();assert.equal(c.take(),'');
 await c.refresh();callbacks.callback('close-token');c.close();assert.equal(c.take(),'');
 window.HELPDESK_CONFIG.turnstileSiteKey='PASTE_TURNSTILE_SITE_KEY_DI_SINI';const before=renders;await c.open();assert.equal(renders,before);assert.match(els['captcha-status'].textContent,/belum diatur/);
 assert.ok(removals>=6);console.log('PASS: widget config, token required, one-use, stale callback, expiration, error, timeout, close, missing site key');
})().catch(error=>{console.error(error);process.exitCode=1;});
