/* =====================================================================
   RIFA POSADA 2026 · funciones compartidas (registro, pantalla, admin)
   Base de datos: Firebase Realtime Database del proyecto embarques-mascotas,
   rama  rifa26/ . Las reglas de seguridad (reglas-rifa.json) validan
   en el SERVIDOR horario, código de pantalla, celular e inventario.
   ===================================================================== */
(function (W) {
  'use strict';
  const R = W.RIFA = {};
  R.RAIZ = 'rifa26';
  R.FB = {
    apiKey: 'AIzaSyBYa3yZxWML-rwxKwuXp_gTyOTkisUKe8w', authDomain: 'embarques-mascotas.firebaseapp.com',
    databaseURL: 'https://embarques-mascotas-default-rtdb.firebaseio.com', projectId: 'embarques-mascotas',
    appId: '1:860212111367:web:6a020f94ef6a468af922a2'
  };
  R.APPCHECK = '6Lf4vtQtAAAAABsSvrf7bax_PgYQX1TrT3j6Rmuj';
  R.SDK = 'https://www.gstatic.com/firebasejs/10.12.0/';
  R.DEMO = /[?&]demo=1/.test(location.search) || location.protocol === 'file:' || /claude|anthropic|usercontent/.test(location.hostname);
  R.NIV = ['ORO', 'PLATA', 'BRONCE'];
  R.NOM = { ORO: 'Oro', PLATA: 'Plata', BRONCE: 'Bronce' };
  R.SEG_CODIGO = 120;
  R.CONFIG_BASE = {
    modo: 'PRUEBA', np: 'ORO',
    ap: Date.parse('2026-12-05T13:00:00-06:00'),  // sábado 1:00 pm · bendición
    fo: Date.parse('2026-12-05T15:00:00-06:00'),  // 3:00 pm · termina la misa (fin de Oro)
    fe: Date.parse('2026-12-05T23:59:59-06:00'),  // último momento en que vale el código de pantalla
    ci: Date.parse('2026-12-07T23:59:59-06:00')   // lunes 7 · cierra el QR
  };
  R.URL_REGISTRO = 'https://barbagomezricardo-cloud.github.io/embarques/rifa/';

  /* ---------------- utilidades ---------------- */
  R.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  R.norm = n => String(n == null ? '' : n).trim().replace(/\s+/g, '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^0+(?=.)/, '');
  R.tel = t => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
  R.corto = nombre => {
    const p = String(nombre || '').trim().toLowerCase().split(/\s+/).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1));
    return p.length < 2 ? (p[0] || '') : p[0] + ' ' + p[1].charAt(0) + '.';
  };
  R.sha256 = async s => {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  };
  R.hashTel = tel => R.sha256('rifa26|' + R.tel(tel));
  R.hora = t => new Date(t).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Mexico_City' }).replace(/\s?([ap])\.?\s?m\.?/i, ' $1m').toLowerCase();
  R.folio = s => 'P26-' + String(s).padStart(4, '0');
  R.dispositivo = () => {
    try { let d = localStorage.getItem('rifa26_dev'); if (!d) { d = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('rifa26_dev', d); } return d; }
    catch (e) { return 'x' + [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join(''); }
  };
  R.cargar = src => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); });
  R.sellos = (pre = '') => `<div class="sellos"><span><img src="${pre}img/logo-19h.png" alt="Los 19 Hermanos"></span><span><img src="${pre}img/logo-petfood.png" alt="División Pet Food"></span></div>`;

  /* Ventana de confirmación propia (los cuadros del navegador se bloquean en algunas vistas) */
  R.preguntar = (msg, si = 'Aceptar', no = 'Cancelar') => new Promise(ok => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:20px;background:rgba(42,2,6,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)';
    d.innerHTML = '<div class="vidrio" role="dialog" aria-modal="true" style="max-width:440px;width:100%;padding:24px"><p style="font:700 17px/1.45 var(--f)"></p><div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px;flex-wrap:wrap"><button class="btn fantasma" data-r="0"></button><button class="btn" data-r="1"></button></div></div>';
    d.querySelector('p').textContent = msg;
    d.querySelector('[data-r="0"]').textContent = no; d.querySelector('[data-r="1"]').textContent = si;
    d.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b || e.target === d) { d.remove(); ok(!!b && b.dataset.r === '1'); } });
    document.body.appendChild(d); d.querySelector('[data-r="1"]').focus();
  });
  /* Huella de identidad: celular cifrado si RH lo tiene; si no, el número de nómina */
  R.huella = async (num, tel) => tel ? R.hashTel(tel) : 'n-' + num;

  /* Fase según la configuración y la hora del SERVIDOR */
  R.fase = (cfg, t) => {
    cfg = Object.assign({}, R.CONFIG_BASE, cfg || {});
    if (cfg.modo === 'PRUEBA') return { abierto: true, fase: 'PRUEBA', prueba: true, pideCodigo: true, nivelCon: cfg.np === 'PLATA' ? 'PLATA' : 'ORO', fin: null, cfg };
    let fase = t < cfg.ap ? 'ANTES' : t > cfg.ci ? 'CERRADO' : t <= cfg.fe ? 'EVENTO' : 'POSTEVENTO';
    const r = { abierto: fase === 'EVENTO' || fase === 'POSTEVENTO', fase, prueba: false, pideCodigo: fase === 'EVENTO', nivelCon: null, fin: null, cfg };
    if (fase === 'EVENTO') { r.nivelCon = t < cfg.fo ? 'ORO' : 'PLATA'; r.fin = t < cfg.fo ? cfg.fo : cfg.fe; r.actual = r.nivelCon; }
    if (fase === 'POSTEVENTO') { r.actual = 'BRONCE'; r.fin = cfg.ci; }
    if (fase === 'ANTES') r.fin = cfg.ap;
    return r;
  };

  /* Sorteo ponderado por existencias; si el nivel se agota baja al siguiente */
  R.elegir = (prem, nivel) => {
    const lista = Object.entries(prem || {}).map(([id, p]) => Object.assign({ id }, p)).filter(p => p && p.n && p.nv && !p.g);
    const orden = R.NIV.slice(R.NIV.indexOf(nivel));
    for (const nv of orden) {
      const pool = lista.filter(p => p.nv === nv && (p.q || 0) - (p.u || 0) > 0);
      const tot = pool.reduce((s, p) => s + (p.q - (p.u || 0)), 0);
      if (!tot) continue;
      let x = Math.random() * tot;
      for (const p of pool) { x -= p.q - (p.u || 0); if (x < 0) return p; }
      return pool[pool.length - 1];
    }
    return null;
  };

  /* «Gracias por participar»: probabilidad de premio = premios que quedan ÷ personas que faltan */
  R.GRACIAS_ID = 'gracias';
  R.GRACIAS = { nv: 'BRONCE', n: 'Gracias por participar', q: 9999, u: 0, g: true };
  R.restantes = (prem, nivel) => Object.values(prem || {}).filter(p => p && !p.g && (!nivel || [].concat(nivel).includes(p.nv))).reduce((s, p) => s + Math.max(0, (p.q || 0) - (p.u || 0)), 0);
  R.probabilidad = (prem, nEmp, nGan, nivel) => { const quedan = R.restantes(prem, nivel), faltan = Math.max(1, (nEmp || 0) - (nGan || 0)); return Math.min(1, quedan / faltan); };
  R.decidir = (prem, nEmp, nGan, nivel) => Math.random() < R.probabilidad(prem, nEmp, nGan, nivel);
  R.premioGracias = prem => (prem && prem[R.GRACIAS_ID]) ? Object.assign({ id: R.GRACIAS_ID }, prem[R.GRACIAS_ID]) : null;

  /* Arma la escritura atómica de un ganador (la validan las reglas del servidor) */
  R.armarRegistro = ({ db, num, emp, nv, premio, seq, th, dev, cod }) => {
    const A = R.RAIZ, s = (seq || 0) + 1, up = {};
    const g = { f: R.folio(s), s, n: emp.n, a: emp.a || '', nv, pn: premio.nv, pr: premio.n, pid: premio.id, t: db.TS };
    if (premio.g) g.g = true;
    up[`${A}/gan/${num}`] = g;
    up[`${A}/ganPriv/${num}`] = { th, dev, c: cod || '', t: db.TS };
    up[`${A}/tels/${th}`] = num;
    up[`${A}/dev/${dev}`] = num;
    up[`${A}/prem/${premio.id}/u`] = (premio.u || 0) + 1;
    up[`${A}/prem/${premio.id}/ult`] = num;
    up[`${A}/seq`] = s;
    up[`${A}/seqU`] = num;
    return { up, g };
  };

  /* Oro y Plata: el celular solo deja una SOLICITUD validada; el sorteo lo hace la pantalla (master) */
  R.armarSolicitud = ({ db, num, nv, th, dev, cod }) => {
    const A = R.RAIZ, up = {};
    up[`${A}/sol/${num}`] = { nv, c: cod, t: db.TS };
    up[`${A}/ganPriv/${num}`] = { th, dev, c: cod, t: db.TS };
    up[`${A}/tels/${th}`] = num;
    up[`${A}/dev/${dev}`] = num;
    return up;
  };
  /* Motor de sorteo (lo corre la pantalla con sesión master): procesa solicitudes una por una */
  R.procesarSolicitud = async (db, num, sol) => {
    const A = R.RAIZ;
    const [emp, ya] = await Promise.all([db.get(`${A}/emp/${num}`), db.get(`${A}/gan/${num}`)]);
    if (ya || !emp) { await db.set(`${A}/sol/${num}`, null); return null; }
    // Aparta UNA pieza con transacción atómica: si otra persona tomó la última, se elige otro premio
    let premio = null;
    const [p0, empAll, ganAll] = await Promise.all([db.get(`${A}/prem`), db.get(`${A}/emp`), db.get(`${A}/gan`)]);
    if (!R.decidir(p0, Object.keys(empAll || {}).length, Object.keys(ganAll || {}).length, R.NIV.slice(R.NIV.indexOf(sol.nv))) && R.premioGracias(p0)) {
      const gr = R.premioGracias(p0);
      const r = await db.tx(`${A}/prem/${gr.id}/u`, u => (u || 0) + 1);
      if (r.ok) premio = gr;
    }
    for (let i = 0; i < 8 && !premio; i++) {
      const cand = R.elegir(await db.get(`${A}/prem`), sol.nv);
      if (!cand) { const gr = R.premioGracias(await db.get(`${A}/prem`)); if (!gr) return null; const r = await db.tx(`${A}/prem/${gr.id}/u`, u => (u || 0) + 1); if (r.ok) premio = gr; break; }
      const r = await db.tx(`${A}/prem/${cand.id}/u`, u => ((u || 0) < cand.q ? (u || 0) + 1 : undefined));
      if (r.ok) premio = cand;
    }
    if (!premio) return null;
    const rs = await db.tx(`${A}/seq`, v => (v || 0) + 1);
    const s = rs.val, up = {};
    up[`${A}/gan/${num}`] = Object.assign({ f: R.folio(s), s, n: emp.n, a: emp.a || '', nv: sol.nv, pn: premio.nv, pr: premio.n, pid: premio.id, t: db.TS }, premio.g ? { g: true } : {});
    up[`${A}/prem/${premio.id}/ult`] = num;
    up[`${A}/seqU`] = num;
    up[`${A}/sol/${num}`] = null;
    await db.update(up);
    return up[`${A}/gan/${num}`];
  };

  /* ---------------- conexión a Firebase ---------------- */
  function adaptador(db, TS) {
    let off = 0;
    db.ref('.info/serverTimeOffset').on('value', s => { off = s.val() || 0; });
    return {
      TS, real: true,
      ahora: () => Date.now() + off,
      get: p => db.ref(p).once('value').then(s => s.val()),
      on: (p, cb) => db.ref(p).on('value', s => cb(s.val()), () => cb(null)),
      onAdd: (p, cb) => db.ref(p).on('child_added', s => cb(s.key, s.val())),
      onCambio: (p, cb) => db.ref(p).on('child_changed', s => cb(s.key, s.val())),
      update: o => db.ref().update(o),
      set: (p, v) => db.ref(p).set(v),
      tx: (p, fn) => db.ref(p).transaction(fn).then(r => ({ ok: r.committed, val: r.snapshot.val() }))
    };
  }
  async function sdk() {
    if (!W.firebase) await R.cargar(R.SDK + 'firebase-app-compat.js');
    await Promise.all([
      W.firebase.database ? 0 : R.cargar(R.SDK + 'firebase-database-compat.js'),
      W.firebase.appCheck ? 0 : R.cargar(R.SDK + 'firebase-app-check-compat.js').catch(() => 0)
    ]);
  }
  /* Público (celulares): sin sesión, con App Check */
  R.dbPublica = async () => {
    if (R.DEMO) return R.mock();
    await sdk();
    const app = W.firebase.initializeApp(R.FB, 'rifa');
    try { W.firebase.appCheck(app).activate(new W.firebase.appCheck.ReCaptchaEnterpriseProvider(R.APPCHECK), true); } catch (e) { }
    return adaptador(app.database(), W.firebase.database.ServerValue.TIMESTAMP);
  };
  /* Master (pantalla y administración): tu usuario master de Acceso 19H */
  R.dbMaster = async titulo => {
    if (R.DEMO) return R.mock();
    if (!W.Acceso19H) await R.cargar('../acceso-19h.js');
    const p = await W.Acceso19H.puerta({ app: 'cm', titulo: titulo || 'Rifa Posada 2026', recaptcha: R.APPCHECK });
    if (!p || p.master !== true) throw new Error('Solo el usuario master puede abrir esta pantalla.');
    if (!W.firebase.database) await R.cargar(R.SDK + 'firebase-database-compat.js');
    return adaptador(W.Acceso19H.db(), W.firebase.database.ServerValue.TIMESTAMP);
  };

  /* ---------------- modo demostración (sin Firebase) ---------------- */
  R.mock = () => {
    if (R._mock) return R._mock;
    const TS = { '.sv': 'timestamp' };
    const raiz = {};
    const subs = [];
    const partes = p => String(p).split('/').filter(Boolean);
    const leer = p => partes(p).reduce((o, k) => (o == null ? undefined : o[k]), raiz);
    const res = v => JSON.parse(JSON.stringify(v, (k, x) => (x && x['.sv']) ? Date.now() : x));
    const escribir = (p, v) => {
      const ks = partes(p); let o = raiz;
      ks.slice(0, -1).forEach(k => { if (typeof o[k] !== 'object' || o[k] == null) o[k] = {}; o = o[k]; });
      if (v === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = res(v);
    };
    const avisar = () => subs.forEach(s => s());
    const db = {
      TS, real: false, ahora: () => Date.now(),
      get: async p => { await new Promise(r => setTimeout(r, 250)); const v = leer(p); return v == null ? null : JSON.parse(JSON.stringify(v)); },
      on: (p, cb) => { let last; const f = () => { const v = JSON.stringify(leer(p) ?? null); if (v !== last) { last = v; cb(JSON.parse(v)); } }; subs.push(f); f(); },
      onAdd: (p, cb) => { const vistos = new Set(); const f = () => { const o = leer(p) || {}; Object.keys(o).sort((a, b) => (o[a].t || 0) - (o[b].t || 0)).forEach(k => { if (!vistos.has(k)) { vistos.add(k); cb(k, JSON.parse(JSON.stringify(o[k]))); } }); }; subs.push(f); f(); },
      onCambio: () => { },
      update: async o => { await new Promise(r => setTimeout(r, 300)); Object.entries(o).forEach(([p, v]) => escribir(p, v)); avisar(); },
      set: async (p, v) => { escribir(p, v); avisar(); },
      tx: async (p, fn) => { const r = fn(leer(p) ?? null); if (r === undefined) return { ok: false, val: leer(p) ?? null }; escribir(p, r); avisar(); return { ok: true, val: r }; }
    };
    // datos de ejemplo
    const A = R.RAIZ;
    escribir(A + '/config', Object.assign({}, R.CONFIG_BASE, { modo: 'PRUEBA', np: 'ORO' }));
    const nombres = ['MARÍA GUADALUPE HERNÁNDEZ', 'JOSÉ LUIS RAMÍREZ', 'ANA KAREN TORRES', 'JUAN CARLOS MÉNDEZ', 'ROSA ELENA CASTILLO', 'MIGUEL ÁNGEL FLORES', 'DIANA LAURA ORTIZ', 'FERNANDO RUIZ', 'PATRICIA JIMÉNEZ', 'LUIS ALBERTO VEGA', 'CLAUDIA MORALES', 'JORGE SÁNCHEZ', 'VERÓNICA DÍAZ', 'HÉCTOR ROMERO', 'ALEJANDRA CRUZ', 'ARTURO NAVARRO', 'SANDRA LÓPEZ', 'RAÚL GUTIÉRREZ', 'MÓNICA REYES', 'ERNESTO PADILLA'];
    const areas = ['Producción', 'Almacén', 'Calidad', 'Ventas', 'Mantenimiento', 'Embarques', 'Administración'];
    nombres.forEach((n, i) => {
      escribir(`${A}/emp/${1001 + i}`, { n: R.corto(n), a: areas[i % areas.length], ct: i < 3 });
      escribir(`${A}/empPriv/${1001 + i}`, { nc: n });
    });
    // tres empleados de ejemplo con celular en RH: 3310001001, 3310001002, 3310001003
    [1001, 1002, 1003].forEach(n => R.hashTel('33' + '1000' + n).then(h => escribir(`${A}/empPriv/${n}/th`, h)));
    // copia de ejemplo de tu app de RH (rh/empleados)
    [['e1', '1001', 'MARÍA GUADALUPE HERNÁNDEZ', 'Producción', '3310001001', 'activo'], ['e2', '1021', 'GABRIELA PONCE ARIAS', 'Calidad', '', 'activo'],
     ['e3', '1022', 'OMAR VILLASEÑOR', 'Almacén', '3312223344', 'activo'], ['e4', '0999', 'EX COLABORADOR EJEMPLO', 'Ventas', '', 'baja']]
      .forEach(([k, num, nombre, depto, tel, estatus]) => escribir(`rh/empleados/${k}`, { num, nombre, depto, tel, estatus }));
    const prem = [['ORO', 'Pantalla 55"', 2], ['ORO', 'Freidora de aire', 4], ['ORO', 'Bocina Bluetooth', 5], ['ORO', 'Tarjeta de regalo $1,000', 6],
      ['PLATA', 'Tarjeta de regalo $500', 10], ['PLATA', 'Cafetera', 6], ['PLATA', 'Cobija térmica', 10], ['PLATA', 'Despensa navideña', 12],
      ['BRONCE', 'Taza navideña con dulces', 20], ['BRONCE', 'Bulto Silver Kan', 15]];
    prem.forEach((p, i) => escribir(`${A}/prem/p${i + 1}`, { nv: p[0], n: p[1], q: p[2], u: 0 }));
    escribir(`${A}/cod`, { c: '482915', p: '000000', w: 0, t: Date.now() });
    escribir(`${A}/prem/gracias`, R.GRACIAS);
    escribir(`${A}/config/nEmp`, nombres.length);
    R._mock = db;
    return db;
  };

  /* ---------------- efectos ---------------- */
  R.nieve = (c, densidad = 90) => {
    const x = c.getContext('2d'); let Wd, H; const P = [];
    const rs = () => { Wd = c.width = innerWidth * devicePixelRatio; H = c.height = innerHeight * devicePixelRatio; }; rs(); addEventListener('resize', rs);
    for (let i = 0; i < densidad; i++) P.push({ x: Math.random(), y: Math.random(), r: Math.random() * 2.2 + .6, v: Math.random() * .0007 + .0003, d: Math.random() * 6, pata: Math.random() < .07 });
    const pata = (px, py, s) => { x.beginPath(); x.ellipse(px, py + s * .35, s * .55, s * .42, 0, 0, 7); x.fill();[[-.62, -.15], [-.22, -.55], [.22, -.55], [.62, -.15]].forEach(([a, b]) => { x.beginPath(); x.ellipse(px + a * s, py + b * s, s * .2, s * .26, 0, 0, 7); x.fill(); }); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    (function loop(t) {
      x.clearRect(0, 0, Wd, H);
      P.forEach(p => {
        p.y += p.v; if (p.y > 1.03) { p.y = -.03; p.x = Math.random(); }
        const px = (p.x + Math.sin(t / 2500 + p.d) * .012) * Wd, py = p.y * H;
        if (p.pata) { x.fillStyle = 'rgba(255,255,255,.28)'; pata(px, py, p.r * 5 * devicePixelRatio); }
        else { x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(px, py, p.r * devicePixelRatio, 0, 7); x.fill(); }
      });
      requestAnimationFrame(loop);
    })(0);
  };
  R.confeti = (c, nivel, cx = .5, cy = .45, escala = 1) => {
    const x = c.getContext('2d'); c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
    const pal = nivel === 'ORO' ? ['#fff0bf', '#FFD36B', '#E9A93A', '#ffffff', '#DE0A14'] : nivel === 'PLATA' ? ['#ffffff', '#E6EBF2', '#9EA9BB', '#FFD36B'] : ['#ffd9bd', '#F0A673', '#ffffff', '#B4632F'];
    const n = Math.round((nivel === 'ORO' ? 260 : nivel === 'PLATA' ? 170 : 120) * escala);
    const P = Array.from({ length: n }, () => ({ x: c.width * cx, y: c.height * cy, vx: (Math.random() - .5) * 30 * escala, vy: -Math.random() * 26 * escala - 6, s: (Math.random() * 9 + 5) * devicePixelRatio / 1.4, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: pal[Math.floor(Math.random() * pal.length)] }));
    let f = 0;
    (function loop() {
      x.clearRect(0, 0, c.width, c.height);
      P.forEach(p => { p.vy += .6; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
      if (++f < 230) requestAnimationFrame(loop); else x.clearRect(0, 0, c.width, c.height);
    })();
  };
})(window);
