/* ⏱ Capacidad y tiempo extra — Programador de embarques
   Calcula con los datos reales de carga (colocación, inicio y fin que registran Cargadores):
   1) Plan del día: con las citas programadas y el tiempo real por unidad, a qué hora termina el
      andén y si hace falta tiempo extra (y por qué).
   2) Capacidad real: tiempo real por tipo de unidad vs el estándar, unidades por día que caben.
   3) Histórico: horas trabajadas fuera de horario y su causa (llegada tarde, cita fuera de horario,
      carga lenta, cola en el andén, después de medianoche) con los motivos capturados.
   Botón «Justificación de tiempo extra»: hoja lista para imprimir/PDF con la evidencia del día.
   Lee DATA, CFG.limites y CFG.motivos del programador; los parámetros viven en CFG.capacidad. */
(function (W) {
  'use strict';
  var CAP = { fecha: null, dias: 60, base: 'p80' };
  var TIPOS_STD = { 'ISUZU': 30, 'NISSAN': 30, 'PLATAFORMA': 90, 'TORTON': 40, 'TRAILER 30 TON': 50, 'TRAILER 34 TON': 80 };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function min(h) { var m = /^(\d{1,2}):(\d{2})/.exec(h || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function hhmm(x) { if (x == null || isNaN(x)) return '—'; x = Math.round(x); var d = Math.floor(x / 1440), r = ((x % 1440) + 1440) % 1440; return ('0' + Math.floor(r / 60)).slice(-2) + ':' + ('0' + (r % 60)).slice(-2) + (d > 0 ? ' (+1 día)' : ''); }
  function hrs(m) { m = Math.round(m || 0); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : '') : m + ' min'; }
  function isoD(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function C() { return (typeof CFG !== 'undefined' && CFG) ? CFG : {}; }
  function hoy() { return (typeof TODAY !== 'undefined' && TODAY) || isoD(new Date()); }
  function sumD(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoD(d); }
  function params() {
    var c = C().capacidad || {};
    return { ini: min(c.ini || '06:00'), fin: min(c.fin || '23:00'), andenes: Math.max(1, +c.andenes || 1), maniobra: c.maniobra != null ? +c.maniobra : null, iniTxt: c.ini || '06:00', finTxt: c.fin || '23:00' };
  }
  function std(t) { var L = C().limites || {}; return +L[t] || TIPOS_STD[t] || 45; }
  function motivoDesc(cod) { var m = (C().motivos || []).find(function (x) { return x && x.cod === cod; }); return m ? m.desc : (cod || 'Sin motivo capturado'); }
  function lista() { return (typeof DATA !== 'undefined' && Array.isArray(DATA)) ? DATA : []; }

  // ---- cargas reales (lo que registraron Cargadores) ----
  function cargasReales(desde) {
    var out = [];
    lista().forEach(function (e) {
      if (!e || e.cancelado || !e.tipo) return;
      var d = e.fechaCarga || e.fechaProg; if (!d || (desde && d < desde)) return;
      var i = min(e.inicioCarga), f = min(e.finCarga); if (i == null || f == null) return;
      if (f < i) f += 1440;
      var dur = f - i; if (dur <= 0 || dur > 400) return;           // capturas imposibles fuera
      var c = min(e.colocacion); if (c == null || c > i) c = i;
      out.push({ e: e, d: d, t: e.tipo, c: c, i: i, f: f, dur: dur, cita: min(e.horaProg), mot: e.motivo || '' });
    });
    return out;
  }
  function q(arr, p) { if (!arr.length) return null; var a = arr.slice().sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; }
  function stats(R) {
    var S = {}, tipos = {};
    R.forEach(function (r) { (tipos[r.t] = tipos[r.t] || []).push(r); });
    Object.keys(tipos).forEach(function (t) {
      var L = tipos[t], du = L.map(function (r) { return r.dur; }), ma = L.map(function (r) { return r.i - r.c; });
      S[t] = { n: L.length, std: std(t), med: q(du, 0.5), p80: q(du, 0.8), p90: q(du, 0.9), prom: du.reduce(function (a, b) { return a + b; }, 0) / du.length,
        exc: L.filter(function (r) { return r.dur > std(t); }).length / L.length, man: q(ma, 0.5) || 0 };
    });
    return S;
  }
  function durBase(S, t) {
    var s = S[t];
    if (CAP.base === 'std' || !s || s.n < 5) return std(t);
    return CAP.base === 'med' ? s.med : s.p80;
  }
  // ---- plan del día: simula el andén respetando las citas ----
  function planDia(fecha, S, P) {
    var L = lista().filter(function (e) { return e && !e.cancelado && e.fechaProg === fecha && e.tipo; })
      .map(function (e) { return { e: e, cita: min(e.horaProg), real: { c: min(e.colocacion), i: min(e.inicioCarga), f: min(e.finCarga) } }; })
      .sort(function (a, b) { return (a.cita == null ? 9999 : a.cita) - (b.cita == null ? 9999 : b.cita); });
    var libre = []; for (var k = 0; k < P.andenes; k++) libre.push(P.ini);
    var man = P.maniobra != null ? P.maniobra : 5;
    L.forEach(function (x) {
      var t = x.e.tipo, d = durBase(S, t), hecho = x.real.i != null && x.real.f != null;
      libre.sort(function (a, b) { return a - b; });
      var ini, fin;
      if (hecho) { ini = x.real.c != null && x.real.c <= x.real.i ? x.real.c : x.real.i; fin = x.real.f < x.real.i ? x.real.f + 1440 : x.real.f; }
      else { ini = Math.max(x.cita != null ? x.cita : P.ini, libre[0]); fin = ini + man + d; }
      x.ini = ini; x.fin = fin; x.dur = hecho ? fin - ini : man + d; x.hecho = hecho; x.espera = !hecho && x.cita != null ? Math.max(0, ini - x.cita) : 0;
      libre[0] = Math.max(libre[0], fin);
      x.fuera = Math.max(0, fin - Math.max(ini, P.fin)) + Math.max(0, Math.min(fin, P.ini) - ini);
      var why = [];
      if (x.fuera > 0) {
        if (x.cita != null && x.cita + d > P.fin) why.push('la cita (' + hhmm(x.cita) + ') ya termina después de las ' + P.finTxt + ' aun cargando en tiempo');
        else if (x.espera > 0) why.push('espera ' + hrs(x.espera) + ' a que se libere el andén');
        else if (hecho && x.cita != null && ini - x.cita > 30) why.push('llegó ' + hrs(ini - x.cita) + ' tarde a su cita');
        else if (hecho && x.dur > std(t) * 1.5) why.push('la carga tardó ' + hrs(x.dur) + ' (estándar ' + std(t) + ' min)');
        if (ini < P.ini) why.push('empieza antes de las ' + P.iniTxt);
      }
      x.why = why.join('; ');
    });
    var disp = (P.fin - P.ini) * P.andenes, req = L.reduce(function (a, x) { return a + x.dur; }, 0), fuera = L.reduce(function (a, x) { return a + x.fuera; }, 0);
    var termina = L.length ? Math.max.apply(null, L.map(function (x) { return x.fin; })) : null;
    return { L: L, disp: disp, req: req, fuera: fuera, termina: termina, ocup: disp ? req / disp : 0 };
  }
  // ---- histórico de tiempo extra real y su causa ----
  function historico(R, P, S) {
    var C = {}, motC = {}, dias = {}, porDia = {};
    var CAUSAS = ['Unidad llegó tarde a su cita', 'Cita programada que termina fuera de horario', 'Carga más lenta que el estándar', 'Cola: andén ocupado por la unidad anterior', 'Después de medianoche / antes de las ' + P.iniTxt];
    CAUSAS.forEach(function (k) { C[k] = { min: 0, n: 0, mot: {} }; });
    R.forEach(function (r) {
      var od = porDia[r.d] = porDia[r.d] || { n: 0, occ: 0, fuera: 0 }; od.n++; od.occ += r.f - r.c;
      var ot = Math.max(0, r.f - Math.max(r.c, P.fin)) + Math.max(0, Math.min(r.f, P.ini) - r.c); if (ot <= 0) return;
      od.fuera += ot; dias[r.d] = 1;
      var k;
      if (r.c < P.ini) k = CAUSAS[4];
      else if (r.cita != null && r.cita + std(r.t) > P.fin) k = CAUSAS[1];
      else if (r.cita != null && r.c - r.cita > 30) k = CAUSAS[0];
      else if (r.dur > std(r.t) * 1.5) k = CAUSAS[2];
      else k = CAUSAS[3];
      C[k].min += ot; C[k].n++; C[k].mot[r.mot] = (C[k].mot[r.mot] || 0) + 1; motC[r.mot] = (motC[r.mot] || 0) + ot;
    });
    var tot = 0; CAUSAS.forEach(function (k) { tot += C[k].min; });
    var dd = Object.keys(porDia).sort();
    return { C: C, CAUSAS: CAUSAS, tot: tot, nDias: Object.keys(dias).length, diasTot: dd.length, porDia: porDia, dd: dd, motC: motC };
  }

  function css() {
    if ($('cap-css')) return; var s = document.createElement('style'); s.id = 'cap-css';
    s.textContent = '#capBox{display:grid;gap:14px}#capBox .cap-card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px 16px}#capBox h3{margin:0 0 8px;font-size:15px}' +
      '#capBox .cap-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:8px 0}#capBox .cap-k>div{background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:10px 12px}' +
      '#capBox .cap-k span{display:block;font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}#capBox .cap-k b{font-size:22px}' +
      '#capBox .ver{border-radius:12px;padding:12px 14px;font-weight:700;font-size:15px}#capBox .ver.ok{background:var(--okbg);color:var(--ok);border:1px solid var(--ok)}#capBox .ver.mal{background:var(--latebg);color:var(--late);border:1px solid var(--late)}' +
      '#capBox table{width:100%;border-collapse:collapse;font-size:13px}#capBox th{text-align:left;font-size:11px;text-transform:uppercase;color:var(--muted);padding:6px;border-bottom:2px solid var(--line)}#capBox td{padding:6px;border-bottom:1px solid var(--line)}#capBox .r{text-align:right}' +
      '#capBox .bar{height:9px;background:var(--panel2);border-radius:6px;overflow:hidden;min-width:80px}#capBox .bar i{display:block;height:100%;background:var(--accent)}#capBox tr.fuera td{background:var(--latebg)}' +
      '#capBox .ctl{display:flex;gap:8px;flex-wrap:wrap;align-items:end}#capBox .ctl label{display:grid;gap:2px;font-size:11px;font-weight:700;color:var(--muted)}#capBox .ctl input,#capBox .ctl select{padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--txt)}' +
      '#capBox .nota{font-size:12px;color:var(--muted)}#capBox .chip{display:inline-block;padding:1px 7px;border-radius:9px;font-size:11px;font-weight:700;background:var(--panel2)}';
    document.head.appendChild(s);
  }

  function render() {
    css(); var box = $('capBox'); if (!box) return;
    var P = params(); if (!CAP.fecha) CAP.fecha = hoy();
    var R = cargasReales(sumD(hoy(), -CAP.dias)), S = stats(R), D = planDia(CAP.fecha, S, P), H = historico(R, P, S);
    var mix = {}; R.forEach(function (r) { mix[r.t] = (mix[r.t] || 0) + 1; });
    var occU = R.length ? R.reduce(function (a, r) { return a + (r.f - r.c); }, 0) / R.length : 0;
    var capU = occU ? (P.fin - P.ini) * P.andenes / occU : 0;
    var promU = H.diasTot ? R.length / H.diasTot : 0, ocupProm = H.diasTot ? H.dd.reduce(function (a, d) { return a + H.porDia[d].occ; }, 0) / H.diasTot / ((P.fin - P.ini) * P.andenes) : 0;
    var esMaster = (typeof isMaster !== 'undefined' && !!isMaster);
    var h = '';
    // controles
    h += '<div class="cap-card"><div class="ctl">' +
      '<label>Día a revisar<input type="date" id="capFecha" value="' + CAP.fecha + '"></label>' +
      '<button class="ghost" type="button" data-capd="0">Hoy</button><button class="ghost" type="button" data-capd="1">Mañana</button>' +
      '<label>Tiempo por unidad<select id="capBase"><option value="p80"' + (CAP.base === 'p80' ? ' selected' : '') + '>Real con holgura (8 de cada 10)</option><option value="med"' + (CAP.base === 'med' ? ' selected' : '') + '>Real típico (mediana)</option><option value="std"' + (CAP.base === 'std' ? ' selected' : '') + '>Estándar de la app</option></select></label>' +
      '<label>Histórico<select id="capDias"><option value="30"' + (CAP.dias === 30 ? ' selected' : '') + '>30 días</option><option value="60"' + (CAP.dias === 60 ? ' selected' : '') + '>60 días</option><option value="90"' + (CAP.dias === 90 ? ' selected' : '') + '>90 días</option><option value="180"' + (CAP.dias === 180 ? ' selected' : '') + '>180 días</option></select></label>' +
      '<label>Horario normal<input id="capIni" type="time" value="' + P.iniTxt + '" ' + (esMaster ? '' : 'disabled') + '></label><label>a<input id="capFin" type="time" value="' + P.finTxt + '" ' + (esMaster ? '' : 'disabled') + '></label>' +
      '<label>Andenes<input id="capAnd" type="number" min="1" max="6" value="' + P.andenes + '" style="width:64px" ' + (esMaster ? '' : 'disabled') + '></label>' +
      (esMaster ? '<button class="ghost" type="button" id="capGuardar">Guardar horario</button>' : '') +
      '<button type="button" id="capJust" style="margin-left:auto">📄 Justificación de tiempo extra</button></div>' +
      '<div class="nota" style="margin-top:6px">Tiempos reales tomados de ' + R.length + ' cargas registradas por Cargadores en los últimos ' + CAP.dias + ' días (sin canceladas ni capturas imposibles).</div></div>';
    // 1. plan del día
    var ok = D.fuera <= 0;
    h += '<div class="cap-card"><h3>1 · Plan del ' + esc(fmtLargo(CAP.fecha)) + '</h3>';
    if (!D.L.length) h += '<div class="nota">No hay embarques programados ese día.</div>';
    else {
      h += '<div class="ver ' + (ok ? 'ok' : 'mal') + '">' + (ok ? '✅ Cabe en horario normal: el andén termina a las ' + hhmm(D.termina) + '.' :
        '⚠️ Se necesitan ≈ ' + hrs(D.fuera) + ' de tiempo extra: el andén terminaría a las ' + hhmm(D.termina) + ' (horario normal hasta las ' + P.finTxt + ').') + '</div>';
      h += '<div class="cap-k"><div><span>Unidades</span><b>' + D.L.length + '</b></div><div><span>Tiempo de andén requerido</span><b>' + hrs(D.req) + '</b></div><div><span>Tiempo disponible</span><b>' + hrs(D.disp) + '</b></div><div><span>Ocupación</span><b>' + Math.round(D.ocup * 100) + ' %</b></div></div>';
      if (!ok && D.req <= D.disp) h += '<div class="nota" style="margin-bottom:6px">El tiempo total sí cabe en el día; el tiempo extra sale por <b>cómo están repartidas las citas</b> (ver «por qué»).</div>';
      h += '<table><thead><tr><th>Cita</th><th>Pedido</th><th>Cliente</th><th>Unidad</th><th class="r">Tiempo</th><th>Entra</th><th>Termina</th><th>Fuera de horario</th><th>Por qué</th></tr></thead><tbody>' +
        D.L.map(function (x) { return '<tr' + (x.fuera > 0 ? ' class="fuera"' : '') + '><td>' + hhmm(x.cita) + '</td><td>' + esc(x.e.pedido) + '</td><td>' + esc(x.e.cliente) + '</td><td>' + esc(x.e.tipo) + '</td><td class="r">' + hrs(x.dur) + (x.hecho ? ' <span class="chip">real</span>' : '') + '</td><td>' + hhmm(x.ini) + '</td><td>' + hhmm(x.fin) + '</td><td>' + (x.fuera > 0 ? '<b>' + hrs(x.fuera) + '</b>' : '—') + '</td><td class="nota">' + esc(x.why) + '</td></tr>'; }).join('') + '</tbody></table>';
    }
    h += '</div>';
    // 2. capacidad real
    var tipos = Object.keys(S).sort(function (a, b) { return S[b].n - S[a].n; });
    h += '<div class="cap-card"><h3>2 · Capacidad real del andén</h3><div class="cap-k">' +
      '<div><span>Caben por día (mezcla real)</span><b>' + capU.toFixed(1) + ' unidades</b></div><div><span>Promedio cargado</span><b>' + promU.toFixed(1) + ' / día</b></div>' +
      '<div><span>Ocupación promedio</span><b>' + Math.round(ocupProm * 100) + ' %</b></div><div><span>Andén por unidad</span><b>' + Math.round(occU) + ' min</b></div></div>' +
      '<table><thead><tr><th>Unidad</th><th class="r">Cargas</th><th class="r">Estándar</th><th class="r">Real típico</th><th class="r">Real con holgura</th><th class="r">Pasa el estándar</th></tr></thead><tbody>' +
      tipos.map(function (t) { var s = S[t]; return '<tr><td><b>' + esc(t) + '</b></td><td class="r">' + s.n + '</td><td class="r">' + s.std + ' min</td><td class="r">' + Math.round(s.med) + ' min</td><td class="r"><b>' + Math.round(s.p80) + ' min</b></td><td class="r">' + Math.round(s.exc * 100) + ' %</td></tr>'; }).join('') +
      '</tbody></table><div class="nota" style="margin-top:6px">«Real con holgura» = tiempo en que se terminan 8 de cada 10 cargas; es el más seguro para programar. Si un tipo pasa mucho el estándar, conviene subir su estándar en ⚙ Configuración.</div></div>';
    // 3. histórico
    var mx = Math.max.apply(null, H.CAUSAS.map(function (k) { return H.C[k].min; }).concat([1]));
    var motTop = Object.keys(H.motC).sort(function (a, b) { return H.motC[b] - H.motC[a]; }).slice(0, 5);
    h += '<div class="cap-card"><h3>3 · Tiempo extra real de los últimos ' + CAP.dias + ' días y su causa</h3><div class="cap-k">' +
      '<div><span>Horas fuera de horario</span><b>' + (H.tot / 60).toFixed(1) + ' h</b></div><div><span>Días con tiempo extra</span><b>' + H.nDias + ' de ' + H.diasTot + '</b></div>' +
      '<div><span>Promedio por día con extra</span><b>' + hrs(H.nDias ? H.tot / H.nDias : 0) + '</b></div></div>' +
      '<table><thead><tr><th>Causa</th><th class="r">Horas</th><th class="r">%</th><th class="r">Unidades</th><th style="width:30%"></th></tr></thead><tbody>' +
      H.CAUSAS.filter(function (k) { return H.C[k].min > 0; }).sort(function (a, b) { return H.C[b].min - H.C[a].min; }).map(function (k) { var c = H.C[k]; return '<tr><td>' + esc(k) + '</td><td class="r"><b>' + (c.min / 60).toFixed(1) + '</b></td><td class="r">' + (H.tot ? Math.round(c.min / H.tot * 100) : 0) + ' %</td><td class="r">' + c.n + '</td><td><div class="bar"><i style="width:' + (c.min / mx * 100) + '%"></i></div></td></tr>'; }).join('') +
      '</tbody></table>' + (motTop.length ? '<div class="nota" style="margin-top:8px"><b>Motivos de retraso capturados en esas unidades:</b> ' + motTop.map(function (m) { return esc(motivoDesc(m)) + ' (' + hrs(H.motC[m]) + ')'; }).join(' · ') + '</div>' : '') + '</div>';
    box.innerHTML = h;
    bind();
    W.__capUltimo = { P: P, S: S, D: D, H: H, capU: capU, promU: promU, ocupProm: ocupProm, occU: occU, R: R.length };
  }
  function fmtLargo(iso) { try { return new Date(iso + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { return iso; } }
  function bind() {
    var box = $('capBox'); if (box.__b) return; box.__b = 1;
    box.addEventListener('change', function (ev) { var t = ev.target;
      if (t.id === 'capFecha') { CAP.fecha = t.value || hoy(); render(); }
      else if (t.id === 'capBase') { CAP.base = t.value; render(); }
      else if (t.id === 'capDias') { CAP.dias = +t.value; render(); } });
    box.addEventListener('click', function (ev) { var t = ev.target.closest('button'); if (!t) return;
      if (t.dataset.capd != null) { CAP.fecha = sumD(hoy(), +t.dataset.capd); render(); }
      else if (t.id === 'capGuardar') { C().capacidad = Object.assign({}, C().capacidad || {}, { ini: $('capIni').value || '06:00', fin: $('capFin').value || '23:00', andenes: +$('capAnd').value || 1 }); if (typeof persistCfg === 'function') persistCfg(); if (typeof toast === 'function') toast('Horario guardado'); render(); }
      else if (t.id === 'capJust') justificacion(); });
  }
  // ---- hoja de justificación (imprimir / PDF) ----
  function justificacion() {
    var U = W.__capUltimo; if (!U) return; var P = U.P, D = U.D, H = U.H;
    var w = W.open('', '_blank'); if (!w) { if (typeof toast === 'function') toast('Permite ventanas emergentes para ver la hoja'); return; }
    var ok = D.fuera <= 0, base = CAP.base === 'std' ? 'estándar de la app' : CAP.base === 'med' ? 'real típico (mediana)' : 'real con holgura (8 de cada 10 cargas)';
    var filas = D.L.map(function (x) { return '<tr' + (x.fuera > 0 ? ' style="background:#FDE8E9"' : '') + '><td>' + hhmm(x.cita) + '</td><td>' + esc(x.e.pedido) + '</td><td>' + esc(x.e.cliente) + '</td><td>' + esc(x.e.tipo) + '</td><td>' + hrs(x.dur) + '</td><td>' + hhmm(x.ini) + '</td><td>' + hhmm(x.fin) + '</td><td>' + (x.fuera > 0 ? hrs(x.fuera) : '—') + '</td><td>' + esc(x.why) + '</td></tr>'; }).join('');
    var causas = H.CAUSAS.filter(function (k) { return H.C[k].min > 0; }).sort(function (a, b) { return H.C[b].min - H.C[a].min; }).map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + (H.C[k].min / 60).toFixed(1) + ' h</td><td>' + (H.tot ? Math.round(H.C[k].min / H.tot * 100) : 0) + ' %</td></tr>'; }).join('');
    var tipos = Object.keys(U.S).sort(function (a, b) { return U.S[b].n - U.S[a].n; }).map(function (t) { var s = U.S[t]; return '<tr><td>' + esc(t) + '</td><td>' + s.std + ' min</td><td>' + Math.round(s.med) + ' min</td><td>' + Math.round(s.p80) + ' min</td><td>' + s.n + '</td></tr>'; }).join('');
    var html = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Justificación de tiempo extra · ' + CAP.fecha + '</title><style>' +
      'body{font:13px/1.45 system-ui,-apple-system,sans-serif;color:#241B12;margin:28px}h1{font-size:20px;margin:0}h2{font-size:14px;margin:18px 0 6px;color:#A80810}table{width:100%;border-collapse:collapse;margin-top:4px}th,td{border:1px solid #E5DACC;padding:5px 7px;text-align:left;font-size:12px}th{background:#F7F1EA}' +
      '.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #DE0A14;padding-bottom:8px}.ver{margin-top:12px;padding:10px 12px;border-radius:8px;font-weight:700;' + (ok ? 'background:#E5F4EA;color:#178540' : 'background:#FDE8E9;color:#A80810') + '}' +
      '.k{display:flex;gap:10px;margin-top:10px}.k div{flex:1;border:1px solid #E5DACC;border-radius:8px;padding:8px}.k span{display:block;font-size:10px;text-transform:uppercase;color:#8C8178;font-weight:700}.k b{font-size:17px}' +
      '.firmas{display:flex;gap:40px;margin-top:46px}.firmas div{flex:1;border-top:1px solid #241B12;text-align:center;padding-top:4px;font-size:11px}@media print{button{display:none}body{margin:12mm}}</style></head><body>' +
      '<div class="top"><div><h1>Justificación de tiempo extra · Embarques</h1><div>' + esc(fmtLargo(CAP.fecha)) + ' · Horario normal ' + P.iniTxt + '–' + P.finTxt + ' (2 turnos) · ' + P.andenes + ' andén' + (P.andenes > 1 ? 'es' : '') + '</div></div><div style="text-align:right;font-size:11px">19 Hermanos · División Pet Food<br>Generado ' + new Date().toLocaleString('es-MX') + '</div></div>' +
      '<div class="ver">' + (ok ? 'Con la programación del día el andén termina a las ' + hhmm(D.termina) + ': no se requiere tiempo extra.' : 'Se requieren ≈ ' + hrs(D.fuera) + ' de tiempo extra: con la programación del día el andén termina a las ' + hhmm(D.termina) + '.') + '</div>' +
      '<div class="k"><div><span>Unidades programadas</span><b>' + D.L.length + '</b></div><div><span>Tiempo de andén requerido</span><b>' + hrs(D.req) + '</b></div><div><span>Tiempo disponible</span><b>' + hrs(D.disp) + '</b></div><div><span>Ocupación</span><b>' + Math.round(D.ocup * 100) + ' %</b></div></div>' +
      '<h2>Programación del día y cálculo</h2><table><tr><th>Cita</th><th>Pedido</th><th>Cliente</th><th>Unidad</th><th>Tiempo</th><th>Entra</th><th>Termina</th><th>Fuera de horario</th><th>Por qué</th></tr>' + filas + '</table>' +
      '<p style="font-size:11px;color:#6F6357">Tiempo por unidad: ' + base + ', calculado con ' + U.R + ' cargas reales de los últimos ' + CAP.dias + ' días (registro de Cargadores). Las unidades ya cargadas usan su tiempo real.</p>' +
      '<h2>Capacidad real del andén (evidencia)</h2><div class="k"><div><span>Caben por día</span><b>' + U.capU.toFixed(1) + ' unidades</b></div><div><span>Promedio cargado</span><b>' + U.promU.toFixed(1) + ' / día</b></div><div><span>Ocupación promedio</span><b>' + Math.round(U.ocupProm * 100) + ' %</b></div></div>' +
      '<table><tr><th>Unidad</th><th>Estándar</th><th>Real típico</th><th>Real con holgura</th><th>Cargas medidas</th></tr>' + tipos + '</table>' +
      '<h2>Tiempo extra de los últimos ' + CAP.dias + ' días por causa</h2><p>' + (H.tot / 60).toFixed(1) + ' h fuera de horario en ' + H.nDias + ' de ' + H.diasTot + ' días.</p><table><tr><th>Causa</th><th>Horas</th><th>%</th></tr>' + causas + '</table>' +
      '<div class="firmas"><div>Elaboró · Supervisión de Embarques</div><div>Vo. Bo. · Gerencia Comercial</div><div>Autorizó</div></div>' +
      '<p style="margin-top:20px"><button onclick="print()">🖨 Imprimir / Guardar PDF</button></p></body></html>';
    w.document.open(); w.document.write(html); w.document.close();
  }
  W.renderCapacidad = render;
})(window);
