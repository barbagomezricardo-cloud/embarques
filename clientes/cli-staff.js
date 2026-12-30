/* ================================================================
   Panel «Clientes» para el personal — se incrusta en tus apps:
     vendedor.html (vendedores y la cuenta ADMINISTRACIÓN),
     ventas.html y maestra.html (gerencia),
     programador.html (pestaña Fletes y precios).
   Cada persona entra con su usuario + PIN (los das de alta tú con la
   llave maestra). Lo que ve y puede hacer lo decide su rol en el
   servidor, no la app donde se abre.
   Uso:  <script src="clientes/config.js"></script>
         <script src="clientes/cli-staff.js" defer></script>
   ================================================================ */
(function (W, D) {
  'use strict';
  if (W.CliStaff) return;
  var CFG = W.CLI_CFG || {};
  var SCRIPT = D.currentScript;
  var BASE = SCRIPT ? SCRIPT.src.replace(/[^/]*$/, '') : 'clientes/';
  var QS = new URLSearchParams(location.search);
  var DEMO = QS.get('clidemo') === '1' || QS.get('demo') === '1';
  // En programador.html el módulo usa la MISMA contraseña de superusuario/master de esa app.
  var MODO_PROG = !!(SCRIPT && SCRIPT.dataset.modo === 'programador');
  var PAGINA = !!(SCRIPT && SCRIPT.dataset.pagina === '1');   // consola del personal: ocupa toda la pantalla
  var LS_SES = 'cliStaffSes' + (MODO_PROG ? 'Prog' : '') + (DEMO ? 'Demo' : '');
  var S = { ses: null, yo: null, bandeja: null, tab: 'pedidos', filtro: null, abierto: false, ultimoConteo: -1, fletes: null, montajes: [], maestra: '' };
  var VEH = ['NISSAN', 'ISUZU', 'TORTON', 'TRAILER'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n, d) { return (Number(n) || 0).toLocaleString('es-MX', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function money(n) { return '$' + fmt(n, 2); }
  function fh(ts) { if (!ts) return '—'; var d = new Date(ts); return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }); }
  function hace(ts) { if (!ts) return 'nunca'; var m = Math.round((Date.now() - ts) / 60000); if (m < 60) return 'hace ' + m + ' min'; var h = Math.round(m / 60); if (h < 48) return 'hace ' + h + ' h'; return 'hace ' + Math.round(h / 24) + ' días'; }
  function lsg(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lss(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function $(s, c) { return (c || D).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || D).querySelectorAll(s)); }
  function keyp(s) { return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function tonDe(items) { return (items || []).reduce(function (a, it) { return a + (Number(it.kg) || 25) * (Number(it.piezas) || 0); }, 0) / 1000; }
  function fTon(t) { return fmt(t, 2) + ' t'; }
  function wa(tel, txt) { var d = String(tel || '').replace(/\D/g, ''); if (d.length === 10) d = '52' + d; return 'https://wa.me/' + d + '?text=' + encodeURIComponent(txt || ''); }
  function cargar(url) { return new Promise(function (ok, ko) { if (D.querySelector('script[src="' + url + '"]')) return ok(); var s = D.createElement('script'); s.src = url; s.onload = ok; s.onerror = function () { ko(new Error('No cargó ' + url)); }; D.head.appendChild(s); }); }
  function toast(t, malo) { $$('.clis-toast').forEach(function (x) { x.remove(); }); var e = D.createElement('div'); e.className = 'clis-toast' + (malo ? ' malo' : ''); e.textContent = t; D.body.appendChild(e); setTimeout(function () { e.remove(); }, 3600); }

  /* ---------- estilos (todo con prefijo clis-, no toca la app anfitriona) ---------- */
  function estilos() {
    if ($('#clis-css')) return;
    var c = D.createElement('style'); c.id = 'clis-css';
    c.textContent = [
      '.clis{--r:#DE0A14;--ro:#A80810;--rs:#FDE8E9;--t:#281E12;--t2:#5A4E42;--t3:#8C8178;--p:#FBF7F2;--b:#fff;--l:#EADFD3;--l2:#F3ECE4;--ok:#1D7A45;--oks:#E3F3EA;--w:#A35F00;--ws:#FCF0DC;--i:#1F4E8C;--is:#E6EEF9;font:14px/1.45 "Public Sans",system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--t);text-align:left}',
      '.clis.oscuro{--t:#F1E9DF;--t2:#CABdb0;--t3:#998d81;--p:#14100c;--b:#1f1913;--l:#3a3027;--l2:#2a221a;--rs:#3b1214;--oks:#16301f;--ok:#5cc98a;--ws:#33270f;--w:#f0b357;--is:#172438;--i:#8fb4ea}',
      '.clis *{box-sizing:border-box}',
      '.clis-fab{position:fixed;left:14px;bottom:14px;z-index:99990;border:0;border-radius:999px;background:#DE0A14;color:#fff;font:800 14px "Archivo","Public Sans",system-ui,sans-serif;padding:11px 16px 11px 12px;display:flex;gap:8px;align-items:center;box-shadow:0 8px 24px rgba(168,8,16,.35);cursor:pointer}',
      '.clis-fab img{width:26px;height:26px;border-radius:50%;background:#fff}',
      '.clis-fab b{background:#fff;color:#DE0A14;border-radius:99px;min-width:22px;height:22px;display:inline-grid;place-items:center;font-size:12px;padding:0 6px}',
      '.clis-fab b[hidden]{display:none}','body.gated .clis-fab,body.locked .clis-fab{display:none}',
      '.clis-velo{position:fixed;inset:0;z-index:99991;background:rgba(20,14,8,.45);display:flex;justify-content:flex-end}',
      '.clis-panel{width:min(980px,100%);height:100%;background:var(--p);display:flex;flex-direction:column;box-shadow:-10px 0 40px rgba(0,0,0,.25)}',
      '.clis-cab{background:var(--r);color:#fff;padding:12px 14px;display:flex;align-items:center;gap:10px}',
      '.clis-cab img{width:38px;height:38px;border-radius:50%;background:#fff;padding:2px}',
      '.clis-cab .t{flex:1;min-width:0}.clis-cab .t b{display:block;font:900 16px "Archivo",system-ui,sans-serif;text-transform:uppercase;letter-spacing:.02em}.clis-cab .t span{font-size:12px;opacity:.9}',
      '.clis-x{border:0;background:rgba(255,255,255,.16);color:#fff;border-radius:10px;width:38px;height:38px;font-size:20px;cursor:pointer}',
      '.clis-tabs{display:flex;gap:4px;padding:8px 10px 0;background:var(--b);border-bottom:1px solid var(--l);overflow-x:auto}',
      '.clis-tabs button{border:0;background:none;padding:9px 12px;font:700 13.5px inherit;font-family:inherit;color:var(--t2);border-bottom:3px solid transparent;cursor:pointer;white-space:nowrap}',
      '.clis-tabs button[aria-selected=true]{color:var(--r);border-bottom-color:var(--r)}',
      '.clis-tabs .n{background:var(--r);color:#fff;border-radius:99px;padding:0 6px;font-size:11px;margin-left:4px}',
      '.clis-cuerpo{flex:1;overflow:auto;padding:14px;display:grid;gap:12px;align-content:start}',
      '.clis-card{background:var(--b);border:1px solid var(--l);border-radius:14px;padding:14px;display:grid;gap:8px}',
      '.clis h3{margin:0;font:800 16px "Archivo",system-ui,sans-serif}',
      '.clis h4{margin:0;font:800 14px "Archivo",system-ui,sans-serif}',
      '.clis-mut{color:var(--t2)}.clis-mini{font-size:12px;color:var(--t3)}',
      '.clis-entre{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap}',
      '.clis-fila{display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
      '.clis-btn{border:0;border-radius:10px;padding:9px 13px;font:800 13.5px inherit;font-family:inherit;background:var(--r);color:#fff;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px;min-height:38px}',
      '.clis-btn.sec{background:var(--b);color:var(--t);border:1.5px solid var(--l)}',
      '.clis-btn.ok{background:var(--ok)}.clis-btn.wa{background:#1FA855}.clis-btn.ghost{background:none;color:var(--r);padding:6px 8px}',
      '.clis-btn[disabled]{opacity:.5;pointer-events:none}',
      '.clis input,.clis select,.clis textarea{font:inherit;color:var(--t);background:var(--b);border:1.5px solid var(--l);border-radius:9px;padding:8px 10px;min-height:38px;max-width:100%}',
      '.clis textarea{width:100%;min-height:64px}','.clis input:disabled,.clis select:disabled{opacity:.5;background:transparent;border-style:dashed}',
      '.clis label.c{display:grid;gap:4px;text-align:left;max-width:none;font-size:12.5px;font-weight:700;color:var(--t2)}',
      '.clis-chips{display:flex;gap:6px;flex-wrap:wrap}',
      '.clis-chips button{border:1.5px solid var(--l);background:var(--b);border-radius:99px;padding:6px 11px;font:700 12.5px inherit;font-family:inherit;color:var(--t2);cursor:pointer}',
      '.clis-chips button[aria-pressed=true]{background:var(--t);color:var(--p);border-color:var(--t)}',
      '.clis-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}',
      '.clis-kpi{position:relative;text-align:left;border:1.5px solid var(--l);background:var(--b);border-radius:14px;padding:12px 14px 12px 16px;cursor:pointer;font:inherit;color:var(--t);display:grid;gap:2px;overflow:hidden}',
      '.clis-kpi::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--c,var(--l))}',
      '.clis-kpi b{font:900 28px/1 "Archivo",system-ui,sans-serif;font-variant-numeric:tabular-nums}',
      '.clis-kpi span{font-size:12.5px;font-weight:700;color:var(--t2);line-height:1.25}',
      '.clis-kpi small{font-size:11px;color:var(--t3)}',
      '.clis-kpi[aria-pressed=true]{border-color:var(--c,var(--t));box-shadow:0 0 0 3px color-mix(in srgb,var(--c,var(--t)) 22%,transparent)}',
      '.clis-kpi.cero b{color:var(--t3)}',
      '.clis-barra{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}',
      '.clis-velo.pagina{background:var(--p)}',
      '.clis-velo.pagina .clis-panel{width:100%;box-shadow:none}',
      '.clis-velo.pagina .clis-cab{padding:14px max(16px,calc((100% - 1180px)/2))}',
      '.clis-velo.pagina .clis-cab img{width:46px;height:46px}',
      '.clis-velo.pagina .clis-tabs{padding:8px max(16px,calc((100% - 1180px)/2)) 0}',
      '.clis-velo.pagina .clis-cuerpo{padding:20px max(16px,calc((100% - 1180px)/2)) 40px;gap:14px}',
      '.clis-velo.pagina #clis-cerrar{display:none}',
      '.clis-estrellas{height:10px;background:#A80810;color:rgba(255,255,255,.5);font-size:8px;line-height:10px;letter-spacing:10px;text-align:center;overflow:hidden;white-space:nowrap}',
      '.clis-chips button b{margin-left:4px}',
      '.clis-badge{font:800 11px "Archivo",system-ui,sans-serif;text-transform:uppercase;letter-spacing:.04em;padding:3px 8px;border-radius:99px;white-space:nowrap}',
      '.clis-b-enviado{background:var(--ws);color:var(--w)}.clis-b-confirmado{background:var(--is);color:var(--i)}.clis-b-fincado{background:var(--oks);color:var(--ok)}.clis-b-liberado{background:var(--rs);color:var(--r)}.clis-b-facturado{background:var(--oks);color:var(--ok)}.clis-b-rechazado,.clis-b-cancelado{background:var(--l2);color:var(--t3)}',
      '.clis-b-pendiente{background:var(--ws);color:var(--w)}.clis-b-activo{background:var(--oks);color:var(--ok)}.clis-b-suspendido,.clis-b-rechazadoU{background:var(--l2);color:var(--t3)}',
      '.clis-items{border-top:1px dashed var(--l);padding-top:6px;display:grid;gap:3px}',
      '.clis-items input{width:76px;min-height:32px;padding:4px 6px;text-align:right}',
      '.clis-sello{display:inline-flex;align-items:center;gap:6px;background:var(--oks);color:var(--ok);border:2px solid var(--ok);border-radius:10px;padding:5px 10px;font:900 13px "Archivo",system-ui,sans-serif}',
      '.clis-aviso{border-radius:10px;padding:9px 11px;font-size:13px}.clis-aviso.w{background:var(--ws);color:var(--w)}.clis-aviso.i{background:var(--is);color:var(--i)}.clis-aviso.o{background:var(--oks);color:var(--ok)}.clis-aviso.r{background:var(--rs);color:var(--r)}',
      '.clis-tabla{width:100%;border-collapse:collapse;font-size:12.5px}',
      '.clis-tabla th{position:sticky;top:0;background:var(--b);text-align:right;color:var(--t3);font-size:11px;padding:6px;border-bottom:1px solid var(--l);white-space:nowrap}',
      '.clis-tabla td{padding:4px 6px;border-bottom:1px solid var(--l2);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '.clis-tabla th:first-child,.clis-tabla td:first-child{text-align:left}',
      '.clis-tabla input,.clis-tabla select{min-height:30px;padding:3px 6px;width:84px;text-align:right}','.clis-tabla select{width:100px;text-align:left}','.clis-tabla input[data-k=valor]{width:100px}',
      '.clis-tabla td.d input{width:170px;text-align:left}',
      '.clis-tabla tr.mal td{background:var(--rs)}',
      '.clis-scroll{overflow:auto;max-height:62vh;border:1px solid var(--l);border-radius:10px}',
      '.clis-sw{display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:700}',
      '.clis-sw input{width:46px;height:26px;appearance:none;-webkit-appearance:none;background:var(--l);border-radius:99px;position:relative;cursor:pointer;border:0;min-height:0;padding:0;transition:background .2s}',
      '.clis-sw input::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .2s;box-shadow:0 1px 3px rgba(0,0,0,.3)}',
      '.clis-sw input:checked{background:var(--ok)}.clis-sw input:checked::after{left:23px}',
      '.clis-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;background:#281E12;color:#FBF7F2;padding:10px 16px;border-radius:10px;font:600 14px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);max-width:90vw}',
      '.clis-toast.malo{background:#A80810}',
      '.clis-login{max-width:380px;margin:30px auto;display:grid;gap:12px;text-align:center}',
      '.clis-login img{width:96px;margin:0 auto}',
      '.clis-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}',
      '.clis-linea{display:flex;gap:3px}.clis-linea i{flex:1;height:5px;border-radius:9px;background:var(--l)}.clis-linea i.on{background:var(--r)}.clis-linea i.fin{background:var(--ok)}',
      '.clis-inline{border-radius:14px;overflow:hidden;border:1px solid var(--l)}',
      '.clis-inline .clis-cuerpo{overflow:visible}',
      '.clis table{min-width:0!important}','.clis label{text-transform:none!important;letter-spacing:normal!important}','.clis-inline.oscuro{--p:transparent;--b:rgba(255,255,255,.035);--l:rgba(255,255,255,.12);--l2:rgba(255,255,255,.06)}','.clis-inline.oscuro .clis-tabla th{background:#121a26}',
      '.clis :focus-visible{outline:3px solid #F7B3B6;outline-offset:2px}',
      '.clis-cita{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:8px}.clis-cita input,.clis-cita select{width:100%}',
      '.clis-horas{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px}.clis-horas button{border:1.5px solid var(--ok);background:var(--oks);color:var(--ok);border-radius:8px;padding:6px 8px;font:700 12.5px inherit;font-family:inherit;cursor:pointer;font-variant-numeric:tabular-nums}.clis-horas button.no{border-color:var(--l);background:var(--l2);color:var(--t3);text-decoration:line-through}.clis-horas button[aria-pressed=true]{background:var(--t);border-color:var(--t);color:var(--p);text-decoration:none}',
      '.clis-citab{display:grid;gap:8px}','.clis-op{display:flex;justify-content:space-between;gap:10px;align-items:center;text-align:left;border:1px solid var(--l);background:var(--b);color:var(--t);border-radius:10px;padding:11px 12px;font:inherit;cursor:pointer}',
      '.clis-prod{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 0;border-top:1px solid var(--l2)}.clis-prod.off{opacity:.5}.clis-cant{display:flex;align-items:center;gap:5px;margin-left:auto}.clis-cant button{width:38px;height:38px;border:1.5px solid var(--l);background:var(--b);color:var(--t);border-radius:9px;font:800 18px inherit;cursor:pointer}.clis-cant input[type=number]{width:74px;text-align:center;font-weight:700}.clis-cant label{display:inline-flex;align-items:center;gap:2px;margin-left:6px;cursor:pointer}.clis-cant input[type=checkbox]{width:20px;height:20px;min-height:0;margin:0}',
      '.clis-dias{display:grid;grid-template-columns:repeat(7,minmax(62px,1fr));gap:6px;overflow-x:auto;overflow-y:hidden;min-height:84px;padding:7px 2px 2px}.clis-dias button{position:relative;display:grid;justify-items:center;gap:1px;border:1.5px solid var(--l);background:var(--b);color:var(--t);border-radius:12px;padding:7px 4px;font:inherit;cursor:pointer}.clis-dias b{font:900 19px/1.1 "Archivo",system-ui,sans-serif}.clis-dias small{font-size:11px;color:var(--t2);white-space:nowrap}.clis-dias button[aria-pressed=true]{border-color:var(--r);box-shadow:0 0 0 2px var(--rs)}.clis-dias i{position:absolute;top:-6px;right:-2px;background:#E8A020;color:#281E12;border-radius:99px;font:800 11px system-ui;padding:2px 6px}',
      '.clis-ocup{height:7px;border-radius:9px;background:var(--l2);overflow:hidden}.clis-ocup i{display:block;height:100%;background:var(--ok)}',
      '.clis-ag{display:flex;gap:12px;align-items:flex-start;padding:10px 0 10px 10px;border-top:1px solid var(--l2);border-left:4px solid var(--ok)}.clis-ag.pre{border-left:4px dashed #E8A020}.clis-ag.aj{border-left-color:var(--l);color:var(--t3)}.clis-ag.can{border-left-color:var(--l);opacity:.55;text-decoration:line-through}.clis-ag .h{width:54px;flex:none;font-variant-numeric:tabular-nums}.clis-ag .h b{display:block;font-size:16px}.clis-ag .h small{font-size:11px;color:var(--t3)}.clis-ag .d{flex:1;min-width:0}',
      '.clis-avi{padding:10px 0 10px 12px;border-top:1px solid var(--l2);border-left:3px solid transparent}.clis-avi.n{border-left-color:var(--r)}',
      '@media (max-width:640px){.clis-fab span{display:none}.clis-cuerpo{padding:10px}}'
    ].join('\n');
    D.head.appendChild(c);
    if (!$('link[href*="family=Archivo"]')) { var l = D.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Archivo:wght@700;800;900&family=Public+Sans:wght@400;600;700&display=swap'; D.head.appendChild(l); }
  }
  function oscuroHost() {
    try { var bg = getComputedStyle(D.body).backgroundColor; var m = bg.match(/\d+/g); if (!m || (m.length > 3 && Number(m[3]) === 0)) return W.matchMedia && W.matchMedia('(prefers-color-scheme: dark)').matches; var L = (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; return L < 0.45; } catch (e) { return false; }
  }

  /* ---------- conexión ---------- */
  function api(modo, accion, datos) {
    var ses = S.ses && S.ses.token;
    if (DEMO) return W.CliDemo.api(modo, accion, datos || {}, { sesion: ses }).catch(manejaErr);
    var h = { 'Content-Type': 'application/json' };
    if (modo === 'staff') h['X-Cli-Sesion'] = ses || '';
    if (modo === 'maestro') h['X-Cli-Maestro'] = S.maestra || '';
    return fetch(CFG.api, { method: 'POST', headers: h, body: JSON.stringify({ modo: modo, accion: accion, datos: datos || {} }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw { status: r.status, error: j.error || 'Error', code: j.code }; return j; }); },
        function () { throw { status: 0, error: 'Sin conexión con el servidor.' }; })
      .catch(manejaErr);
  }
  function manejaErr(e) {
    if (e && e.status === 401 && e.code === 'sin_sesion') { S.ses = null; lss(LS_SES, null); pintar(); }
    throw e;
  }
  function listo() { return DEMO ? cargar(BASE + 'cli-core.js').then(function () { return cargar(BASE + 'cli-demo.js'); }) : Promise.resolve(); }

  /* ---------- sesión ---------- */
  function cargarSesion() { try { var s = JSON.parse(lsg(LS_SES) || 'null'); if (s && (!s.exp || s.exp > Date.now())) S.ses = s; } catch (e) {} }
  function usuarioSugerido() { var h = (location.hash || '').match(/[#&]v=([^&]+)/); return h ? decodeURIComponent(h[1]) : (W.CLI_STAFF_USUARIO || ''); }
  function guardaSesion(r) { S.ses = { token: r.token, yo: r.yo, exp: r.exp || 0 }; lss(LS_SES, JSON.stringify(S.ses)); S.filtro = null; S.bandeja = null; S.ultimoConteo = -1; }
  function formLogin(cont, alEntrar) {
    if (MODO_PROG) {
      cont.innerHTML = '<div class="clis-login"><img src="' + BASE + 'img/logo-petfood.png" alt=""><h3>Fletes y clientes</h3><p class="clis-mut" style="margin:0">Se abre con tu sesión del programador (superusuario o master).</p>' +
        '<div class="clis-mini" id="clis-e" style="color:var(--r);min-height:1em"></div><button class="clis-btn" id="clis-in">Entrar con mi sesión</button></div>';
      var goP = function () {
        var b = $('#clis-in', cont); b.disabled = true;
        var tok = (W.Acceso19H && W.Acceso19H.token) ? W.Acceso19H.token() : Promise.resolve('');
        tok.then(function (t) { if (!t) throw { error: 'Primero entra al programador con tu usuario.' }; return api('loginProg', '', { idToken: t, modo: 'prog' }); })
          .then(function (r) { guardaSesion(r); alEntrar(); }).catch(function (e) { b.disabled = false; $('#clis-e', cont).textContent = e.error || 'No se pudo entrar.'; });
      };
      $('#clis-in', cont).onclick = goP;
      return;
    }
    if (W.Acceso19H && W.Acceso19H.perfil && W.Acceso19H.perfil()) {   // Acceso 19H: tu usuario único abre Clientes sin PIN aparte
      cont.innerHTML = '<div class="clis-login"><p class="clis-mut">Entrando con tu usuario…</p><div class="clis-mini" id="clis-e" style="color:var(--r);min-height:1em"></div></div>';
      W.Acceso19H.token().then(function (t) { return api('loginProg', '', { idToken: t }); }).then(function (r) { guardaSesion(r); alEntrar(); })
        .catch(function (e) { var x = $('#clis-e', cont); if (x) x.textContent = (e && e.error) || 'Tu usuario no tiene acceso a Clientes.'; });
      return;
    }
    cont.innerHTML = '<div class="clis-login"><img src="' + BASE + 'img/logo-petfood.png" alt="Los 19 Hermanos División Pet Food"><h3>Clientes · acceso del personal</h3><p class="clis-mut" style="margin:0">Entra con tu usuario y el PIN que te asignó la gerencia.</p>' +
      '<input id="clis-u" placeholder="Usuario" autocomplete="username" value="' + esc(lsg('cliStaffUlt') || usuarioSugerido()) + '">' +
      '<input id="clis-p" placeholder="PIN" inputmode="numeric" type="password" autocomplete="current-password" maxlength="8">' +
      '<div class="clis-mini" id="clis-e" style="color:var(--r);min-height:1em"></div><button class="clis-btn" id="clis-in">Entrar</button>' +
      (DEMO ? '<div class="clis-aviso i">Demostración: usuarios DEMO (vendedor), ADMINISTRACION, PROGRAMACION, GERENCIA · PIN 123456</div>' : '') + '</div>';
    var go = function () {
      var u = $('#clis-u', cont).value.trim(), p = $('#clis-p', cont).value.trim(); var b = $('#clis-in', cont); b.disabled = true;
      api('login', '', { usuario: u, pin: p }).then(function (r) { S.ses = { token: r.token, yo: r.yo, exp: r.exp || 0 }; lss(LS_SES, JSON.stringify(S.ses)); lss('cliStaffUlt', u); alEntrar(); })
        .catch(function (e) { b.disabled = false; $('#clis-e', cont).textContent = e.error || 'No se pudo entrar.'; });
    };
    $('#clis-in', cont).onclick = go; $('#clis-p', cont).onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }

  /* ---------- botón flotante + bandeja ---------- */
  function fab() {
    if ($('.clis-fab')) return;
    var b = D.createElement('button'); b.className = 'clis clis-fab'; b.type = 'button'; b.setAttribute('aria-label', 'Pedidos y registros de clientes');
    b.innerHTML = '<img src="' + BASE + 'img/logo-petfood.png" alt=""><span>Clientes</span><b class="clis-n" hidden></b>';
    b.onclick = abrir; D.body.appendChild(b);
  }
  function pendientesDe(bd) {
    if (!bd) return 0; var r = bd.yo.rol, c = bd.cont || {};
    if (r === 'vendedor') return c.enviado || 0;
    if (r === 'admin') return ((bd.odooAuto ? c.porAprobar : c.confirmado) || 0) + (c.sinCita || 0);
    if (r === 'programacion' || r === 'progmaster') return c.citas || 0;
    if (r === 'gerencia') return (c.enviado || 0) + ((bd.odooAuto ? c.porAprobar : c.confirmado) || 0) + (bd.pendientesRegistro || 0) + (bd.mensajesSinLeer || 0);
    return 0;
  }
  function pintaFab() {
    var n = pendientesDe(S.bandeja) + ((S.bandeja && S.bandeja.avisosNuevos) || 0);
    var el = $('.clis-fab .clis-n'); if (el) { el.hidden = !n; el.textContent = n; }
    var ap = D.getElementById('agendaCount'), k = S.bandeja && S.bandeja.cont && S.bandeja.cont.citas; if (ap) { ap.style.display = k ? '' : 'none'; ap.textContent = k || ''; }   // pestaña del Programador
  }
  // Repinta sin estorbar: nunca mientras alguien escribe o tiene abierto un editor de horario
  function ocupado() { var a = D.activeElement; return !!(a && a.closest && a.closest('.clis-cuerpo') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) || $$('[data-cita-ed]').some(function (x) { return x.innerHTML; }); }
  function refrescarBandeja(silencio) {
    if (!S.ses) return Promise.resolve();
    return api('staff', 'bandeja', {}).then(function (bd) {
      S.bandeja = bd; S.yo = bd.yo;
      var q = $('#clis-quien'); if (q && bd.yo && bd.yo.nombre) q.textContent = bd.yo.nombre + ' · ' + ({ vendedor: 'Vendedor', admin: 'Administración', programacion: 'Superusuario', progmaster: 'Master', gerencia: 'Gerencia' }[bd.yo.rol] || '');
      var n = pendientesDe(bd); pintaFab();
      var cambio = n !== S.ultimoConteo, ult = (bd.avisos || [])[0], tsA = ult ? ult.ts : 0;
      if (S.ultAviso != null && tsA > S.ultAviso && ult.nuevo) avisar(bd, ult);
      else if (S.ultimoConteo >= 0 && n > S.ultimoConteo) avisar(bd);
      var novedad = cambio || tsA !== S.ultAviso; S.ultimoConteo = n; S.ultAviso = tsA;
      // Con el panel abierto solo se repinta si llegó algo nuevo y nadie está escribiendo.
      if (S.abierto && !silencio) pintar();
      else if (S.abierto && novedad && !ocupado()) { if (S.tab === 'agenda') pintarTabs(); if (S.tab === 'pedidos' || S.tab === 'avisos') pintar(); }
      if (S.abierto && silencio && S.tab === 'agenda' && S.agPintada && !ocupado()) { var ca = $('#clis-cuerpo'); if (ca) vAgenda(ca, true); }
    }).catch(function () {});
  }
  function avisar(bd, av) {
    var r = bd.yo.rol, msg = av ? av.t + ' — ' + av.c : r === 'vendedor' ? 'Tienes un prepedido nuevo por confirmar' : (r === 'admin' ? 'Hay un pedido por revisar' : 'Hay movimiento nuevo de clientes');
    toast('🔔 ' + msg);
    try { var a = new (W.AudioContext || W.webkitAudioContext)(); var o = a.createOscillator(); var g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(a.destination); o.start(); setTimeout(function () { o.stop(); a.close(); }, 220); } catch (e) {}
    try { if ('Notification' in W && Notification.permission === 'granted' && D.hidden) new Notification('Los 19 Hermanos · Clientes', { body: msg, icon: BASE + 'img/icono-192.png' }); } catch (e) {}
  }

  /* ---------- panel ---------- */
  function abrir() {
    S.abierto = true;
    var v = D.createElement('div'); v.className = 'clis clis-velo' + (PAGINA ? ' pagina' : (oscuroHost() ? ' oscuro' : '')); v.id = 'clis-velo';
    v.innerHTML = '<div class="clis-panel" role="dialog" aria-modal="true" aria-label="Clientes"><div class="clis-cab"><img src="' + BASE + 'img/logo-petfood.png" alt=""><div class="t"><b>Clientes · Los 19 Hermanos</b><span id="clis-quien"></span></div><button class="clis-x" id="clis-salir" title="Cerrar sesión" style="width:auto;padding:0 10px;font:700 12.5px system-ui,sans-serif">Salir</button><button class="clis-x" id="clis-cerrar" aria-label="Cerrar">×</button></div><div class="clis-estrellas" aria-hidden="true">★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★</div><nav class="clis-tabs" id="clis-tabs" role="tablist"></nav><div class="clis-cuerpo" id="clis-cuerpo"></div></div>';
    v.onclick = function (e) { if (e.target === v && !PAGINA) cerrar(); };
    D.body.appendChild(v);
    $('#clis-cerrar').onclick = cerrar;
    $('#clis-salir').onclick = function () { if (!confirm('¿Cerrar tu sesión del módulo Clientes en este equipo?')) return; S.ses = null; S.bandeja = null; S.nv = null; S.nvD = null; S.yo = null; S.ultAviso = null; S.filtro = null; S.tab = 'pedidos'; S.ultimoConteo = -1; lss(LS_SES, null); pintar(); };
    D.addEventListener('keydown', escTecla);
    try { if ('Notification' in W && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
    pintar();
  }
  function escTecla(e) { if (e.key === 'Escape') cerrar(); }
  function cerrar() { S.abierto = false; var v = $('#clis-velo'); if (v) v.remove(); D.removeEventListener('keydown', escTecla); }
  function tabsDe(rol) {
    var t = [['pedidos', 'Pedidos']];
    if (rol === 'gerencia') t.push(['registros', 'Registros'], ['mensajes', 'Mensajes']);   // datos de clientes y altas: solo Gerencia
    if (rol === 'programacion' || rol === 'gerencia') t.push(['fletes', 'Fletes y precios']);
    if (rol === 'programacion' || rol === 'progmaster') t = [['pedidos', 'Pedidos'], ['fletes', 'Fletes y precios']];
    t.splice(1, 0, ['agenda', '📅 Agenda'], ['avisos', '🔔 Avisos'], ['productos', 'Productos']);
    if (rol === 'vendedor' || rol === 'admin' || rol === 'gerencia') t.unshift(['nuevo', '＋ Levantar prepedido']);
    t.push(['accesos', '🔑 Accesos']);
    return t;
  }
  function pintar() {
    var cuerpo = $('#clis-cuerpo'); if (!cuerpo) return;
    var tabs = $('#clis-tabs');
    if (!S.ses) { $('#clis-quien').textContent = 'Acceso del personal'; tabs.innerHTML = ''; formLogin(cuerpo, function () { S.filtro = null; S.bandeja = null; S.ultimoConteo = -1; refrescarBandeja(true).then(pintar); }); return; }
    var yo = Object.assign({}, S.ses.yo || {}, S.yo || {}); $('#clis-quien').textContent = (yo.nombre || yo.u) + ' · ' + ({ vendedor: 'Vendedor', admin: 'Administración', programacion: 'Superusuario', progmaster: 'Master', gerencia: 'Gerencia' }[yo.rol] || '');
    var T = tabsDe(yo.rol); if (!T.some(function (x) { return x[0] === S.tab; })) S.tab = 'pedidos';
    pintarTabs();
    if (!S.bandeja) { cuerpo.innerHTML = '<div class="clis-mut">Cargando…</div>'; refrescarBandeja(true).then(function () { pintarTabs(); pintarCuerpo(); }); return; }
    pintarCuerpo();
  }
  function pintarTabs() {
    var tabs = $('#clis-tabs'); if (!tabs || !S.ses) return;
    var yo = Object.assign({}, S.ses.yo || {}, S.yo || {}), T = tabsDe(yo.rol);
    var bd = S.bandeja || {};
    tabs.innerHTML = T.map(function (x) {
      var n = x[0] === 'pedidos' ? pendientesDe(Object.assign({}, bd, { pendientesRegistro: 0, mensajesSinLeer: 0 })) : x[0] === 'registros' ? (bd.pendientesRegistro || 0) : x[0] === 'mensajes' ? (bd.mensajesSinLeer || 0) : x[0] === 'avisos' ? (bd.avisosNuevos || 0) : x[0] === 'agenda' && esEmb(yo.rol) ? ((bd.cont || {}).citas || 0) : 0;
      return '<button role="tab" aria-selected="' + (S.tab === x[0]) + '" data-t="' + x[0] + '">' + x[1] + (n ? '<span class="n">' + n + '</span>' : '') + '</button>';
    }).join('');
    $$('button', tabs).forEach(function (b) { b.onclick = function () { S.tab = b.dataset.t; pintar(); }; });
  }
  function pintarCuerpo() {
    var c = $('#clis-cuerpo'); if (!c || !S.ses) return;
    if (!S.bandeja) { c.innerHTML = '<div class="clis-aviso r">Sin conexión con el servidor. Vuelve a intentarlo.</div><button class="clis-btn sec" id="clis-re">Reintentar</button>'; $('#clis-re', c).onclick = pintar; return; }
    S.agPintada = S.tab === 'agenda';
    var f = { nuevo: vNuevo, agenda: vAgenda, avisos: vAvisos, pedidos: vPedidos, productos: vProductos, registros: vRegistros, mensajes: vMensajes, fletes: vFletes, accesos: vAccesos }[S.tab] || vPedidos;
    f(c); c.scrollTop = 0;
  }

  /* ================= PEDIDOS ================= */
  var FILTROS = [['enviado', 'Por confirmar'], ['confirmado', 'Por revisar y registrar en Odoo'], ['fincado', 'Fincados · en carga'], ['liberado', 'Liberados · en facturación'], ['cerrados', 'Cerrados']];
  function vPedidos(c) {
    var bd = S.bandeja, rol = bd.yo.rol, peds = bd.pedidos || [];
    if (!S.filtro) S.filtro = rol === 'admin' ? 'confirmado' : (rol === 'programacion' ? 'fincado' : 'enviado');
    var cuenta = function (k) { return peds.filter(function (p) { return k === 'cerrados' ? ['facturado', 'rechazado', 'cancelado'].indexOf(p.estado) >= 0 : p.estado === k; }).length; };
    var COL = { enviado: '#E8A020', confirmado: '#1F4E8C', fincado: '#1D7A45', liberado: '#DE0A14', cerrados: '#8C8178' };
    var SUB = { enviado: 'el vendedor llama al cliente', confirmado: 'autorizados por el vendedor', fincado: 'esperando a Cargadores', liberado: 'se cierra al facturarse', cerrados: 'facturados o cancelados' };
    var h = '<div class="clis-barra"><h3>Prepedidos de clientes</h3><span class="clis-mini">Actualizado ' + fh(bd.ts) + ' · <button class="clis-btn ghost" id="clis-act" style="display:inline;min-height:0;padding:0">Actualizar</button></span></div>' +
      '<div class="clis-kpis" role="group" aria-label="Filtrar por etapa">' + FILTROS.map(function (x) { var n = cuenta(x[0]); return '<button class="clis-kpi' + (n ? '' : ' cero') + '" style="--c:' + COL[x[0]] + '" data-f="' + x[0] + '" aria-pressed="' + (S.filtro === x[0]) + '"><b>' + n + '</b><span>' + (x[0] === 'confirmado' && bd.odooAuto ? 'Por aprobar en Ventas' : x[1]) + '</span><small>' + SUB[x[0]] + '</small></button>'; }).join('') + '</div>';
    if (DEMO && rol !== 'vendedor') h += '<div class="clis-aviso i">Demostración: en «Fincados» puedes simular que Cargadores finaliza la unidad, y en «Liberados» que ventas publica la facturación.</div>';
    var lista = peds.filter(function (p) { return S.filtro === 'cerrados' ? ['facturado', 'rechazado', 'cancelado'].indexOf(p.estado) >= 0 : p.estado === S.filtro; });
    if (!lista.length) h += '<div class="clis-card" style="text-align:center;padding:28px 16px"><img src="' + BASE + 'img/logo-petfood.png" alt="" style="width:64px;margin:0 auto;opacity:.9"><div style="font-weight:700">Sin prepedidos en «' + (FILTROS.filter(function (x) { return x[0] === S.filtro; })[0] || ['', ''])[1] + '»</div><div class="clis-mini">Aquí aparecen los que envían los clientes desde su app y los que levanta su vendedor.</div></div>';
    lista.forEach(function (p) { h += tarjetaPedido(p, rol); });
    c.innerHTML = h;
    $$('[data-f]', c).forEach(function (b) { b.onclick = function () { S.filtro = b.dataset.f; vPedidos(c); }; });
    $('#clis-act', c).onclick = function () { refrescarBandeja(true).then(function () { vPedidos(c); toast('Actualizado'); }); };
    enlazarPedidos(c);
  }
  function tarjetaPedido(p, rol) {
    var orden = ['enviado', 'confirmado', 'fincado', 'liberado', 'facturado']; var i = orden.indexOf(p.estado);
    var et = { enviado: 'Por confirmar', confirmado: 'Confirmado', fincado: 'Fincado en Odoo', liberado: 'Liberado', facturado: 'Facturado', rechazado: 'Rechazado', cancelado: 'Cancelado por cliente' }[p.estado];
    var auto = !!S.bandeja.odooAuto, revisa = p.estado === 'confirmado' && esVentas(rol) && !p.ventasOk;   // Ventas corrige sacos y factura antes de registrarlo
    var editable = revisa || (p.estado === 'enviado' && (rol === 'vendedor' || rol === 'admin' || rol === 'gerencia'));
    var h = '<article class="clis-card" data-id="' + p.id + '"><div class="clis-entre"><div><h4>' + esc(p.folio) + ' · ' + esc(p.skanName || p.razonSocial) + '</h4><div class="clis-mini">' + fh(p.creado) + (p.contacto ? ' · ' + esc(p.contacto) : '') + ' · ' + esc(p.vendedorNombre || '') + (p.origen === 'vendedor' ? ' · <b>📝 levantado por su vendedor</b>' : ' · 📱 desde la app del cliente') + '</div>' + (p.clienteNuevo ? '<div class="clis-mini" style="color:var(--w);font-weight:700">⭐ Cliente nuevo: dalo de alta en Odoo antes de registrar el pedido</div>' : '') + '</div><span class="clis-badge clis-b-' + p.estado + '">' + et + '</span></div>';
    if (i >= 0) h += '<div class="clis-linea">' + orden.map(function (x, k) { return '<i class="' + (k <= i ? (p.estado === 'facturado' ? 'fin' : 'on') : '') + '"></i>'; }).join('') + '</div>';
    h += '<div class="clis-fila clis-mini"><b style="color:var(--t)">' + esc(p.entregaLabel || (p.modalidad === 'recoge' ? 'Recoge en planta' : 'Entrega')) + '</b>' + (p.negocio && p.negocio.lat ? ' · <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + p.negocio.lat + ',' + p.negocio.lng + '">ver ubicación</a>' : '') + (p.negocio && p.negocio.dir ? ' · ' + esc(p.negocio.dir) : '') + '</div>';
    h += '<div class="clis-items">' + p.items.map(function (it) {
      var conF = typeof it.conFactura === 'boolean';
      var chk = conF && editable ? '<label title="Lleva factura" style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;margin-right:6px;white-space:nowrap"><input type="checkbox" data-fac="' + esc(it.code) + '"' + (it.conFactura ? ' checked' : '') + ' style="width:20px;height:20px;min-height:0;margin:0">🧾</label>' : '';
      var badge = conF && !editable ? '<span class="clis-badge ' + (it.conFactura ? 'clis-b-confirmado' : 'clis-b-cancelado') + '" style="font-size:11px;white-space:nowrap">' + (it.conFactura ? '🧾 Con factura' : 'Sin factura') + '</span>' : '';
      return '<div class="clis-entre"><span style="display:inline-flex;align-items:center;flex-wrap:wrap;gap:2px">' + chk + (editable ? '<input type="number" min="0" data-q="' + esc(it.code) + '" value="' + it.piezas + '" aria-label="Sacos de ' + esc(it.nombre) + '"> × ' : fmt(it.piezas) + ' × ') + esc(it.nombre) + '</span><span class="clis-fila">' + badge + (it.conIva ? '<span class="clis-mini">' + money(it.conIva) + ' c/u</span>' : '') + '</span></div>';
    }).join('') + (p.reqFactura ? '<div class="clis-mini"><b style="color:var(--t)">Factura: ' + ({ todo: 'todo el pedido', parcial: 'solo los productos con 🧾', no: 'el cliente no requiere factura' }[p.reqFactura] || '') + '</b>' + (editable ? ' · ☑️🧾 = lleva factura; ajústalo si el cliente te dice otra cosa' : '') + '</div>' : '') + '<div class="clis-entre"><b>' + fmt(p.items.reduce(function (a, x) { return a + x.piezas; }, 0)) + ' sacos · ' + fTon(p.ton != null ? p.ton : tonDe(p.items)) + '</b>' + (p.totales ? '<b>' + money(p.totales.total) + ' con IVA</b>' : '') + '</div></div>';
    if (p.ajustado) h += '<div class="clis-aviso w">Cantidades ajustadas (original: ' + (p.itemsOriginal || []).map(function (x) { return x.piezas + ' ' + x.nombre; }).join(', ') + ').</div>';
    if (p.nota) h += '<div class="clis-aviso i"><b>Nota del cliente:</b> ' + esc(p.nota) + '</div>';
    if (p.notaVendedor) h += '<div class="clis-mini"><b>Nota del vendedor:</b> ' + esc(p.notaVendedor) + '</div>';
    if (p.confirmadoPor) h += '<div class="clis-mini">Confirmado por ' + esc(p.confirmadoPor) + ' · ' + fh(p.confirmadoTs) + '</div>';
    if (p.remision) h += '<div class="clis-fila"><span class="clis-sello">✓ Fincado en Odoo · ' + esc(p.remision) + '</span><span class="clis-mini">por ' + esc(p.fincadoPor || '') + ' · ' + fh(p.fincadoTs) + '</span>' + ((rol === 'admin' || rol === 'gerencia') && ['fincado', 'liberado', 'facturado'].indexOf(p.estado) >= 0 ? '<button class="clis-btn ghost" data-acc="remision">Editar número</button>' : '') + '</div>';
    if (p.remHist && p.remHist.length) h += '<div class="clis-mini">Cambios de número: ' + p.remHist.map(function (r) { return esc(r.de) + ' → ' + esc(r.a) + ' (' + esc(r.motivo) + ', ' + esc(r.por) + ')'; }).join('; ') + '</div>';
    if (p.liberacion) h += '<div class="clis-aviso o"><b>Liberado ' + esc((p.liberacion.fecha || '').split('-').reverse().join('/')) + ' ' + esc(p.liberacion.hora || '') + '</b>' + (p.liberacion.unidad ? ' · ' + esc(p.liberacion.unidad) : '') + (p.liberacion.ton ? ' · <b>' + fTon(p.liberacion.ton) + ' cargadas</b>' : '') + ' · ' + (p.liberacion.origen === 'cargadores' ? 'por Cargadores' : 'manual') + '<br>' + (p.liberacion.lotes || []).map(function (l) { return esc(l.prod) + ' · lote ' + esc(l.lote) + ' · ' + l.sacos + ' sacos'; }).join('<br>') + '</div>';
    if (p.motivo) h += '<div class="clis-aviso r"><b>Motivo:</b> ' + esc(p.motivo) + '</div>';
    if (!revisa) h += bloqueCita(p, rol);
    // contacto
    var tel = p.telContacto || p.tel;
    if (tel) h += '<div class="clis-fila"><a class="clis-btn sec" href="tel:' + esc(tel) + '">📞 ' + esc(tel) + '</a><a class="clis-btn wa" target="_blank" rel="noopener" href="' + wa(tel, 'Hola ' + (p.contacto || '').split(' ')[0] + ', te llamo de Los 19 Hermanos por tu prepedido ' + p.folio + '.') + '">WhatsApp al cliente</a></div>';
    // acciones
    var deOtro = p.vk && rol !== 'vendedor';   // con vendedor asignado, solo él confirma (él llamó al cliente)
    if (p.estado === 'enviado' && rol === 'vendedor') h += '<details class="clis-citab" data-cita-det><summary style="cursor:pointer;font-weight:700">📅 Sugerir día y hora de carga (opcional)</summary><div data-cita-sel style="margin-top:8px"></div></details>';
    if (editable && !revisa) h += '<input data-nota placeholder="Nota interna (opcional)" style="width:100%"><div class="clis-fila">' + (deOtro ? '<span class="clis-mini">Lo confirma su vendedor: <b>' + esc(p.vendedorNombre || p.vk) + '</b></span>' : '<button class="clis-btn ok" data-acc="confirmar">✓ Ya lo validé por teléfono · Confirmar</button>') + '<button class="clis-btn sec" data-acc="rechazar">Rechazar</button></div>';
    if (p.errorOdoo) h += '<div class="clis-aviso r"><b>Odoo no lo ha aceptado:</b> ' + esc(p.errorOdoo) + '</div>';
    if (p.ventasOk && p.estado === 'confirmado') h += '<div class="clis-aviso i">✓ Aprobado por ' + esc(p.ventasOk.por) + ' · ' + fh(p.ventasOk.ts) + '. ' + (p.errorOdoo ? 'El ERP lo reintenta solo.' : 'El ERP lo está levantando en Odoo.') + '</div>';
    if (p.estado === 'confirmado' && !auto && (rol === 'admin' || rol === 'gerencia')) h += '<div class="clis-fila"><button class="clis-btn sec" data-acc="copiarOdoo">📋 Copiar datos para Odoo</button><span class="clis-mini">Cliente, códigos de producto, sacos, toneladas y entrega, listos para capturar.</span></div>';
    if (revisa) h += '<div class="clis-citab"><h4>📅 Horario de carga</h4>' + (p.cita ? '<div class="clis-mini">Sugerido por ' + esc(p.cita.por) + ': <b style="color:var(--t)">' + citaTx(p.cita) + '</b>. Muévelo si hace falta; Embarques lo confirma.</div>' : '<div class="clis-mini">Elige el horario; Embarques lo confirma.</div>') + '<div data-cita-sel></div></div>';
    if (auto && p.estado === 'confirmado' && esVentas(rol)) h += '<div class="clis-fila">' + (revisa ? '<button class="clis-btn ok" data-acc="aprobar">✓ Aprobar y levantar en Odoo</button>' : '') + '<button class="clis-btn sec" data-acc="rechazar">Cancelar</button></div>';
    if (p.estado === 'confirmado' && !auto && (rol === 'admin' || rol === 'gerencia')) h += '<div class="clis-fila"><input data-rem placeholder="No. de pedido / remisión en Odoo" style="flex:1;min-width:200px"><button class="clis-btn ok" data-acc="fincar">✓ Registrado en Odoo · Enviar a Embarques</button><button class="clis-btn sec" data-acc="rechazar">Cancelar</button></div><div class="clis-mini">Con ese número la app crea la carga en el Programador cuando Embarques la valide y reconoce la salida de Cargadores.</div>';
    if (p.estado === 'confirmado' && rol === 'vendedor' && p.origen === 'vendedor') h += '<div class="clis-fila"><button class="clis-btn sec" data-acc="rechazar">Cancelar este prepedido</button></div>';
    if (p.estado === 'confirmado' && rol === 'vendedor') h += '<a class="clis-btn wa" target="_blank" rel="noopener" href="' + wa(S.bandeja.waAdmin, 'Confirmé el prepedido ' + p.folio + ' de ' + (p.skanName || '') + ' (' + p.items.map(function (x) { return x.piezas + ' ' + x.nombre; }).join(', ') + '). ¿Me ayudan a fincarlo en Odoo?') + '">Avisar a Administración por WhatsApp</a>';
    if (p.estado === 'fincado' && (rol === 'admin' || rol === 'gerencia' || rol === 'programacion')) h += '<div class="clis-fila"><span class="clis-mini" style="flex:1">Se libera solo cuando Cargadores finaliza la unidad con el pedido <b>' + esc(p.remision) + '</b>.</span><button class="clis-btn sec" data-acc="liberar">Liberar manualmente</button>' + (DEMO ? '<button class="clis-btn" data-acc="simCarga">Simular Cargadores</button>' : '') + '</div>';
    if (p.estado === 'liberado' && (rol === 'admin' || rol === 'gerencia')) h += '<div class="clis-fila"><span class="clis-mini" style="flex:1">Se marca facturado solo cuando ventas publica la facturación que lo incluye.</span><button class="clis-btn sec" data-acc="facturado">Marcar facturado</button>' + (DEMO ? '<button class="clis-btn" data-acc="simFact">Simular facturación</button>' : '') + '</div>';
    return h + '</article>';
  }
  function enlazarPedidos(c) {
    var buscaP = function (el) { var id = el.closest('[data-id]').dataset.id; return (S.bandeja.pedidos || []).filter(function (x) { return x.id === id; })[0]; };
    $$('[data-cita-sel]', c).forEach(function (x) {   // selector de horario dentro de la tarjeta (se arma al verse, para no pedir la agenda de más)
      var p = buscaP(x), v = x._cita = Object.assign({ fecha: '', hora: '', tipo: '' }, p.cita ? { fecha: p.cita.fecha, hora: p.cita.hora, tipo: p.cita.tipo } : {}), det = x.closest('details');
      if (det) det.addEventListener('toggle', function () { if (det.open && !x.innerHTML) selectorCita(x, v, { sugiere: true, pedido: p }); }); else selectorCita(x, v, { pedido: p });
    });
    var itemsDe = function (card) { return $$('[data-q]', card).map(function (i) { var x = { code: i.dataset.q, piezas: Number(i.value) || 0 }; var f = $('[data-fac="' + i.dataset.q + '"]', card); if (f) x.conFactura = !!f.checked; return x; }); };
    var citaDe = function (card) { var x = $('[data-cita-sel]', card); return x && x._cita && (x._cita.fecha || x._cita.hora) && x.innerHTML ? x._cita : null; };
    $$('[data-acc]', c).forEach(function (b) {
      b.onclick = function () {
        var card = b.closest('[data-id]'), id = card.dataset.id, acc = b.dataset.acc;
        var p = (S.bandeja.pedidos || []).filter(function (x) { return x.id === id; })[0];
        var hecho = function (t) { toast(t); return refrescarBandeja(true).then(function () { pintarTabs(); if (S.tab === 'agenda') vAgenda($('#clis-cuerpo'), true); else pintarCuerpo(); }); };
        var falla = function (e) { b.disabled = false; toast(e.error || 'No se pudo', true); };
        if (acc === 'confirmar') {
          var items = itemsDe(card);
          b.disabled = true; api('staff', 'confirmar', { id: id, items: items, notaInterna: ($('[data-nota]', card) || {}).value || '', cita: citaDe(card) }).then(function () { return hecho('Confirmado. Administración ya lo ve para fincarlo.'); }).catch(falla);
        } else if (acc === 'rechazar') {
          var m = prompt(p.origen === 'vendedor' && p.estado === 'confirmado' ? 'Motivo de la cancelación:' : 'Motivo (lo verá el cliente):'); if (!m) return;
          b.disabled = true; api('staff', 'rechazar', { id: id, motivo: m }).then(function () { return hecho('Prepedido rechazado'); }).catch(falla);
        } else if (acc === 'fincar') {
          var r = ($('[data-rem]', card).value || '').trim(); if (!r) { toast('Escribe el número de Odoo', true); return; }
          var ci = citaDe(card); if (!ci || !ci.fecha || !ci.hora) { toast('Elige el día y la hora de carga', true); return; }
          b.disabled = true; api('staff', 'fincar', { id: id, remision: r, items: itemsDe(card), cita: ci }).then(function () { return hecho('Registrado con ' + r + '. Embarques ya lo ve para validarlo.'); }).catch(falla);
        } else if (acc === 'aprobar') {
          var ca = citaDe(card); if (!ca || !ca.fecha || !ca.hora) { toast('Elige el día y la hora de carga', true); return; }
          b.disabled = true; b.textContent = 'Levantando en Odoo…'; api('staff', 'aprobar', { id: id, items: itemsDe(card), cita: ca }).then(function (r) { return hecho(r.remision ? 'Levantado en Odoo: ' + r.remision + '. Embarques ya lo ve para validarlo.' : 'Aprobado. El ERP lo está levantando en Odoo.'); }).catch(function (e) { b.textContent = '✓ Aprobar y levantar en Odoo'; falla(e); });
        } else if (acc === 'citaVal' || acc === 'citaMov') {
          editorCita(p, $('[data-cita-ed]', card), acc === 'citaVal', hecho);
        } else if (acc === 'remision') {
          var n = prompt('Número correcto de pedido / remisión en Odoo:', p.remision || ''); if (!n) return;
          var mo = prompt('¿Por qué cambió el número?'); if (!mo) return;
          api('staff', 'editarRemision', { id: id, remision: n, motivo: mo }).then(function () { return hecho('Número actualizado'); }).catch(falla);
        } else if (acc === 'liberar') {
          var hora = prompt('Hora de salida (HH:MM):', new Date().toTimeString().slice(0, 5)); if (!hora) return;
          var lotes = prompt('Lotes (opcional) — formato: producto|lote|sacos; separa con punto y coma', '') || '';
          var L = lotes.split(';').map(function (x) { var a = x.split('|'); return a.length >= 2 ? { prod: a[0].trim(), lote: (a[1] || '').trim(), sacos: Number(a[2]) || 0 } : null; }).filter(Boolean);
          api('staff', 'liberarManual', { id: id, hora: hora, lotes: L }).then(function () { return hecho('Liberado; el cliente recibió el aviso'); }).catch(falla);
        } else if (acc === 'facturado') {
          var fa = prompt('Número de factura (opcional):', '') || '';
          api('staff', 'facturado', { id: id, factura: fa }).then(function () { return hecho('Marcado facturado'); }).catch(falla);
        } else if (acc === 'copiarOdoo') {
          var tx = 'PREPEDIDO ' + p.folio + '\nCliente: ' + (p.skanName || p.razonSocial) + (p.numCliente ? ' (No. ' + p.numCliente + ')' : '') + '\nVendedor: ' + (p.vendedorNombre || '') +
            '\nEntrega: ' + (p.entregaLabel || p.modalidad) + (p.negocio && p.negocio.dir ? ' · ' + p.negocio.dir : '') + '\n' +
            p.items.map(function (it) { return it.code + '\t' + it.piezas + ' sacos\t' + it.nombre + (it.precio ? '\t$' + it.precio : '') + (typeof it.conFactura === 'boolean' ? (it.conFactura ? '\tCON FACTURA' : '\tSIN FACTURA') : ''); }).join('\n') +
            '\nTotal: ' + p.items.reduce(function (a, x) { return a + x.piezas; }, 0) + ' sacos · ' + fTon(p.ton != null ? p.ton : tonDe(p.items)) + ([p.nota, p.notaVendedor].filter(Boolean).length ? '\nNotas: ' + [p.nota, p.notaVendedor].filter(Boolean).join(' · ') : '');
          var ok = function () { toast('Copiado. Pégalo como referencia al capturar en Odoo.'); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx).then(ok, function () { prompt('Copia el texto:', tx); }); else prompt('Copia el texto:', tx);
        } else if (acc === 'simCarga') {
          W.CliDemo.simularCargador(p.remision).then(function () { return hecho('Cargadores finalizó la unidad (simulado)'); });
        } else if (acc === 'simFact') {
          W.CliDemo.simularFacturacion(p.items.reduce(function (a, x) { return a + x.piezas; }, 0));
          hecho('Ventas publicó la facturación (simulado). El estado cambia cuando el cliente abre su app.');
        }
      };
    });
  }

  /* ================= AGENDA: utilidades ================= */
  var DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fIso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fMas(f, n) { var d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return fIso(d); }
  function fTx(f) { if (!f) return ''; var d = new Date(f + 'T12:00:00'); return DIAS[d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()]; }
  function hMin(h) { var m = /^(\d\d?):(\d\d)/.exec(h || ''); return m ? +m[1] * 60 + +m[2] : null; }
  function hTx(m) { return ('0' + Math.floor(m / 60) % 24).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  function citaTx(c) { return c ? fTx(c.fecha) + ' · ' + c.hora + ' h' : ''; }
  function idNuevo() { var a = ''; try { var u = new Uint8Array(12); crypto.getRandomValues(u); a = Array.prototype.map.call(u, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); } catch (e) { a = Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + 'x'; } return a.slice(0, 24); }
  function durDe(P, tipo) { return ((P.limites || {})[tipo] || 45) + (P.maniobra || 0); }
  function esEmb(rol) { return rol === 'programacion' || rol === 'progmaster' || rol === 'gerencia'; }
  function esVentas(rol) { return rol === 'admin' || rol === 'gerencia'; }
  // Unidades que se enciman con ese horario (sin contar el propio pedido)
  function encimadas(lista, P, hora, tipo, menos) {
    var a = hMin(hora), b = a + durDe(P, tipo); if (a == null) return [];
    return (lista || []).filter(function (x) { if (!x.h || x.est === 'cancelado' || (menos && (x.k === 'p_' + menos.id || (menos.cita && x.k === menos.cita.emb)))) return false; var i = hMin(x.h); return i < b && i + durDe(P, x.tipo) > a; });
  }
  function traerAgenda(desde, dias) { return api('staff', 'agenda', { desde: desde, dias: dias }); }

  /* Selector de día + hora + unidad con disponibilidad. v = {fecha,hora,tipo}; se modifica en el lugar */
  function selectorCita(cont, v, op) {
    op = op || {}; var P = null, L = [], turno = 0;
    cont.innerHTML = '<div class="clis-cita"><label class="c">Día<input type="date" data-cf value="' + esc(v.fecha || '') + '"></label><label class="c">Hora de llegada<input type="time" step="300" data-ch value="' + esc(v.hora || '') + '"></label><label class="c">Unidad<select data-ct><option value="">Por definir</option></select></label>' + (op.anden ? '<label class="c">Andén<input data-ca value="' + esc(v.anden || '') + '" placeholder="' + (S.bandeja && S.bandeja.odooAuto ? 'Obligatorio' : 'Opcional') + '" maxlength="20"></label>' : '') + '</div><div data-cd class="clis-mini">Cargando horarios…</div>';
    var f = $('[data-cf]', cont), h = $('[data-ch]', cont), t = $('[data-ct]', cont), d = $('[data-cd]', cont), an = $('[data-ca]', cont);
    function pinta() {
      if (!P) return;
      if (!v.fecha) { d.innerHTML = '<span class="clis-mini">Elige el día para ver los horarios disponibles.</span>'; return; }
      var ini = hMin(P.ini), fin = hMin(P.fin), hoy = v.fecha === P.hoy, ya = new Date(), min = hoy ? ya.getHours() * 60 + ya.getMinutes() : -1, ch = '';
      for (var m = ini; m < fin; m += 30) { if (m < min) continue; var n = encimadas(L, P, hTx(m), v.tipo, op.pedido).length, lleno = n >= P.andenes || m + durDe(P, v.tipo) > fin + (P.maniobra || 0); ch += '<button type="button" data-hh="' + hTx(m) + '" class="' + (lleno ? 'no' : '') + '" aria-pressed="' + (v.hora === hTx(m)) + '" title="' + (lleno ? 'Ocupado o fuera de horario' : 'Disponible') + '">' + hTx(m) + '</button>'; }
      var av = '';
      if (v.hora) {
        var e = encimadas(L, P, v.hora, v.tipo, op.pedido), hm = hMin(v.hora);
        if (hm < ini || hm + durDe(P, v.tipo) > fin + (P.maniobra || 0)) av = '<div class="clis-aviso w">Queda fuera del horario de embarques (' + P.ini + ' a ' + P.fin + '): sería tiempo extra.</div>';
        else if (e.length >= P.andenes) av = '<div class="clis-aviso w">Se encima con ' + e.slice(0, 3).map(function (x) { return x.h + ' ' + (x.ajeno ? 'otra unidad' : esc(x.cli || 'otra unidad')) + (x.t === 'pre' ? ' (por validar)' : ''); }).join(', ') + '. ' + (op.sugiere ? 'Puedes sugerirlo; Ventas y Embarques lo acomodan.' : 'Revisa si cabe antes de guardar.') + '</div>';
        else av = '<div class="clis-aviso o">✓ Horario disponible: ' + fTx(v.fecha) + ', ' + v.hora + ' h.</div>';
      }
      d.innerHTML = '<div class="clis-horas">' + (ch || '<span class="clis-mini">Hoy ya no quedan horarios. Elige otro día.</span>') + '</div>' + av;
      $$('[data-hh]', d).forEach(function (b) { b.onclick = function () { v.hora = b.dataset.hh; h.value = v.hora; pinta(); }; });
    }
    function carga() {
      if (!v.fecha) { if (!P) traerAgenda(null, 1).then(lista); else pinta(); return; }
      var k = ++turno; traerAgenda(v.fecha, 1).then(function (r) { if (k === turno) lista(r); }).catch(function (e) { if (k === turno) d.innerHTML = '<div class="clis-aviso r">' + esc(e.error || 'No se pudo consultar la agenda') + '</div>'; });
    }
    function lista(r) {
      if (!P) { t.innerHTML = '<option value="">Por definir</option>' + Object.keys(r.params.limites).map(function (x) { return '<option' + (x === v.tipo ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); f.min = r.params.hoy; if (v.tipo && t.value !== v.tipo) { var o = D.createElement('option'); o.textContent = v.tipo; t.appendChild(o); t.value = v.tipo; } }
      P = r.params; L = r.dias[v.fecha] || []; pinta();
    }
    f.onchange = function () { v.fecha = f.value; L = []; carga(); }; h.onchange = function () { v.hora = h.value; pinta(); }; t.onchange = function () { v.tipo = t.value; pinta(); }; if (an) an.oninput = function () { v.anden = an.value; };
    carga();
  }

  /* Bloque de horario dentro de la tarjeta de un pedido */
  function bloqueCita(p, rol) {
    if (['confirmado', 'fincado', 'enviado'].indexOf(p.estado) < 0) return '';
    var c = p.cita, h = '<div class="clis-citab">';
    if (c) {
      var et = c.estado === 'validada' ? (c.prop ? ['w', '🔁 Piden cambiarlo a ' + citaTx(c.prop) + ' (' + esc(c.prop.por) + (c.prop.nota ? ': ' + esc(c.prop.nota) : '') + '). Falta que Embarques lo acepte; mientras sigue ' + citaTx(c) + '.'] : ['o', '✓ Carga confirmada por Embarques: <b>' + citaTx(c) + '</b>' + (c.tipo ? ' · ' + esc(c.tipo) : '') + (c.anden ? ' · andén ' + esc(c.anden) : '')])
        : c.estado === 'propuesta' ? ['i', '📅 Horario acomodado por Ventas: <b>' + citaTx(c) + '</b>' + (c.tipo ? ' · ' + esc(c.tipo) : '') + '. Falta que Embarques lo valide.'] : ['w', '📅 Sugerido por ' + esc(c.por) + ': <b>' + citaTx(c) + '</b>' + (c.tipo ? ' · ' + esc(c.tipo) : '') + '. Ventas lo revisa.'];
      h += '<div class="clis-aviso ' + et[0] + '">' + et[1] + '</div>';
    } else if (p.estado === 'fincado') h += '<div class="clis-aviso w">Este pedido no tiene horario de carga.</div>';
    var pend = p.estado === 'fincado' && c && (c.estado !== 'validada' || c.prop);
    var b = [];
    if (p.estado === 'fincado' && esEmb(rol)) b.push('<button class="clis-btn' + (pend ? ' ok' : ' sec') + '" data-acc="citaVal">' + (pend ? '✓ Validar o cambiar horario' : c ? 'Cambiar horario' : '📅 Programar carga') + '</button>');
    else if (p.estado !== 'enviado' && (rol === 'vendedor' ? !(c && c.estado === 'propuesta') : rol === 'admin' && p.estado === 'fincado')) b.push('<button class="clis-btn sec" data-acc="citaMov">' + (c && c.estado === 'validada' ? '🔁 Pedir cambio de horario' : c ? 'Mover horario' : '📅 Sugerir horario') + '</button>');
    if (c && c.estado === 'validada' && rol !== 'vendedor') b.push('<a class="clis-btn ghost" target="_blank" rel="noopener" href="' + esc(ligaGoogle(p)) + '">Copiar a Google Calendar</a>');
    return h + (b.length ? '<div class="clis-fila">' + b.join('') + '</div>' : '') + '<div data-cita-ed></div></div>';
  }
  function ligaGoogle(p) {
    var c = p.cita, i = hMin(c.hora), f = c.fecha.replace(/-/g, ''), fin = Math.min(i + 60, 1439), z = function (m) { return f + 'T' + hTx(m).replace(':', '') + '00'; };
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&ctz=America/Mexico_City&text=' + encodeURIComponent((p.remision || p.folio) + ' · ' + (p.skanName || '') + (c.tipo ? ' · ' + c.tipo : '')) + '&dates=' + z(i) + '/' + z(fin) + '&details=' + encodeURIComponent(p.items.map(function (x) { return x.piezas + ' × ' + x.nombre; }).join('\n') + '\n' + fTon(p.ton != null ? p.ton : tonDe(p.items)) + '\n' + (p.entregaLabel || '') + (p.notaVendedor ? '\n' + p.notaVendedor : ''));
  }
  function editorCita(p, box, valida, listo) {
    if (box.innerHTML) { box.innerHTML = ''; return; }
    var c = (p.cita && p.cita.prop) || p.cita || {}, v = { fecha: c.fecha || '', hora: c.hora || '', tipo: c.tipo || '', anden: (p.cita && p.cita.anden) || '' }, junta = valida && !S.bandeja.odooAuto && !(p.cita && p.cita.emb);
    box.innerHTML = '<div class="clis-card" style="background:var(--p)"><div data-sel></div>' + (junta ? '<label class="c">¿Va en una unidad ya programada?<select data-junta><option value="">No, es una unidad nueva</option></select></label>' : '') + '<input data-cn placeholder="Comentario (opcional)" maxlength="160" style="width:100%"><div class="clis-fila"><button class="clis-btn ok" data-si>' + (valida ? '✓ Validar y programar' : p.cita && p.cita.estado === 'validada' ? 'Enviar a Embarques' : 'Guardar horario') + '</button>' + (valida && p.cita && p.cita.estado === 'validada' && p.cita.prop ? '<button class="clis-btn sec" data-igual>Dejarlo como estaba</button>' : '') + '<button class="clis-btn ghost" data-no>Cerrar</button></div></div>';
    selectorCita($('[data-sel]', box), v, { anden: valida, pedido: p });
    var ju = $('[data-junta]', box);
    if (ju) { var llena = function () { if (!v.fecha) return; traerAgenda(v.fecha, 1).then(function (r) { ju.innerHTML = '<option value="">No, es una unidad nueva</option>' + (r.dias[v.fecha] || []).filter(function (x) { return x.t === 'emb' && x.est === 'programado'; }).map(function (x) { return '<option value="' + esc(x.k) + '">' + esc(x.h || 's/h') + ' · ' + esc(x.cli) + (x.tipo ? ' · ' + esc(x.tipo) : '') + (x.ton ? ' · ' + fTon(x.ton) : '') + '</option>'; }).join(''); }).catch(function () {}); }; llena(); $('[data-cf]', box).addEventListener('change', llena); }
    var manda = function (b, cita) {
      if (!(ju && ju.value) && (!cita.fecha || !cita.hora)) { toast('Elige el día y la hora', true); return; }
      b.disabled = true; var nota = $('[data-cn]', box).value;
      api('staff', valida ? 'citaValidar' : 'citaMover', valida ? { id: p.id, cita: cita, anden: cita.anden || '', juntar: ju ? ju.value : '', nota: nota } : { id: p.id, cita: Object.assign({ nota: nota }, cita) })
        .then(function () { listo(valida ? 'Carga programada. Ya aparece en el Programador y en Cargadores.' : 'Horario guardado; ya se avisó.'); }).catch(function (e) { b.disabled = false; toast(e.error || 'No se pudo', true); });
    };
    $('[data-si]', box).onclick = function () { manda(this, v); }; $('[data-no]', box).onclick = function () { box.innerHTML = ''; };
    var ig = $('[data-igual]', box); if (ig) ig.onclick = function () { manda(ig, { fecha: p.cita.fecha, hora: p.cita.hora, tipo: p.cita.tipo, anden: p.cita.anden }); };
  }

  /* ================= LEVANTAR PREPEDIDO (vendedor) ================= */
  function nvVacio() { return { clave: idNuevo(), cli: null, q: {}, f: {}, mod: 'recoge', esc: '', destino: '', nota: '', tel: '', cita: { fecha: '', hora: '', tipo: '' } }; }
  function vNuevo(c) {
    if (!S.nv) S.nv = nvVacio();
    c.innerHTML = '<div class="clis-mut">Cargando tu cartera…</div>';
    (S.nvD ? Promise.resolve(S.nvD) : api('staff', 'nuevoDatos', {}).then(function (r) { S.nvD = r; return r; })).then(function (r) {
      if (S.tab !== 'nuevo') return;
      if (S.nvCli) { var k = keyp(S.nvCli), x = r.clientes.filter(function (y) { return keyp(y.n) === k; })[0]; S.nvCli = null; if (x && !(S.nv.cli && keyp(S.nv.cli.n) === k)) { S.nv = nvVacio(); S.nv.cli = x; } }
      if (S.nv.cli) nvPedido(c); else nvClientes(c, r);
    }).catch(function (e) { c.innerHTML = '<div class="clis-aviso r">' + esc(e.error || 'No se pudo cargar') + '</div>'; });
  }
  function nvClientes(c, r) {
    if (!r.carteras.length) { c.innerHTML = '<div class="clis-aviso w">Tu usuario no tiene una cartera asignada para levantar prepedidos.</div>'; return; }
    c.innerHTML = '<div><h3>Levantar prepedido</h3><div class="clis-mini">Sale autorizado por ti y pasa directo a revisión de Ventas.</div></div><input id="nv-q" type="search" placeholder="¿Para qué cliente? Escribe parte del nombre" autocomplete="off"><div id="nv-l" style="display:grid;gap:6px"></div>';
    var q = $('#nv-q', c), l = $('#nv-l', c);
    var pinta = function () {
      var t = String(q.value).split(/\s+/).map(keyp).filter(Boolean), m = r.clientes.filter(function (x) { var k = keyp(x.n); return t.every(function (y) { return k.indexOf(y) >= 0; }); });
      l.innerHTML = m.slice(0, 40).map(function (x) { return '<button class="clis-op" data-i="' + r.clientes.indexOf(x) + '"><b>' + esc(x.n) + '</b><span class="clis-mini">' + (x.avg ? fmt(x.avg) + ' sacos/mes' : 'sin compras recientes') + (r.carteras.length > 1 ? ' · ' + esc(x.v) : '') + '</span></button>'; }).join('') +
        (m.length > 40 ? '<div class="clis-mini">Hay ' + (m.length - 40) + ' más. Escribe el nombre para encontrarlo.</div>' : '') +
        (q.value.trim().length >= 3 ? '<div class="clis-card"><div class="clis-mini">¿No aparece porque es cliente nuevo?</div><div class="clis-fila">' + (r.carteras.length > 1 ? '<select id="nv-vk">' + r.carteras.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join('') + '</select>' : '') + '<button class="clis-btn sec" id="nv-n">Levantar a «' + esc(q.value.trim().toUpperCase()) + '» como cliente nuevo</button></div></div>' : '');
      $$('[data-i]', l).forEach(function (b) { b.onclick = function () { S.nv.cli = r.clientes[+b.dataset.i]; nvPedido(c); }; });
      var n = $('#nv-n', l); if (n) n.onclick = function () { S.nv.cli = { n: q.value.trim().toUpperCase(), vk: ($('#nv-vk', l) || {}).value || r.carteras[0], nuevo: true }; nvPedido(c); };
    };
    q.oninput = pinta; pinta(); if (W.innerWidth > 700) q.focus();
  }
  function nvPedido(c) {
    var N = S.nv; c.innerHTML = '<div class="clis-mut">Cargando productos…</div>';
    api('staff', 'nuevoCliente', { skanName: N.cli.n, vk: N.cli.vk, nuevo: !!N.cli.nuevo }).then(function (r) {
      if (S.tab !== 'nuevo' || S.nv !== N) return;
      var pr = r.precios, ent = pr.entregas || [], escs = [];
      if (pr.mostrar) pr.productos.forEach(function (p) { (p.escenarios || []).forEach(function (e) { if (e.tipo === 'entrega' && !escs.some(function (x) { return x.id === e.id; })) escs.push({ id: e.id, label: e.label }); }); }); else escs = ent;
      if (!N.esc && escs[0]) N.esc = escs[0].id;
      c.innerHTML = '<div class="clis-barra"><div><h3>' + esc(N.cli.n) + '</h3><div class="clis-mini">' + (N.cli.nuevo ? '⭐ Cliente nuevo: Ventas lo da de alta en Odoo antes de registrarlo.' : 'Prepedido levantado y autorizado por ti') + '</div></div><button class="clis-btn ghost" id="nv-c">Cambiar cliente</button></div>' +
        '<section class="clis-card"><h4>1. Productos y sacos</h4><div class="clis-prods">' + pr.productos.map(function (p) {
          return '<div class="clis-prod' + (p.agotado ? ' off' : '') + '"><div><b>' + esc(p.nombre) + '</b><div class="clis-mini">' + (p.agotado ? 'No disponible por ahora' : p.kg + ' kg' + (p.premium ? ' · Premium' : '')) + '</div></div>' + (p.agotado ? '' : '<div class="clis-cant"><button type="button" data-m="-10" data-c="' + esc(p.code) + '" aria-label="Quitar 10">−</button><input type="number" inputmode="numeric" min="0" max="3000" data-nq="' + esc(p.code) + '" value="' + (N.q[p.code] || '') + '" placeholder="0" aria-label="Sacos de ' + esc(p.nombre) + '"><button type="button" data-m="10" data-c="' + esc(p.code) + '" aria-label="Agregar 10">+</button><label title="Lleva factura"><input type="checkbox" data-nf="' + esc(p.code) + '"' + (N.f[p.code] === false ? '' : ' checked') + '>🧾</label></div>') + '</div>';
        }).join('') + '</div><div class="clis-mini">🧾 marcado = ese producto lleva factura.</div><div id="nv-t" class="clis-aviso i"></div></section>' +
        '<section class="clis-card"><h4>2. Entrega</h4><div class="clis-chips"><button type="button" data-mod="recoge">Recoge en planta</button><button type="button" data-mod="entrega">Se le entrega</button></div><div id="nv-e"></div></section>' +
        '<section class="clis-card"><h4>3. Día y hora de llegada de la unidad</h4><div class="clis-mini">Es tu sugerencia. Ventas la acomoda según disponibilidad y Embarques la confirma; te avisamos aquí si cambia.</div><div id="nv-s"></div></section>' +
        '<section class="clis-card"><label class="c">Nota para Ventas (opcional)<textarea id="nv-n" maxlength="400" placeholder="Ej. llega con unidad propia, placas…">' + esc(N.nota) + '</textarea></label>' + (N.cli.nuevo ? '<label class="c">Teléfono del cliente<input id="nv-tel" inputmode="tel" value="' + esc(N.tel) + '" placeholder="10 dígitos"></label>' : '') + '<button class="clis-btn ok" id="nv-ok" style="justify-content:center;font-size:15px;min-height:46px">✓ Autorizar y enviar a Ventas</button></section>';
      var prod = {}; pr.productos.forEach(function (p) { prod[p.code] = p; });
      var items = function () { return Object.keys(N.q).filter(function (k) { return N.q[k] > 0 && prod[k] && !prod[k].agotado; }).map(function (k) { return { code: k, piezas: N.q[k], conFactura: N.f[k] !== false }; }); };
      var tot = function () {
        var it = items(), sac = 0, kg = 0, din = 0, falta = false, id = N.mod === 'recoge' ? 'recoge' : N.esc;
        it.forEach(function (x) { var p = prod[x.code], e = (p.escenarios || []).filter(function (y) { return y.id === id; })[0]; sac += x.piezas; kg += x.piezas * p.kg; if (e) din += e.conIva * x.piezas; else falta = true; });
        var u = (pr.unidades || []).filter(function (x) { return x.ton >= kg / 1000; })[0];
        $('#nv-t', c).innerHTML = sac ? '<b>' + fmt(sac) + ' sacos · ' + fTon(kg / 1000) + '</b>' + (pr.mostrar && !falta ? ' · <b>' + money(din) + '</b> con IVA' : '') + (u ? ' · cabe en ' + esc(u.nombre) : pr.unidades && pr.unidades.length ? ' · necesita más de una unidad' : '') : 'Agrega los sacos de cada producto.';
      };
      var entrega = function () {
        $$('[data-mod]', c).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mod === N.mod); });
        $('#nv-e', c).innerHTML = N.mod === 'recoge' ? '' : '<div class="clis-grid2">' + (escs.length ? '<label class="c">Ruta<select id="nv-r">' + escs.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === N.esc ? ' selected' : '') + '>' + esc(x.label) + '</option>'; }).join('') + '</select></label>' : '') + '<label class="c">Destino<input id="nv-d" maxlength="80" value="' + esc(N.destino) + '" placeholder="Ciudad o domicilio de entrega"></label></div>';
        var ru = $('#nv-r', c); if (ru) ru.onchange = function () { N.esc = ru.value; tot(); }; var de = $('#nv-d', c); if (de) de.oninput = function () { N.destino = de.value; }; tot();
      };
      $$('[data-mod]', c).forEach(function (b) { b.onclick = function () { N.mod = b.dataset.mod; entrega(); }; });
      $$('[data-nq]', c).forEach(function (i) { i.oninput = function () { N.q[i.dataset.nq] = Math.max(0, Math.floor(Number(i.value) || 0)); tot(); }; });
      $$('[data-m]', c).forEach(function (b) { b.onclick = function () { var k = b.dataset.c, i = $('[data-nq="' + k + '"]', c); N.q[k] = Math.max(0, (N.q[k] || 0) + Number(b.dataset.m)); i.value = N.q[k] || ''; tot(); }; });
      $$('[data-nf]', c).forEach(function (i) { i.onchange = function () { N.f[i.dataset.nf] = i.checked; }; });
      $('#nv-n', c).oninput = function () { N.nota = this.value; }; var te = $('#nv-tel', c); if (te) te.oninput = function () { N.tel = te.value; };
      $('#nv-c', c).onclick = function () { S.nv = nvVacio(); vNuevo(c); };
      entrega(); selectorCita($('#nv-s', c), N.cita, { sugiere: true });
      $('#nv-ok', c).onclick = function () {
        var b = this, it = items();
        if (!it.length) { toast('Agrega al menos un producto', true); return; }
        if (N.mod === 'entrega' && !escs.length && !N.destino.trim()) { toast('Escribe el destino de la entrega', true); return; }
        if (!N.cita.fecha || !N.cita.hora) { toast('Sugiere el día y la hora de llegada', true); return; }
        b.disabled = true; b.textContent = 'Enviando…';
        api('staff', 'crearPrepedido', { clave: N.clave, skanName: N.cli.n, vk: N.cli.vk, nuevo: !!N.cli.nuevo, tel: N.tel, items: it, modalidad: N.mod, escenario: N.mod === 'recoge' ? 'recoge' : N.esc, destino: N.destino, nota: N.nota, cita: N.cita })
          .then(function (r) { S.nv = null; S.tab = 'pedidos'; S.filtro = 'confirmado'; toast('Prepedido ' + r.pedido.folio + ' enviado a Ventas'); return refrescarBandeja(true).then(pintar); })
          .catch(function (e) { b.disabled = false; b.textContent = '✓ Autorizar y enviar a Ventas'; toast(e.error || 'No se pudo enviar', true); });
      };
    }).catch(function (e) { c.innerHTML = '<div class="clis-aviso r">' + esc(e.error || 'No se pudo cargar') + '</div><button class="clis-btn sec" id="nv-x">Elegir otro cliente</button>'; $('#nv-x', c).onclick = function () { S.nv = nvVacio(); vNuevo(c); }; });
  }

  /* ================= AGENDA DE CARGAS ================= */
  function vAgenda(c, callado) {
    var rol = S.bandeja.yo.rol, hoy = fIso(new Date()); if (!S.agIni) S.agIni = hoy; if (!S.agDia) S.agDia = hoy;
    if (!callado) c.innerHTML = '<div class="clis-mut">Cargando agenda…</div>';
    return traerAgenda(S.agIni, 7).then(function (r) {
      if (S.tab !== 'agenda' || !c.isConnected) return;
      if (!r.dias[S.agDia]) S.agDia = S.agIni;
      var P = r.params, peds = S.bandeja.pedidos || [], L = r.dias[S.agDia] || [], porV = peds.filter(function (p) { return p.estado === 'fincado' && (!p.cita || p.cita.estado !== 'validada' || p.cita.prop); });
      porV.sort(function (a, b) { var x = (a.cita && (a.cita.prop || a.cita)) || {}, y = (b.cita && (b.cita.prop || b.cita)) || {}; return ((x.fecha || '9') + x.hora).localeCompare((y.fecha || '9') + y.hora); });
      var h = '<div class="clis-barra"><div><h3>Agenda de cargas</h3><div class="clis-mini">' + ({ vendedor: 'Tus pedidos y los horarios ocupados', admin: 'Acomoda los horarios; Embarques los confirma', gerencia: 'Vista completa' }[rol] || 'Tú tienes la última palabra: valida o cambia cada horario') + '</div></div><div class="clis-fila"><button class="clis-btn sec" data-sem="-7" aria-label="Semana anterior">‹</button><button class="clis-btn sec" data-sem="0">Hoy</button><button class="clis-btn sec" data-sem="7" aria-label="Semana siguiente">›</button></div></div>';
      if (esEmb(rol) && porV.length) h += '<section style="display:grid;gap:10px"><h4>Por validar (' + porV.length + ')</h4>' + porV.map(function (p) { return '<article class="clis-card" data-id="' + p.id + '"><div class="clis-entre"><div><h4>' + esc(p.remision) + ' · ' + esc(p.skanName) + '</h4><div class="clis-mini">' + p.items.map(function (i) { return fmt(i.piezas) + ' ' + esc(i.nombre); }).join(', ') + '</div><div class="clis-mini">' + fTon(p.ton != null ? p.ton : tonDe(p.items)) + ' · ' + esc(p.entregaLabel || '') + ' · ' + esc(p.vendedorNombre || '') + (p.notaVendedor ? ' · ' + esc(p.notaVendedor) : '') + '</div></div></div>' + bloqueCita(p, rol) + '</article>'; }).join('') + '</section>';
      h += '<div class="clis-dias" role="group" aria-label="Día">' + Object.keys(r.dias).map(function (f) { var n = r.dias[f].filter(function (x) { return x.est !== 'cancelado'; }), pre = n.filter(function (x) { return x.t === 'pre'; }).length, d = new Date(f + 'T12:00:00'); return '<button data-dia="' + f + '" aria-pressed="' + (f === S.agDia) + '"><small>' + (f === hoy ? 'hoy' : DIAS[d.getDay()]) + '</small><b>' + d.getDate() + '</b><small>' + (n.length ? n.length + ' carga' + (n.length > 1 ? 's' : '') : 'libre') + '</small>' + (pre ? '<i title="Por validar">' + pre + '</i>' : '') + '</button>'; }).join('') + '</div>';
      var viv = L.filter(function (x) { return x.est !== 'cancelado' && x.h; }), min = viv.reduce(function (a, x) { return a + durDe(P, x.tipo); }, 0), cap = (hMin(P.fin) - hMin(P.ini)) * P.andenes, pc = cap ? Math.round(min / cap * 100) : 0;
      h += '<section class="clis-card"><div class="clis-entre"><h4>' + fTx(S.agDia) + '</h4><span class="clis-mini">Andén ocupado al ' + pc + '% · horario ' + P.ini + ' a ' + P.fin + '</span></div><div class="clis-ocup"><i style="width:' + Math.min(100, pc) + '%' + (pc > 100 ? ';background:var(--r)' : '') + '"></i></div>';
      var ET = { sugerida: ['Sugerido', 'enviado'], propuesta: ['Por validar', 'enviado'], cambio: ['Piden cambio', 'enviado'], programado: ['Programado', 'fincado'], cargando: ['Cargando', 'confirmado'], salio: ['Salió', 'facturado'], cancelado: ['Cancelado', 'cancelado'] };
      h += L.length ? L.map(function (x) {
        var e = ET[x.est] || [x.est, 'cancelado'], enc = !x.ajeno && x.h && ['salio', 'cancelado'].indexOf(x.est) < 0 && encimadas(L.filter(function (y) { return y !== x; }), P, x.h, x.tipo).length >= P.andenes;
        return '<div class="clis-ag' + (x.t === 'pre' ? ' pre' : '') + (x.ajeno ? ' aj' : '') + (x.est === 'cancelado' ? ' can' : '') + '"><div class="h"><b>' + esc(x.h || 's/h') + '</b><small>' + (x.h ? 'a ' + hTx(hMin(x.h) + durDe(P, x.tipo)) : '') + '</small></div><div class="d"><b>' + (x.ajeno ? 'Horario ocupado' : esc(x.cli || 'Sin cliente')) + '</b><div class="clis-mini">' + [x.ajeno ? '' : x.ped, x.tipo, x.ton ? fTon(x.ton) : '', x.and ? 'andén ' + x.and : '', x.v].filter(Boolean).map(esc).join(' · ') + '</div>' + (enc && rol !== 'vendedor' ? '<div class="clis-mini" style="color:var(--w);font-weight:700">⚠ Se encima con otra unidad</div>' : '') + '</div><span class="clis-badge clis-b-' + e[1] + '">' + e[0] + '</span></div>';
      }).join('') : '<div class="clis-mut" style="padding:14px 0;text-align:center">Sin cargas este día.</div>';
      h += '</section>';
      c.innerHTML = h;
      $$('[data-dia]', c).forEach(function (b) { b.onclick = function () { S.agDia = b.dataset.dia; vAgenda(c, true); }; });
      $$('[data-sem]', c).forEach(function (b) { b.onclick = function () { var n = +b.dataset.sem; S.agIni = n ? fMas(S.agIni, n) : hoy; S.agDia = S.agIni; vAgenda(c, true); }; });
      enlazarPedidos(c);
    }).catch(function (e) { if (!callado) c.innerHTML = '<div class="clis-aviso r">' + esc(e.error || 'No se pudo cargar la agenda') + '</div>'; });
  }

  /* ================= AVISOS ================= */
  function vAvisos(c) {
    var l = S.bandeja.avisos || [];
    c.innerHTML = '<h3>Avisos</h3>' + (l.length ? '<section class="clis-card">' + l.map(function (a) { return '<div class="clis-avi' + (a.nuevo ? ' n' : '') + '"><b>' + esc(a.t) + '</b><div>' + esc(a.c) + '</div><div class="clis-mini">' + fh(a.ts) + (a.por ? ' · ' + esc(a.por) : '') + '</div></div>'; }).join('') + '</section>' : '<div class="clis-card clis-mut" style="text-align:center">Aquí te avisamos cuando se levante, se revise o cambie de horario un pedido.</div>');
    if (S.bandeja.avisosNuevos) { api('staff', 'avisosLeidos', {}).then(function () { S.bandeja.avisosNuevos = 0; S.ultimoConteo = pendientesDe(S.bandeja); var b = $('#clis-tabs [data-t=avisos] .n'); if (b) b.remove(); pintaFab(); }).catch(function () {}); }
  }

  /* ================= PRODUCTOS DISPONIBLES ================= */
  // El master (gerencia) deja fuera de venta un producto o lo reactiva. El cliente ya no lo puede pedir;
  // el resto del personal solo consulta.
  function vProductos(c) {
    c.innerHTML = '<div class="clis-mut">Cargando productos…</div>';
    api('staff', 'catalogo', {}).then(function (r) {
      var L = r.productos || [], ed = r.puedeEditar, off = L.filter(function (x) { return !x.activo; }).length;
      var h = '<div class="clis-barra"><h3>Productos disponibles para venta</h3><span class="clis-mini">' + (L.length - off) + ' disponibles · ' + off + ' fuera de venta</span></div>' +
        '<div class="clis-aviso i">' + (ed ? 'Apaga un producto cuando no haya existencia o no se deba vender: desaparece de inmediato del prepedido de los clientes (lo ven como «No disponible»). Enciéndelo para reactivarlo.' : 'Solo el master enciende o apaga productos. Aquí ves cuáles pueden pedir hoy los clientes.') + '</div>';
      h += '<div class="clis-card" style="padding:4px 14px">' + L.map(function (x) {
        return '<div class="clis-entre" style="padding:11px 0;border-top:1px solid var(--l2)"><div><b' + (x.activo ? '' : ' style="color:var(--t3);text-decoration:line-through"') + '>' + esc(x.nombre) + '</b>' + (x.premium ? ' <span class="clis-badge" style="background:var(--rs);color:var(--r)">Premium</span>' : '') +
          '<div class="clis-mini">' + esc(x.code) + ' · ' + x.kg + ' kg' + (x.activo ? '' : ' · fuera de venta' + (x.por ? ' por ' + esc(x.por) : '') + (x.ts ? ' · ' + fh(x.ts) : '') + (x.nota ? ' · ' + esc(x.nota) : '')) + '</div></div>' +
          '<label class="clis-sw"><input type="checkbox" data-prod="' + esc(x.code) + '" data-nom="' + esc(x.nombre) + '"' + (x.activo ? ' checked' : '') + (ed ? '' : ' disabled') + ' aria-label="' + esc(x.nombre) + ' disponible"> <span style="min-width:86px">' + (x.activo ? 'Disponible' : 'Fuera') + '</span></label></div>';
      }).join('') + '</div>';
      c.innerHTML = h;
      $$('[data-prod]', c).forEach(function (i) {
        i.onchange = function () {
          var act = i.checked, nota = '';
          if (!act) { nota = prompt('Motivo (opcional, solo lo ve el personal):', 'Sin existencia') ; if (nota === null) { i.checked = true; return; } }
          i.disabled = true;
          api('staff', 'disponible', { code: i.dataset.prod, activo: act, nota: nota, nombre: i.dataset.nom }).then(function () { toast(act ? 'Producto reactivado para venta' : 'Producto fuera de venta'); vProductos(c); })
            .catch(function (e) { i.checked = !act; i.disabled = false; toast(e.error || 'No se pudo', true); });
        };
      });
    }).catch(function (e) { c.innerHTML = '<div class="clis-aviso r">' + esc(e.error || 'No se pudo cargar') + '</div>'; });
  }

  /* ================= REGISTROS ================= */
  function vRegistros(c) {
    var rol = S.bandeja.yo.rol, puede = rol === 'gerencia';
    c.innerHTML = '<div class="clis-entre"><div class="clis-chips"><button data-r="0" aria-pressed="' + !S.regTodos + '">Por validar</button><button data-r="1" aria-pressed="' + !!S.regTodos + '">Todos los clientes con app</button></div></div><div id="clis-regs" class="clis-mut">Cargando…</div>';
    $$('[data-r]', c).forEach(function (b) { b.onclick = function () { S.regTodos = b.dataset.r === '1'; vRegistros(c); }; });
    api('staff', 'registros', { todos: !!S.regTodos }).then(function (r) {
      var l = r.registros || []; var box = $('#clis-regs', c); box.className = ''; box.style.display = 'grid'; box.style.gap = '12px';
      if (!l.length) { box.innerHTML = '<div class="clis-card clis-mut" style="text-align:center">' + (S.regTodos ? 'Aún no hay clientes con la app.' : 'No hay registros por validar.') + '</div>'; return; }
      box.innerHTML = l.map(function (u) {
        var ng = u.negocio || {};
        var h = '<article class="clis-card" data-uid="' + esc(u.uid) + '"><div class="clis-entre"><div><h4>' + esc(u.razonSocial) + '</h4><div class="clis-mini">' + esc(u.nombre) + ' · ' + esc(u.tel) + (u.telContacto ? ' / ' + esc(u.telContacto) : '') + (u.numCliente ? ' · No. cliente ' + esc(u.numCliente) : '') + '</div></div><span class="clis-badge clis-b-' + (u.estado === 'rechazado' ? 'rechazadoU' : u.estado) + '">' + esc(u.estado) + '</span></div>';
        h += '<div class="clis-mini">' + esc(ng.nombre || '') + (ng.dir ? ' · ' + esc(ng.dir) : '') + (ng.lat ? ' · <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + ng.lat + ',' + ng.lng + '">ubicación (' + esc(ng.modo) + (ng.precision ? ' ±' + ng.precision + ' m' : '') + ')</a>' : '') + '</div>';
        if (u.estado === 'activo') h += '<div class="clis-fila clis-mini"><b style="color:var(--t)">' + esc(u.skanName) + '</b> · ' + esc(u.vendedorNombre || '') + ' · App ' + (u.ultimaConexion && Date.now() - u.ultimaConexion < 30 * 864e5 ? '<b style="color:var(--ok)">activa</b>' : '<b style="color:var(--w)">sin uso reciente</b>') + ' (' + hace(u.ultimaConexion) + ', ' + esc(u.plataforma || '') + ')' + (u.pushActivo ? ' · avisos ✓' : '') + ' · validó ' + esc(u.validadoPor || '') + '</div>';
        if (u.estado === 'pendiente') {
          h += (u.sugerencias && u.sugerencias.length ? '<div class="clis-aviso i"><b>Posibles coincidencias en el catálogo:</b><br>' + u.sugerencias.map(function (s) { return esc(s.n) + ' <span class="clis-mini">(' + esc(s.por) + (s.v ? ', ' + esc(s.v) : '') + ')</span>'; }).join('<br>') + '</div>' : '<div class="clis-mini">Sin coincidencias automáticas: búscalo por nombre.</div>');
          if (puede) h += '<div class="clis-fila"><input data-bus placeholder="Escribe para filtrar tu lista de clientes…" value="' + esc((u.sugerencias && u.sugerencias[0] && u.sugerencias[0].n) || u.razonSocial) + '" style="flex:1;min-width:200px"><button class="clis-btn ghost" data-a="rechazar">Rechazar</button></div><div data-res></div>';
          else h += '<div class="clis-mini">Administración o gerencia lo vincula con su cliente.</div>';
        } else if (puede) {
          h += '<div class="clis-fila">' + (u.estado === 'activo' ? '<button class="clis-btn ghost" data-a="suspender">Suspender acceso</button>' : '<button class="clis-btn ghost" data-a="reactivar">Reactivar</button>') + '</div>';
        }
        return h + '</article>';
      }).join('');
      $$('[data-a]', box).forEach(function (b) {
        b.onclick = function () {
          var card = b.closest('[data-uid]'), uid = card.dataset.uid, a = b.dataset.a;
          if (a === 'buscar-viejo') {
            var q = $('[data-bus]', card).value; var res = $('[data-res]', card); res.innerHTML = '<span class="clis-mini">Buscando…</span>';
            api('staff', 'buscarClientes', { q: q }).then(function (r) {
              if (!r.skan.length) { res.innerHTML = '<div class="clis-mini">No aparece en las carteras publicadas. Prueba con otra parte del nombre.</div>'; return; }
              res.innerHTML = '<div style="display:grid;gap:6px">' + r.skan.map(function (s) {
                var cat = r.catalogo.filter(function (x) { return keyp(x.n) === keyp(s.n); })[0];
                return '<div class="clis-entre" style="border:1px solid var(--l);border-radius:10px;padding:8px"><div><b>' + esc(s.n) + '</b><div class="clis-mini">' + esc(s.v) + ' · ' + fmt(s.avg) + ' sacos/mes' + (cat ? ' · listas ' + esc(cat.l.join(', ')) : '') + '</div></div><button class="clis-btn ok" data-vin="' + esc(s.n) + '" data-vk="' + esc(s.vk) + '" data-cat="' + esc(cat ? cat.catKey : '') + '">Vincular y activar</button></div>';
              }).join('') + '</div>';
              $$('[data-vin]', res).forEach(function (x) {
                x.onclick = function () { x.disabled = true; api('staff', 'vincular', { uid: uid, skanName: x.dataset.vin, vk: x.dataset.vk, catKey: x.dataset.cat }).then(function () { toast('Cuenta activada; el cliente recibió el aviso'); refrescarBandeja(true); vRegistros(c); }).catch(function (e) { x.disabled = false; toast(e.error, true); }); };
              });
            }).catch(function (e) { res.innerHTML = '<span class="clis-mini">' + esc(e.error) + '</span>'; });
          } else {
            var est = a === 'rechazar' ? 'rechazado' : a === 'suspender' ? 'suspendido' : 'activo';
            var mo = est === 'activo' ? '' : prompt(est === 'rechazado' ? 'Motivo (lo verá la persona):' : 'Motivo de la suspensión:'); if (est !== 'activo' && !mo) return;
            api('staff', 'estadoUsuario', { uid: uid, estado: est, motivo: mo }).then(function () { toast('Listo'); refrescarBandeja(true); vRegistros(c); }).catch(function (e) { toast(e.error, true); });
          }
        };
      });
      if (puede) $$('[data-bus]', box).forEach(function (inp) {
        var card = inp.closest('[data-uid]'); var res = $('[data-res]', card); var uid = card.dataset.uid;
        var pinta = function () { listaClientes().then(function (L) { pintaLista(L, inp.value, res, uid, c); }).catch(function (e) { res.innerHTML = '<span class="clis-mini">' + esc(e.error) + '</span>'; }); };
        inp.oninput = function () { clearTimeout(inp._t); inp._t = setTimeout(pinta, 180); };
        pinta();
      });
    }).catch(function (e) { $('#clis-regs', c).textContent = e.error; });
  }
  // Lista completa de clientes (cartera publicada + catálogo de Odoo), se baja una vez por sesión del panel.
  function listaClientes() { if (!S.lista) S.lista = api('staff', 'listaClientes', {}).catch(function (e) { S.lista = null; throw e; }); return S.lista; }
  function pintaLista(L, q, res, uid, c) {
    var master = S.ses.yo.rol === 'gerencia' || (S.yo && S.yo.rol === 'gerencia');
    var k = keyp(q), tok = String(q || '').toUpperCase().split(/\s+/).filter(Boolean).map(keyp);
    var ok = function (n) { var kn = keyp(n); return !k || kn.indexOf(k) >= 0 || tok.every(function (t) { return kn.indexOf(t) >= 0; }); };
    var cart = L.cartera.filter(function (x) { return ok(x.n); }).slice(0, 12);
    var cat = master ? L.catalogo.filter(function (x) { return ok(x.n); }).slice(0, 12) : [];
    var optV = '<option value="">Sin vendedor por ahora</option>' + L.vendedores.map(function (v) { return '<option value="' + esc(v.vk) + '">' + esc(v.v) + '</option>'; }).join('');
    var h = '<div style="display:grid;gap:10px;margin-top:6px">';
    h += '<div class="clis-mini"><b style="color:var(--t)">En carteras de ventas</b> (' + L.cartera.length + ' clientes · con avance y descuentos)</div>';
    h += cart.length ? cart.map(function (s) { return '<div class="clis-entre" style="border:1px solid var(--l);border-radius:10px;padding:8px"><div><b>' + esc(s.n) + '</b><div class="clis-mini">' + esc(s.v) + ' · ' + fmt(s.avg) + ' sacos/mes</div></div><button class="clis-btn ok" data-vc="' + esc(s.n) + '" data-vk="' + esc(s.vk) + '">Vincular y activar</button></div>'; }).join('') : '<div class="clis-mini">Ningún cliente de cartera coincide' + (q ? ' con «' + esc(q) + '»' : '') + '.</div>';
    if (master) {
      h += '<div class="clis-mini" style="margin-top:4px"><b style="color:var(--t)">Catálogo de Odoo, sin cartera publicada</b> (' + L.catalogo.length + ' · solo master; su avance aparece cuando ventas publique su primera compra)</div>';
      h += cat.map(function (s) { return '<div class="clis-entre" style="border:1px dashed var(--l);border-radius:10px;padding:8px"><div><b>' + esc(s.n) + '</b><div class="clis-mini">' + esc(s.v || 'sin vendedor en Odoo') + '</div></div><div class="clis-fila"><select data-vv>' + optV + '</select><button class="clis-btn" data-vcat="' + esc(s.catKey) + '">Activar</button></div></div>'; }).join('') || '<div class="clis-mini">Nadie del catálogo coincide.</div>';
      h += '<div class="clis-entre" style="border:1px dashed var(--l);border-radius:10px;padding:8px"><div><b>Cliente nuevo</b><div class="clis-mini">No está en Odoo todavía: se activa con la razón social que registró.</div></div><div class="clis-fila"><select data-vv>' + optV + '</select><button class="clis-btn sec" data-vnuevo>Activar como nuevo</button></div></div>';
    } else h += '<div class="clis-mini">Si el cliente no está en ninguna cartera, el master puede activarlo.</div>';
    res.innerHTML = h + '</div>';
    var fin = function (bt) { return function () { toast('Cuenta activada; el cliente recibió el aviso'); refrescarBandeja(true); vRegistros(c); }; };
    var mal = function (bt) { return function (e) { bt.disabled = false; toast(e.error, true); }; };
    $$('[data-vc]', res).forEach(function (bt) { bt.onclick = function () { bt.disabled = true; var cat = L.catalogo.length ? null : null; api('staff', 'vincular', { uid: uid, skanName: bt.dataset.vc, vk: bt.dataset.vk }).then(fin(bt)).catch(mal(bt)); }; });
    $$('[data-vcat]', res).forEach(function (bt) { bt.onclick = function () { bt.disabled = true; var vk = $('[data-vv]', bt.parentNode).value; api('staff', 'vincular', { uid: uid, modo: 'catalogo', catKey: bt.dataset.vcat, vk: vk }).then(fin(bt)).catch(mal(bt)); }; });
    $$('[data-vnuevo]', res).forEach(function (bt) { bt.onclick = function () { bt.disabled = true; var vk = $('[data-vv]', bt.parentNode).value; api('staff', 'vincular', { uid: uid, modo: 'nuevo', vk: vk }).then(fin(bt)).catch(mal(bt)); }; });
  }

  /* ================= MENSAJES (gerencia) ================= */
  function vMensajes(c) {
    c.innerHTML = '<div class="clis-mut">Cargando…</div>';
    api('staff', 'mensajes', {}).then(function (r) {
      var l = r.mensajes || [];
      c.innerHTML = '<h3>Mensajes para atención gerencial</h3>' + (l.length ? '' : '<div class="clis-card clis-mut">Sin mensajes.</div>') + l.map(function (m) {
        return '<article class="clis-card" data-mid="' + esc(m.id) + '"><div class="clis-entre"><div><h4>' + esc(m.cliente) + '</h4><div class="clis-mini">' + esc(m.contacto) + ' · ' + esc(m.tel) + ' · ' + fh(m.ts) + (m.tema ? ' · ' + esc(m.tema) : '') + '</div></div>' + (m.leido ? '' : '<span class="clis-badge clis-b-enviado">Nuevo</span>') + '</div><div>' + esc(m.texto) + '</div>' +
          (m.respuesta ? '<div class="clis-aviso i"><b>Respondiste:</b> ' + esc(m.respuesta) + ' <span class="clis-mini">(' + esc(m.respPor || '') + ', ' + fh(m.respTs) + ')</span></div>' : '<textarea data-resp placeholder="Respuesta (le llega al cliente en su app)"></textarea><div class="clis-fila"><button class="clis-btn" data-r="1">Responder</button><button class="clis-btn sec" data-r="0">Marcar leído sin responder</button><a class="clis-btn wa" target="_blank" rel="noopener" href="' + wa(m.tel, 'Hola ' + (m.contacto || '').split(' ')[0] + ', te escribo de la gerencia comercial de Los 19 Hermanos por tu mensaje.') + '">WhatsApp</a></div>') + '</article>';
      }).join('');
      $$('[data-r]', c).forEach(function (b) { b.onclick = function () { var card = b.closest('[data-mid]'); var t = b.dataset.r === '1' ? ($('[data-resp]', card).value || '').trim() : ''; if (b.dataset.r === '1' && !t) { toast('Escribe la respuesta', true); return; } api('staff', 'responder', { id: card.dataset.mid, texto: t }).then(function () { toast('Listo'); refrescarBandeja(true); vMensajes(c); }).catch(function (e) { toast(e.error, true); }); }; });
    }).catch(function (e) { c.textContent = e.error; });
  }

  /* ================= FLETES Y PRECIOS ================= */
  function vFletes(c) {
    c.innerHTML = '<div class="clis-mut">Cargando fletes…</div>';
    var rol = S.ses.yo.rol; var editar = rol === 'progmaster' || rol === 'gerencia';
    S.nivelFl = editar ? 'total' : (rol === 'programacion' ? 'su' : 'lectura');
    api('staff', 'fletes', {}).then(function (r) { S.fletes = r; pintaFletes(c, editar); }).catch(function (e) { c.textContent = e.error; });
  }
  function calc(ruta) { return W.CliCore ? W.CliCore.calcFlete(ruta, S.fletes.fletes) : null; }
  function pintaFletes(c, editar) {
    var F = S.fletes, fl = F.fletes = F.fletes || {}; fl.params = fl.params || {}; fl.vehiculos = fl.vehiculos || {}; fl.rutas = fl.rutas || {};
    var cfg = F.config || {}; var vb = F.vehiculosBase, pb = F.paramsBase;
    var su = S.nivelFl === 'su', dT = editar ? '' : ' disabled', dS = (editar || su) ? '' : ' disabled';
    var h = '';
    if (su) h += '<div class="clis-aviso i"><b>Superusuario:</b> puedes editar <b>km, casetas, diésel y salario del ayudante</b>, y <b>agregar clientes nuevos</b> (rutas). Los costos de las unidades, los márgenes, las listas de precios y lo que ve cada cliente los edita el master.</div>';
    else if (S.nivelFl === 'lectura') h += '<div class="clis-aviso i">Vista de consulta. Los fletes los edita Programación; precios y márgenes, el master.</div>';
    // 1 · interruptor
    h += '<section class="clis-card"><div class="clis-entre"><div><h3>Precios en la app del cliente</h3><div class="clis-mini">Si lo apagas, el cliente solo arma su pedido en productos y sacos. Puedes cambiarlo por cliente abajo.</div></div>' +
      '<label class="clis-sw"><input type="checkbox" id="clis-mp"' + (cfg.mostrarPrecios ? ' checked' : '') + (editar ? '' : ' disabled') + '> <span>' + (cfg.mostrarPrecios ? 'Mostrar precios con IVA y flete' : 'Solo productos y sacos') + '</span></label></div>' +
      '<div class="clis-grid2"><label class="c">IVA Pet Food (%)<input id="clis-ivp" type="number" step="0.01" value="' + (cfg.ivaPet != null ? cfg.ivaPet : 16) + '"' + (editar ? '' : ' disabled') + '></label><label class="c">IVA pecuario (%)<input id="clis-ivq" type="number" step="0.01" value="' + (cfg.ivaPec != null ? cfg.ivaPec : 0) + '"' + (editar ? '' : ' disabled') + '></label>' +
      '<label class="c">WhatsApp de Administración<input id="clis-wa" inputmode="tel" value="' + esc(cfg.waAdmin || '') + '"' + (editar ? '' : ' disabled') + ' placeholder="10 dígitos"></label><label class="c">Aviso para todos los clientes<input id="clis-av" value="' + esc(cfg.avisoGeneral || '') + '"' + (editar ? '' : ' disabled') + ' placeholder="Ej. 2 nov sin entregas"></label></div>' +
      (editar ? '<div><button class="clis-btn" id="clis-gcfg">Guardar ajustes</button></div>' : '') + '</section>';
    // 2 · parámetros y vehículos
    h += '<section class="clis-card"><div class="clis-entre"><h3>Costos por tipo de unidad</h3><div class="clis-fila"><label class="c" style="grid-auto-flow:column;align-items:center">Diésel $/lt <input id="clis-die" type="number" step="0.01" style="width:90px" value="' + (fl.params.diesel != null ? fl.params.diesel : pb.diesel) + '"' + dS + '></label><label class="c" style="grid-auto-flow:column;align-items:center">Km/año <input id="clis-kma" type="number" style="width:100px" value="' + (fl.params.kmAnual != null ? fl.params.kmAnual : pb.kmAnual) + '"' + dT + '></label><label class="c" style="grid-auto-flow:column;align-items:center">Años <input id="clis-ani" type="number" style="width:70px" value="' + (fl.params.anios != null ? fl.params.anios : pb.anios) + '"' + dT + '></label></div></div>' +
      '<div class="clis-scroll" style="max-height:none"><table class="clis-tabla"><thead><tr><th>Unidad</th><th>Toneladas</th><th>Km/lt</th><th>Mant. cada km</th><th>Mant. $</th><th>Valor unidad</th><th>Seguro/viaje</th><th>Ayudante</th><th>Margen %</th></tr></thead><tbody>' +
      VEH.map(function (k) { var v = Object.assign({}, vb[k], fl.vehiculos[k] || {}); return '<tr data-veh="' + k + '"><td><b>' + esc(vb[k].nombre) + '</b></td>' + ['ton', 'rend', 'mantKm', 'mantCosto', 'valor', 'seguro', 'ayudante'].map(function (x) { return '<td><input type="number" step="any" data-k="' + x + '" value="' + v[x] + '"' + dT + '></td>'; }).join('') + '<td><input type="number" step="any" data-k="margen" value="' + (Math.round(v.margen * 100000) / 1000) + '"' + dT + '></td></tr>'; }).join('') +
      '</tbody></table></div><div class="clis-mini">Igual que tu Excel: combustible = km ÷ rendimiento × diésel; mantenimiento = km ÷ cada km × costo; depreciación = valor ÷ (km/año × años) × km; margen sobre el costo de transporte. Por saco: tonelada ÷ 40 (25 kg), ÷ 50 (20 kg), ÷ 67 (15 kg).</div></section>';
    // 3 · rutas
    var ids = Object.keys(fl.rutas).sort(function (a, b) { return String(fl.rutas[a].destino).localeCompare(String(fl.rutas[b].destino)) || String(fl.rutas[a].vehiculo).localeCompare(String(fl.rutas[b].vehiculo)); });
    h += '<section class="clis-card"><div class="clis-entre"><div><h3>Rutas y fletes</h3><div class="clis-mini">' + ids.length + ' rutas. Los campos en blanco toman el valor de su tipo de unidad.</div></div><div class="clis-fila">' +
      (editar ? '<button class="clis-btn sec" id="clis-xls">Importar del Excel</button><input type="file" id="clis-xlsf" accept=".xlsx,.xls" hidden>' : '') +
      ((editar || su) ? '<button class="clis-btn sec" id="clis-add">+ Cliente / ruta</button><button class="clis-btn" id="clis-gfl">Guardar fletes</button>' : '') + '</div></div>' +
      '<input id="clis-fbus" placeholder="Filtrar rutas…" style="width:100%">' +
      '<div class="clis-scroll"><table class="clis-tabla" id="clis-trutas"><thead><tr><th>Cliente / destino</th><th>Unidad</th><th>Km</th><th>Casetas</th><th>Ayudante</th><th>Seguro</th><th>Diésel</th><th>Costo viaje</th><th>$/ton</th><th>$/saco 25</th><th>$/saco 20</th><th>$/saco 15</th><th>Cobrado hoy</th><th>Dif.</th><th></th></tr></thead><tbody>' +
      ids.map(function (id) { return filaRuta(id, fl.rutas[id], editar); }).join('') + '</tbody></table></div></section>';
    // 4 · listas de precios
    var pr = F.precios || {}; var nl = Object.keys(pr.lists || {}).length;
    h += '<section class="clis-card"><div class="clis-entre"><div><h3>Listas de precios</h3><div class="clis-mini">' + (nl ? nl + ' listas · ' + Object.keys(pr.prod || {}).length + ' productos · ' + (pr.nCatalogo || 0) + ' clientes en catálogo · cargadas ' + fh(pr.actualizado) : 'Aún no se cargan las listas.') + '</div></div>' +
      (editar ? '<div class="clis-fila"><button class="clis-btn sec" id="clis-lp">Cargar archivo de listas</button><input type="file" id="clis-lpf" accept=".html,.htm,.json" hidden></div>' : '') + '</div>' +
      '<div class="clis-mini">Acepta el archivo «Clientes y listas de precios 19H» (.html) o un .json con la misma estructura. Los datos se guardan en el servidor, no en GitHub.</div></section>';
    // 5 · clientes
    h += '<section class="clis-card"><h3>Precio y flete por cliente</h3><div class="clis-mini">Qué lista usa para «recoge en planta», si tiene una lista con flete incluido, qué rutas puede elegir para entrega y si ve precios.</div>' +
      '<div class="clis-fila"><input id="clis-cbus" placeholder="Buscar cliente de ventas…" style="flex:1;min-width:200px"><button class="clis-btn sec" id="clis-cbtn">Buscar</button></div><div id="clis-cres"></div><div id="clis-clis" style="display:grid;gap:10px"></div></section>';
    c.innerHTML = h;

    // eventos
    var mp = $('#clis-mp', c); if (mp) mp.onchange = function () { mp.nextElementSibling.textContent = mp.checked ? 'Mostrar precios con IVA y flete' : 'Solo productos y sacos'; };
    var gcfg = $('#clis-gcfg', c); if (gcfg) gcfg.onclick = function () {
      api('staff', 'guardarConfig', { config: { mostrarPrecios: mp.checked, ivaPet: $('#clis-ivp', c).value, ivaPec: $('#clis-ivq', c).value, waAdmin: $('#clis-wa', c).value, avisoGeneral: $('#clis-av', c).value } })
        .then(function () { F.config.mostrarPrecios = mp.checked; toast('Ajustes guardados'); }).catch(function (e) { toast(e.error, true); });
    };
    var recalc = function () { leerTabla(c); $$('#clis-trutas tbody tr', c).forEach(function (tr) { var r = fl.rutas[tr.dataset.id]; if (r) actualizaFila(tr, r); }); };
    $$('[data-veh] input, #clis-die, #clis-kma, #clis-ani', c).forEach(function (i) { i.oninput = recalc; });
    $$('#clis-trutas input, #clis-trutas select', c).forEach(function (i) { i.oninput = function () { var tr = i.closest('tr'); leerFila(tr); actualizaFila(tr, fl.rutas[tr.dataset.id]); }; });
    $$('[data-del]', c).forEach(function (b) { b.onclick = function () { var tr = b.closest('tr'); if (!confirm('¿Quitar esta ruta?')) return; delete fl.rutas[tr.dataset.id]; tr.remove(); }; });
    $('#clis-fbus', c).oninput = function () { var q = keyp(this.value); $$('#clis-trutas tbody tr', c).forEach(function (tr) { tr.style.display = !q || keyp(tr.dataset.n).indexOf(q) >= 0 ? '' : 'none'; }); };
    var add = $('#clis-add', c); if (add) add.onclick = function () { leerTabla(c); var id = 'R' + Date.now().toString(36).toUpperCase(); fl.rutas[id] = { destino: '', vehiculo: 'TORTON', km: '', casetas: '', _nuevo: true }; pintaFletes(c, editar); var f0 = $('#clis-trutas tr[data-id="' + id + '"] input[data-k=destino]', c); if (f0) { f0.scrollIntoView({ block: 'center' }); f0.focus(); } };
    var gfl = $('#clis-gfl', c); if (gfl) gfl.onclick = function () { leerTabla(c); gfl.disabled = true; var vac = Object.keys(fl.rutas).filter(function (k) { return fl.rutas[k]._nuevo && !String(fl.rutas[k].destino || '').trim(); }); if (vac.length) { gfl.disabled = false; toast('Escribe el nombre del cliente o destino de la ruta nueva', true); return; }
      api('staff', 'guardarFletes', { fletes: fl }).then(function (r) { gfl.disabled = false; toast(r && r.nuevas != null ? 'Guardado: ' + r.cambios + ' rutas actualizadas, ' + r.nuevas + ' nuevas' : 'Fletes guardados'); return api('staff', 'fletes', {}).then(function (r) { S.fletes = r; pintaFletes(c, editar); }); }).catch(function (e) { gfl.disabled = false; toast(e.error, true); }); };
    var xb = $('#clis-xls', c), xf = $('#clis-xlsf', c); if (xb) { xb.onclick = function () { xf.click(); }; xf.onchange = function () { if (xf.files[0]) importarExcel(xf.files[0], c, editar); }; }
    var lb = $('#clis-lp', c), lf = $('#clis-lpf', c); if (lb) { lb.onclick = function () { lf.click(); }; lf.onchange = function () { if (lf.files[0]) importarListas(lf.files[0], c, editar); }; }
    $('#clis-cbtn', c).onclick = function () {
      var q = $('#clis-cbus', c).value; var res = $('#clis-cres', c); res.innerHTML = '<span class="clis-mini">Buscando…</span>';
      api('staff', 'buscarClientes', { q: q }).then(function (r) { res.innerHTML = r.skan.map(function (s) { return '<button class="clis-btn sec" style="margin:4px 4px 0 0" data-ck="' + esc(keyp(s.n)) + '" data-n="' + esc(s.n) + '">' + esc(s.n) + '</button>'; }).join('') || '<span class="clis-mini">Sin resultados.</span>'; $$('[data-ck]', res).forEach(function (b) { b.onclick = function () { if (!F.clientes[b.dataset.ck]) F.clientes[b.dataset.ck] = { skanName: b.dataset.n }; pintaClientes(c, editar, b.dataset.ck); res.innerHTML = ''; }; }); });
    };
    pintaClientes(c, editar);
    if (W.CliCore) recalc(); else cargar(BASE + 'cli-core.js').then(function () { recalc(); pintaClientes(c, editar); });
  }
  // Qué campo puede tocar cada nivel: master todo; superusuario km, casetas, diésel y ayudante
  // (y nombre/unidad solo en rutas que él mismo está agregando).
  function filaRuta(id, r, editar) {
    var su = S.nivelFl === 'su';
    var puede = function (k) { if (editar) return true; if (!su) return false; if (['km', 'casetas', 'diesel', 'ayudante'].indexOf(k) >= 0) return true; return !!r._nuevo && (k === 'destino' || k === 'vehiculo'); };
    var dis = function (k) { return puede(k) ? '' : ' disabled'; };
    var inp = function (k, w) { return '<input type="number" step="any" data-k="' + k + '" value="' + (r[k] != null && r[k] !== '' ? r[k] : '') + '"' + dis(k) + (w ? ' style="width:' + w + 'px"' : '') + '>'; };
    return '<tr data-id="' + esc(id) + '" data-n="' + esc(r.destino + ' ' + r.vehiculo) + '"><td class="d"><input data-k="destino" placeholder="Cliente o destino" value="' + esc(r.destino || '') + '"' + dis('destino') + '></td><td><select data-k="vehiculo"' + dis('vehiculo') + '>' + VEH.map(function (v) { return '<option' + (v === r.vehiculo ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></td>' +
      '<td>' + inp('km', 70) + '</td><td>' + inp('casetas', 80) + '</td><td>' + inp('ayudante', 76) + '</td><td>' + inp('seguro', 70) + '</td><td>' + inp('diesel', 64) + '</td>' +
      '<td data-o="total"></td><td data-o="porTon"></td><td data-o="saco25"></td><td data-o="saco20"></td><td data-o="saco15"></td><td>' + inp('cobrado', 86) + '</td><td data-o="dif"></td><td>' + (editar ? '<button class="clis-btn ghost" data-del title="Quitar">×</button>' : '') + '</td></tr>';
  }
  function leerFila(tr) {
    var fl = S.fletes.fletes; var r = fl.rutas[tr.dataset.id] = fl.rutas[tr.dataset.id] || {};
    $$('[data-k]', tr).forEach(function (i) { var k = i.dataset.k; if (k === 'destino' || k === 'vehiculo') r[k] = i.value; else r[k] = i.value === '' ? '' : Number(i.value); });
    tr.dataset.n = (r.destino || '') + ' ' + (r.vehiculo || '');
  }
  function leerTabla(c) {
    var fl = S.fletes.fletes;
    fl.params = { diesel: Number($('#clis-die', c).value), kmAnual: Number($('#clis-kma', c).value), anios: Number($('#clis-ani', c).value) };
    $$('[data-veh]', c).forEach(function (tr) { var o = {}; $$('[data-k]', tr).forEach(function (i) { o[i.dataset.k] = i.dataset.k === 'margen' ? Number(i.value) / 100 : Number(i.value); }); fl.vehiculos[tr.dataset.veh] = o; });
    $$('#clis-trutas tbody tr', c).forEach(leerFila);
  }
  function actualizaFila(tr, r) {
    var f = calc(r); if (!f) return;
    var set = function (k, v) { var td = $('[data-o="' + k + '"]', tr); if (td) td.textContent = v; };
    set('total', money(f.total)); set('porTon', money(f.porTon)); set('saco25', money(f.saco25)); set('saco20', money(f.saco20)); set('saco15', money(f.saco15));
    set('dif', f.diferencia == null ? '' : (f.diferencia > 0 ? '−' : '+') + money(Math.abs(f.diferencia)));
    tr.classList.toggle('mal', f.diferencia != null && f.diferencia > 0);
    tr.title = f.diferencia != null && f.diferencia > 0 ? 'Lo cobrado hoy no cubre el costo calculado' : '';
  }
  function importarExcel(file, c, editar) {
    toast('Leyendo Excel…');
    cargar('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js').then(function () { return file.arrayBuffer(); }).then(function (buf) {
      var wb = W.XLSX.read(buf, { type: 'array', cellFormula: true }); var fl = S.fletes.fletes; var nuevas = 0, cobr = {};
      wb.SheetNames.forEach(function (sn) {
        var ws = wb.Sheets[sn]; var rg = W.XLSX.utils.decode_range(ws['!ref'] || 'A1:A1');
        var cel = function (r, col) { var x = ws[W.XLSX.utils.encode_cell({ r: r, c: col })]; return x || {}; };
        for (var r = rg.s.r; r <= rg.e.r; r++) {
          var dest = String(cel(r, 0).v || '').trim(), veh = keyp(cel(r, 1).v);
          if (veh === 'FLETEINTERNO' && dest) { cobr[keyp(dest)] = Number(cel(r, 2).v) || 0; continue; }
          if (VEH.indexOf(veh) < 0 || typeof cel(r, 9).v !== 'number') continue;
          var o = { destino: dest, vehiculo: veh, km: cel(r, 9).v, casetas: Number(cel(r, 8).v) || 0, rend: Number(cel(r, 2).v) || '', diesel: Number(cel(r, 3).v) || '', ton: Number(cel(r, 7).v) || '', seguro: Number(cel(r, 10).v) || '', ayudante: typeof cel(r, 11).v === 'number' ? cel(r, 11).v : '' };
          var fE = String(cel(r, 4).f || ''), fF = String(cel(r, 5).f || ''), fG = String(cel(r, 6).f || '');
          var mE = fE.match(/J\d+\s*\/\s*([\d.]+)\s*\*\s*([\d.]+)/); if (mE) { o.mantKm = Number(mE[1]); o.mantCosto = Number(mE[2]); }
          var mF = fF.match(/^\(?\s*([\d.]+)\s*\//); if (mF) o.valor = Number(mF[1]);
          var mG = fG.match(/N\d+\s*\*\s*([\d.]+)\s*\)?\s*(?:\/\s*([\d.]+))?/); if (mG) o.margen = Number(mG[1]) / (mG[2] ? Number(mG[2]) : 1);
          var base = Object.assign({}, S.fletes.vehiculosBase[veh], fl.vehiculos[veh] || {});
          ['rend', 'ton', 'seguro', 'ayudante', 'valor', 'mantKm', 'mantCosto', 'margen'].forEach(function (k) { if (o[k] !== '' && o[k] != null && Math.abs(Number(o[k]) - Number(base[k])) < 1e-9) delete o[k]; });
          if (o.diesel !== '' && Math.abs(o.diesel - (fl.params.diesel || 27)) < 1e-9) delete o.diesel;
          var id = (keyp(dest).slice(0, 30) || 'RUTA') + veh.slice(0, 2) + (r + 1);
          fl.rutas[id] = o; nuevas++;
        }
      });
      Object.keys(fl.rutas).forEach(function (id) { var r = fl.rutas[id]; var k = keyp(r.destino); if (cobr[k] && !r.cobrado) r.cobrado = cobr[k]; });
      toast(nuevas + ' rutas importadas. Revisa y da «Guardar fletes».');
      pintaFletes(c, editar);
    }).catch(function (e) { toast('No se pudo leer el Excel: ' + (e.message || e), true); });
  }
  function importarListas(file, c, editar) {
    file.text().then(function (t) {
      var data = null;
      if (/^\s*\{/.test(t)) data = JSON.parse(t);
      else { var m = t.match(/const\s+DATA\s*=\s*(\{[\s\S]*?\});\s*\n/); if (m) data = JSON.parse(m[1]); }
      if (!data || !data.lists) throw new Error('El archivo no trae listas de precios');
      if (!confirm('Se cargarán ' + data.lists.length + ' listas y ' + (data.clients || []).length + ' clientes del catálogo. Reemplaza la carga anterior. ¿Continuar?')) return;
      return api('staff', 'importarPrecios', { data: data }).then(function (r) { toast(r.listas + ' listas y ' + r.clientes + ' clientes cargados'); return api('staff', 'fletes', {}).then(function (x) { S.fletes = x; pintaFletes(c, editar); }); });
    }).catch(function (e) { toast(e.error || e.message || 'No se pudo cargar', true); });
  }
  function pintaClientes(c, editar, abrirCk) {
    var F = S.fletes, box = $('#clis-clis', c); if (!box) return;
    var lists = (F.precios && F.precios.lists) || {}, rutas = F.fletes.rutas || {};
    var cks = Object.keys(F.clientes || {}); (F.conApp || []).forEach(function (k) { if (cks.indexOf(k) < 0) cks.push(k); });
    if (!cks.length) { box.innerHTML = '<div class="clis-mini">Aún no hay clientes configurados. Al vincular a un cliente con la app aparecerá aquí; también puedes buscarlo arriba.</div>'; return; }
    var optL = function (sel) { return '<option value="">— ninguna —</option>' + Object.keys(lists).map(function (k) { return '<option value="' + esc(k) + '"' + (k === sel ? ' selected' : '') + '>' + esc(lists[k].name) + (lists[k].iva ? ' (+IVA)' : '') + '</option>'; }).join(''); };
    box.innerHTML = cks.map(function (ck) {
      var cc = F.clientes[ck] || {}; var app = (F.conApp || []).indexOf(ck) >= 0;
      return '<details class="clis-card" data-ck="' + esc(ck) + '"' + (ck === abrirCk ? ' open' : '') + '><summary style="cursor:pointer"><b>' + esc(cc.skanName || ck) + '</b> <span class="clis-mini">' + (app ? '· tiene la app' : '') + ' · precios: ' + ({ auto: 'según interruptor general', mostrar: 'siempre', ocultar: 'nunca' }[cc.precios || 'auto']) + ' · ' + ((cc.rutas || []).length) + ' rutas</span></summary>' +
        '<div class="clis-grid2" style="margin-top:8px"><label class="c">Lista «recoge en planta»<select data-c="listaRecoge"' + (editar ? '' : ' disabled') + '>' + optL(cc.listaRecoge) + '</select></label>' +
        '<label class="c">Lista con flete incluido (opcional)<select data-c="listaEntrega"' + (editar ? '' : ' disabled') + '>' + optL(cc.listaEntrega) + '</select></label>' +
        '<label class="c">¿Ve precios?<select data-c="precios"' + (editar ? '' : ' disabled') + '><option value="auto"' + (!cc.precios || cc.precios === 'auto' ? ' selected' : '') + '>Según interruptor general</option><option value="mostrar"' + (cc.precios === 'mostrar' ? ' selected' : '') + '>Sí, siempre</option><option value="ocultar"' + (cc.precios === 'ocultar' ? ' selected' : '') + '>No, solo productos y sacos</option></select></label></div>' +
        '<label class="c" style="margin-top:6px">Rutas de entrega que puede elegir (Ctrl/⌘ para varias)<select multiple size="6" data-c="rutas" style="width:100%"' + (editar ? '' : ' disabled') + '>' + Object.keys(rutas).sort(function (a, b) { return String(rutas[a].destino).localeCompare(String(rutas[b].destino)); }).map(function (id) { var f = calc(rutas[id]); return '<option value="' + esc(id) + '"' + ((cc.rutas || []).indexOf(id) >= 0 ? ' selected' : '') + '>' + esc(rutas[id].destino) + ' · ' + esc(rutas[id].vehiculo) + (f ? ' · ' + money(f.saco25) + '/saco 25' : '') + '</option>'; }).join('') + '</select></label>' +
        '<div class="clis-fila" style="margin-top:6px">' + (editar ? '<button class="clis-btn" data-g>Guardar</button>' : '') + '<button class="clis-btn sec" data-v>Ver como el cliente</button></div><div data-prev></div></details>';
    }).join('');
    $$('[data-g]', box).forEach(function (b) { b.onclick = function () {
      var d = b.closest('[data-ck]'); var cfg = { catKey: (F.clientes[d.dataset.ck] || {}).catKey || '' };
      $$('[data-c]', d).forEach(function (s) { cfg[s.dataset.c] = s.multiple ? $$('option', s).filter(function (o) { return o.selected; }).map(function (o) { return o.value; }) : s.value; });
      api('staff', 'guardarClienteCfg', { clienteKey: d.dataset.ck, cfg: cfg }).then(function () { F.clientes[d.dataset.ck] = Object.assign({}, F.clientes[d.dataset.ck] || {}, cfg); toast('Cliente guardado'); }).catch(function (e) { toast(e.error, true); });
    }; });
    $$('[data-v]', box).forEach(function (b) { b.onclick = function () {
      var d = b.closest('[data-ck]'); var pv = $('[data-prev]', d); pv.innerHTML = '<span class="clis-mini">Calculando…</span>';
      api('staff', 'vistaPrecios', { clienteKey: d.dataset.ck }).then(function (r) {
        if (!r.mostrar) { pv.innerHTML = '<div class="clis-aviso w">Este cliente ve solo productos y sacos (sin precios).</div><div class="clis-mini">' + r.productos.map(function (p) { return esc(p.nombre); }).join(' · ') + '</div>'; return; }
        var escs = []; r.productos.forEach(function (p) { (p.escenarios || []).forEach(function (e) { if (escs.indexOf(e.label) < 0) escs.push(e.label); }); });
        pv.innerHTML = '<div class="clis-scroll" style="margin-top:8px"><table class="clis-tabla"><thead><tr><th>Producto (lista ' + esc(r.lista) + ')</th>' + escs.map(function (e) { return '<th>' + esc(e) + '</th>'; }).join('') + '</tr></thead><tbody>' + r.productos.map(function (p) { return '<tr><td>' + esc(p.nombre) + '</td>' + escs.map(function (l) { var e = (p.escenarios || []).filter(function (x) { return x.label === l; })[0]; return '<td>' + (e ? money(e.conIva) + (p.desglosaIva ? '<div class="clis-mini">' + money(e.precio) + ' + IVA</div>' : '') : '—') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
      }).catch(function (e) { pv.textContent = e.error; });
    }; });
  }

  /* ================= ACCESOS (llave maestra) ================= */
  function vAccesos(c) {
    if (!S.maestra) {
      c.innerHTML = '<div class="clis-login"><h3>Accesos del personal</h3><p class="clis-mut" style="margin:0">Solo con la llave maestra (la frase que guardaste en Firebase como CLI_MAESTRO). No se guarda en este equipo.</p><input id="clis-mk" type="password" placeholder="Llave maestra" autocomplete="off"><button class="clis-btn" id="clis-mkb">Abrir</button>' + (DEMO ? '<div class="clis-aviso i">Demostración: escribe cualquier texto.</div>' : '') + '</div>';
      $('#clis-mkb', c).onclick = function () { S.maestra = $('#clis-mk', c).value; vAccesos(c); };
      return;
    }
    c.innerHTML = '<div class="clis-mut">Cargando…</div>';
    Promise.all([api('maestro', 'listarStaff', {}), api('maestro', 'vendedores', {}), api('maestro', 'estado', {})]).then(function (a) {
      var st = a[0].staff, roles = a[0].roles, vs = a[1].vendors || [], es = a[2];
      var h = '<section class="clis-card"><h3>Estado de seguridad</h3>' +
        '<div class="clis-aviso ' + (es.reglasCerradas === false ? 'r' : 'o') + '">' + (es.reglasCerradas === false ? '⚠️ El nodo /cli está ABIERTO al público. Publica las reglas de seguridad (ver LEEME).' : '✓ Los datos de clientes están cerrados al público: solo el servidor entra.') + '</div>' +
        '<div class="clis-mini">Licencia app clientes: ' + (es.licenciaClientes ? 'encendida' : 'APAGADA') + ' · módulo del personal: ' + (es.licenciaPersonal ? 'encendido' : 'APAGADO') + ' (se controlan desde tu Panel de Licencia: clientes y clientes_personal).</div></section>';
      h += '<section class="clis-card"><h3>Personal con acceso</h3><div class="clis-scroll" style="max-height:none"><table class="clis-tabla"><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Cartera</th><th>WhatsApp</th><th>Último acceso</th><th>Activo</th></tr></thead><tbody>' +
        st.map(function (u) { return '<tr><td><b>' + esc(u.u) + '</b></td><td style="text-align:left">' + esc(u.nombre) + '</td><td style="text-align:left">' + esc(roles[u.rol] || u.rol) + '</td><td style="text-align:left">' + esc(u.vk) + '</td><td>' + esc(u.tel) + '</td><td>' + hace(u.ultimoAcceso) + '</td><td>' + (u.activo ? '✓' : '—') + ' <button class="clis-btn ghost" data-ed="' + esc(u.u) + '">Editar</button></td></tr>'; }).join('') + '</tbody></table></div></section>';
      h += '<section class="clis-card" id="clis-fu"><h3>Alta o cambio</h3><div class="clis-grid2">' +
        '<label class="c">Usuario<input id="f-u" placeholder="Ej. ARMANDO o ADMINISTRACION"></label><label class="c">Nombre<input id="f-n"></label>' +
        '<label class="c">Rol<select id="f-r">' + Object.keys(roles).map(function (k) { return '<option value="' + k + '">' + esc(roles[k]) + '</option>'; }).join('') + '</select></label>' +
        '<label class="c">Cartera (solo vendedores)<select id="f-v"><option value="">—</option>' + vs.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join('') + '</select></label>' +
        '<label class="c">PIN nuevo (6–8 dígitos)<input id="f-p" inputmode="numeric" maxlength="8" placeholder="Vacío = no cambia"></label><label class="c">WhatsApp (10 dígitos)<input id="f-t" inputmode="tel"></label>' +
        '<label class="clis-sw"><input type="checkbox" id="f-a" checked> Activo</label></div><div class="clis-fila"><button class="clis-btn" id="f-g">Guardar</button><span class="clis-mini">Cambiar el PIN cierra las sesiones abiertas de esa persona.</span></div></section>';
      c.innerHTML = h;
      $$('[data-ed]', c).forEach(function (b) { b.onclick = function () { var u = st.filter(function (x) { return x.u === b.dataset.ed; })[0]; $('#f-u', c).value = u.u; $('#f-n', c).value = u.nombre; $('#f-r', c).value = u.rol; $('#f-v', c).value = u.vk; $('#f-t', c).value = u.tel; $('#f-a', c).checked = u.activo; $('#f-p', c).value = ''; $('#clis-fu', c).scrollIntoView({ behavior: 'smooth' }); }; });
      $('#f-g', c).onclick = function () {
        api('maestro', 'guardarStaff', { usuario: $('#f-u', c).value, nombre: $('#f-n', c).value, rol: $('#f-r', c).value, vk: $('#f-v', c).value, pin: $('#f-p', c).value, tel: $('#f-t', c).value, activo: $('#f-a', c).checked })
          .then(function () { toast('Guardado'); vAccesos(c); }).catch(function (e) { toast(e.error, true); });
      };
    }).catch(function (e) { if (e.status === 401) S.maestra = ''; c.innerHTML = '<div class="clis-aviso r">' + esc(e.error) + '</div>'; setTimeout(function () { vAccesos(c); }, 1500); });
  }

  /* ---------- montaje en línea (pestaña de programador) ---------- */
  function montarFletes(elId) {
    var host = typeof elId === 'string' ? D.getElementById(elId) : elId; if (!host) return;
    if (S.montajes.indexOf(host) < 0) S.montajes.push(host);
    estilos();
    host.innerHTML = '<div class="clis clis-inline' + (oscuroHost() ? ' oscuro' : '') + '"><div class="clis-cuerpo" id="clis-inl" style="background:var(--p)"></div></div>';
    var c = $('#clis-inl', host);
    listo().then(function () {
      cargarSesion();
      var go = function () { var rol = S.ses && S.ses.yo && S.ses.yo.rol; if (['programacion', 'progmaster', 'gerencia', 'admin'].indexOf(rol) < 0) { c.innerHTML = '<div class="clis-aviso w">Tu usuario no tiene acceso a Fletes y precios. Entra con el usuario de Programación.</div><button class="clis-btn sec" id="clis-otro">Usar otro usuario</button>'; $('#clis-otro', c).onclick = function () { S.ses = null; lss(LS_SES, null); formLogin(c, go); }; return; } vFletes(c); };
      if (!S.ses) formLogin(c, function () { refrescarBandeja(true); go(); }); else go();
    });
  }

  /* ---------- arranque ---------- */
  function iniciar() {
    estilos(); cargarSesion();
    listo().then(function () {
      if (!(SCRIPT && SCRIPT.dataset.sinBoton === '1')) fab();
      refrescarBandeja(true);
      var vuelta = 0; setInterval(function () { vuelta++; if (!D.hidden ? (S.abierto || vuelta % 2 === 0) : vuelta % 4 === 0) refrescarBandeja(true); }, 20000);   // 20 s con el panel abierto, 40 s cerrado, 80 s en segundo plano (para que sí lleguen los avisos)
      D.addEventListener('visibilitychange', function () { if (!D.hidden) refrescarBandeja(true); });
    }).catch(function (e) { console.warn('Clientes:', e); });
  }
  // Lo llama programador.html al entrar con su contraseña: abre la sesión del módulo sin pedirla otra vez.
  // Acceso 19H: recibe {idToken} de la sesión del programador (ya no la contraseña)
  function loginProgramador(cred) {
    if (!MODO_PROG || !cred) return Promise.resolve();
    var datos = (typeof cred === 'object') ? { idToken: cred.idToken, modo: 'prog' } : { pwd: cred };
    if (!datos.idToken && !datos.pwd) return Promise.resolve();
    return listo().then(function () { return api('loginProg', '', datos); }).then(function (r) {
      guardaSesion(r); refrescarBandeja(true);
      S.montajes.forEach(function (m) { if (D.body.contains(m)) montarFletes(m); });
    }).catch(function () {});
  }
  function salir() { S.ses = null; S.bandeja = null; S.nv = null; S.nvD = null; S.yo = null; S.ultAviso = null; S.filtro = null; S.fletes = null; lss(LS_SES, null); cerrar(); var n = $('.clis-fab .clis-n'); if (n) n.hidden = true; S.montajes.forEach(function (m) { if (D.body.contains(m)) montarFletes(m); }); }
  W.CliStaff = { abrir: function (tab) { if (typeof tab === 'string') S.tab = tab; listo().then(function () { if (S.abierto) pintar(); else abrir(); }); }, nuevo: function (cliente) { if (cliente) S.nvCli = String(cliente); W.CliStaff.abrir('nuevo'); }, mountFletes: montarFletes, refrescar: refrescarBandeja, loginProgramador: loginProgramador, salir: salir };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window, document);
