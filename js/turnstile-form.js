// #BAGIAN_FILE - HISTORIS / CAPTCHA: modul Turnstile tidak dirujuk langsung oleh HTML pada ZIP ini.
(() => {
  'use strict';
  const container = document.getElementById('turnstile-widget');
  const status = document.getElementById('captcha-status');
  const retry = document.getElementById('captcha-retry');
  let loading, widget = null, token = '', generation = 0, active = false, consumed = false;
  // #CAPTCHA_STATUS - Tampilkan pesan dan opsi percobaan ulang.
  function message(text, state = 'pending', canRetry = false) {
    status.textContent = text;
    status.dataset.state = state;
    retry.hidden = !canRetry;
  }
  // #CAPTCHA_LOAD - Muat script Turnstile jika diperlukan.
  function load() {
    if (window.turnstile?.render) return Promise.resolve(window.turnstile);
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      const fail = () => {clearTimeout(timer);script.remove();reject(new Error('Turnstile tidak dapat dimuat.'));};
      const timer = setTimeout(fail, 15000);
      script.onerror = fail;
      script.onload = () => {
        if (!window.turnstile?.render) return fail();
        window.turnstile.ready(() => {clearTimeout(timer);resolve(window.turnstile);});
      };
      document.head.append(script);
    }).catch(error => {loading = null;throw error;});
    return loading;
  }
  function close() {
    active = false;generation++;token = '';consumed = false;
    if (widget !== null) {try {window.turnstile.remove(widget);} catch {} widget = null;}
    container.replaceChildren();
  }
  // #CAPTCHA_RENDER - Tampilkan widget untuk percobaan baru.
  async function open() {
    close();active = true;
    const current = generation;
    const valid = () => active && generation === current && !consumed;
    const key = window.HELPDESK_CONFIG?.turnstileSiteKey;
    if (typeof key !== 'string' || !key.trim() || key.startsWith('PASTE_')) {
      message('Site Key Turnstile belum diatur. Periksa js/supabase-config.js.', 'error');return;
    }
    message('Memuat pemeriksaan keamanan...');
    try {
      const api = await load();
      if (!valid()) return;
      widget = api.render(container, {
        sitekey: key.trim(), action: 'submit-ticket', theme: 'auto', size: 'flexible',
        'response-field': false, retry: 'never', 'refresh-expired': 'never', 'refresh-timeout': 'never',
        callback(value) {
          if (!valid()) return;
          if (typeof value !== 'string' || !value.trim() || value.length > 2048) {token = '';message('Token tidak valid. Ulangi verifikasi.', 'error', true);return;}
          token = value;message('Verifikasi siap. Pengaduan dapat dikirim.', 'ready');
        },
        'error-callback'() {if(valid()){token='';message('Verifikasi gagal. Periksa koneksi atau pengaturan widget, lalu ulangi.', 'error', true);}return true;},
        'expired-callback'() {if(valid()){token='';message('Verifikasi kedaluwarsa. Ulangi verifikasi.', 'error', true);}},
        'timeout-callback'() {if(valid()){token='';message('Waktu verifikasi habis. Ulangi verifikasi.', 'error', true);}}
      });
      if (widget === undefined || widget === null) throw new Error('Widget tidak tersedia.');
    } catch {if (valid()) {token='';message('Verifikasi tidak dapat dimuat. Periksa koneksi dan Site Key.', 'error', true);}}
  }
  // #CAPTCHA_TOKEN - Ambil token dari widget.
  function take() {
    if (!active || consumed || !token) return '';
    if (widget !== null && window.turnstile?.isExpired?.(widget)) {token='';message('Verifikasi kedaluwarsa. Ulangi verifikasi.', 'error', true);return '';}
    const value = token;token = '';consumed = true;
    message('Memvalidasi token di server...');return value;
  }
  retry.addEventListener('click', () => {if(active && !consumed)open();});
  window.captchaForm = {open, close, take, refresh: open};
})();
