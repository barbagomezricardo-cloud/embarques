/* Reporte de Pareto para Dirección — genera un HTML autónomo (datos + gráficas + filtros)
   a partir de las ventas cargadas en el tablero. Se descarga y se abre en otra pestaña. */
(function (W) {
  'use strict';
  // ---------- código que corre DENTRO del reporte ----------
  function app(DATA) {
    var MES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    var $ = function (id) { return document.getElementById(id); };
    var ent = function (x) { return Math.round(x).toLocaleString('es-MX'); };
    var pc = function (x, d) { return (x).toFixed(d == null ? 1 : d) + ' %'; };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var ST = { per: DATA.per || 'mes', m: DATA.m, corte: DATA.corte || 80, est: '', vend: '', q: '', clase: '', orden: 'q' };
    var COLA = '#C8102E', COLB = '#E8A33D', COLC = '#B9AFA4';
    // controles
    $('f-mes').innerHTML = DATA.meses.map(function (x) { return '<option value="' + x + '">' + MES[x] + ' ' + DATA.cy + '</option>'; }).join('');
    $('f-mes').value = ST.m; $('f-per').value = ST.per; $('f-corte').value = ST.corte;
    $('f-per').options[2].text = 'Año ' + DATA.py + ' completo';
    var ests = {}, vends = {}; DATA.rows.forEach(function (r) { ests[r.e] = 1; vends[r.v || 'SIN VENDEDOR'] = 1; });
    $('f-est').innerHTML = '<option value="">Todos los estados</option>' + Object.keys(ests).sort().map(function (e) { return '<option>' + esc(e) + '</option>'; }).join('');
    $('f-vend').innerHTML = '<option value="">Todos los vendedores</option>' + Object.keys(vends).sort().map(function (e) { return '<option>' + esc(e) + '</option>'; }).join('');
    ['f-per', 'f-mes', 'f-corte', 'f-est', 'f-vend', 'f-clase'].forEach(function (id) { $(id).addEventListener('change', function () { leer(); pintar(); }); });
    $('f-q').addEventListener('input', function () { ST.q = this.value; tabla(); });
    $('btn-print').addEventListener('click', function () { window.print(); });
    function leer() { ST.per = $('f-per').value; ST.m = +$('f-mes').value; ST.corte = +$('f-corte').value; ST.est = $('f-est').value; ST.vend = $('f-vend').value; ST.clase = $('f-clase').value; }
    function mesesDe() { return ST.per === 'mes' ? [ST.m] : ST.per === 'ytd' ? Array.from({ length: ST.m }, function (_, i) { return i + 1; }) : null; }
    function suma(arr, ms) { var q = 0; if (ms) ms.forEach(function (k) { q += +arr[k - 1] || 0; }); else for (var k = 0; k < 12; k++) q += +arr[k] || 0; return q; }
    var L = [], T = 0, nA = 0;
    function calc() {
      var ms = mesesDe();
      L = DATA.rows.map(function (r) {
        var q = ms ? suma(r.c, ms) : suma(r.p, null), ant = ms ? suma(r.p, ms) : null;
        return { n: r.n, e: r.e, v: r.v || 'SIN VENDEDOR', l: r.l, q: q, ant: ant };
      }).filter(function (x) { return x.q > 0 && (!ST.est || x.e === ST.est) && (!ST.vend || x.v === ST.vend); })
        .sort(function (a, b) { return b.q - a.q; });
      T = L.reduce(function (a, x) { return a + x.q; }, 0); var acc = 0; nA = 0;
      L.forEach(function (x, i) { var antes = acc; acc += x.q; x.i = i + 1; x.p = T ? x.q / T * 100 : 0; x.a = T ? acc / T * 100 : 0; x.cl = antes < T * ST.corte / 100 ? 'A' : antes < T * 0.95 ? 'B' : 'C'; if (x.cl === 'A') nA = i + 1; });
    }
    function perTxt() { return ST.per === 'mes' ? MES[ST.m] + ' ' + DATA.cy : ST.per === 'ytd' ? 'Enero – ' + MES[ST.m] + ' ' + DATA.cy : 'Año ' + DATA.py + ' completo'; }
    function pintar() {
      $('f-mes').disabled = ST.per === 'py';
      calc();
      $('periodo').textContent = perTxt() + (ST.est ? ' · ' + ST.est : '') + (ST.vend ? ' · ' + ST.vend : '');
      $('corteTxt').textContent = ST.corte;
      if (!T) { $('kpis').innerHTML = '<div class="vacio">Sin venta en el periodo / filtro elegido.</div>'; ['g-pareto', 'g-est', 't-est', 't-vend', 'tbody'].forEach(function (id) { $(id).innerHTML = ''; }); return; }
      var qA = L.slice(0, nA).reduce(function (a, x) { return a + x.q; }, 0);
      var top10 = L.slice(0, 10).reduce(function (a, x) { return a + x.q; }, 0);
      var antT = L.reduce(function (a, x) { return a + (x.ant || 0); }, 0), hayAnt = ST.per !== 'py';
      $('kpis').innerHTML =
        k('Clientes que hacen el ' + ST.corte + ' %', '<b>' + nA + '</b> <small>de ' + L.length + '</small>', 'hero') +
        k('% de la cartera activa', pc(nA / L.length * 100), '') +
        k('Sacos de esos clientes', ent(qA), '') +
        k('Sacos del periodo', ent(T), '') +
        k('Concentración Top 10', pc(top10 / T * 100), '') +
        (hayAnt ? k('vs mismo periodo ' + DATA.py, (antT ? ((T / antT - 1) * 100 >= 0 ? '+' : '') + pc((T / antT - 1) * 100) : '—'), antT && T < antT ? 'neg' : 'pos') : '');
      $('lectura').innerHTML = 'El <b>' + pc(nA / L.length * 100, 0) + '</b> de los clientes activos (<b>' + nA + '</b> de ' + L.length + ') concentra el <b>' + ST.corte + ' %</b> del volumen. ' +
        'El cliente #1, <b>' + esc(L[0].n) + '</b>, representa el <b>' + pc(L[0].p) + '</b>' + (L.length >= 10 ? ' y los 10 primeros el <b>' + pc(top10 / T * 100) + '</b>.' : '.');
      gPareto(); porGrupo('e', 't-est', 'Estado', true); porGrupo('v', 't-vend', 'Vendedor', false); tabla();
    }
    function k(t, v, cls) { return '<div class="kpi ' + cls + '"><span>' + t + '</span><div class="v">' + v + '</div></div>'; }
    function gPareto() {
      var N = Math.min(L.length, Math.max(nA + 8, 30)), W0 = 1000, H = 300, pl = 54, pr = 46, pt = 16, pb = 92, w = W0 - pl - pr, h = H - pt - pb, bw = w / N, mx = L[0].q;
      var s = '<svg viewBox="0 0 ' + W0 + ' ' + H + '" class="svg">';
      for (var g = 0; g <= 4; g++) { var y = pt + h - h * g / 4; s += '<line x1="' + pl + '" x2="' + (W0 - pr) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" class="ax" text-anchor="end">' + ent(mx * g / 4) + '</text><text x="' + (W0 - pr + 6) + '" y="' + (y + 4) + '" class="ax">' + (g * 25) + '%</text>'; }
      var yc = pt + h - h * ST.corte / 100; s += '<line x1="' + pl + '" x2="' + (W0 - pr) + '" y1="' + yc + '" y2="' + yc + '" class="corte"/><text x="' + (W0 - pr - 4) + '" y="' + (yc - 5) + '" text-anchor="end" class="corteT">' + ST.corte + ' %</text>';
      var pts = [];
      for (var i = 0; i < N; i++) {
        var x = L[i], bh = x.q / mx * h, bx = pl + i * bw;
        s += '<rect x="' + (bx + bw * 0.12) + '" y="' + (pt + h - bh) + '" width="' + (bw * 0.76) + '" height="' + bh + '" rx="2" fill="' + (x.cl === 'A' ? COLA : x.cl === 'B' ? COLB : COLC) + '"><title>#' + x.i + ' ' + esc(x.n) + '\n' + ent(x.q) + ' sacos · ' + pc(x.p) + ' · acumulado ' + pc(x.a) + '</title></rect>';
        s += '<text transform="translate(' + (bx + bw / 2 + 3) + ',' + (pt + h + 8) + ') rotate(-55)" text-anchor="end" class="lbl">' + esc(x.n.length > 18 ? x.n.slice(0, 17) + '…' : x.n) + '</text>';
        pts.push((bx + bw / 2) + ',' + (pt + h - h * x.a / 100));
      }
      s += '<polyline points="' + pts.join(' ') + '" class="cum"/>';
      pts.forEach(function (p, i) { var c = p.split(','); s += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="2.6" class="cumP"><title>Acumulado ' + pc(L[i].a) + '</title></circle>'; });
      if (nA && nA <= N) { var xa = pl + nA * bw; s += '<line x1="' + xa + '" x2="' + xa + '" y1="' + pt + '" y2="' + (pt + h) + '" class="corteV"/>'; }
      s += '</svg>';
      $('g-pareto').innerHTML = s + (L.length > N ? '<div class="nota">Se grafican los primeros ' + N + ' de ' + L.length + ' clientes; el resto aparece en el listado.</div>' : '');
    }
    function porGrupo(campo, id, titulo, grafica) {
      var G = {}; L.forEach(function (x) { var o = G[x[campo]] = G[x[campo]] || { k: x[campo], n: 0, a: 0, q: 0, qa: 0, top: x }; o.n++; o.q += x.q; if (x.cl === 'A') { o.a++; o.qa += x.q; } });
      var arr = Object.keys(G).map(function (k) { return G[k]; }).sort(function (a, b) { return b.q - a.q; }), mx = arr[0].q;
      var h = '<table class="tg"><thead><tr><th>' + titulo + '</th><th class="r">Clientes</th><th class="r">En el ' + ST.corte + ' %</th><th class="r">Sacos</th><th class="r">% del total</th><th style="width:28%"></th><th>Cliente principal</th></tr></thead><tbody>' +
        arr.map(function (o) { return '<tr data-' + campo + '="' + esc(o.k) + '" class="clic"><td><b>' + esc(o.k) + '</b></td><td class="r">' + o.n + '</td><td class="r"><b>' + o.a + '</b></td><td class="r">' + ent(o.q) + '</td><td class="r">' + pc(o.q / T * 100) + '</td><td><div class="bar"><i style="width:' + (o.q / mx * 100) + '%"></i><i class="a" style="width:' + (o.qa / mx * 100) + '%"></i></div></td><td class="peq">' + esc(o.top.n) + '</td></tr>'; }).join('') + '</tbody></table>';
      $(id).innerHTML = h;
      if (grafica) {
        var top = arr.slice(0, 8), resto = arr.slice(8).reduce(function (a, o) { return a + o.q; }, 0), pal = ['#C8102E', '#1F4E8C', '#E8A33D', '#1D7A45', '#7A3E9D', '#0E8C8C', '#B5651D', '#5A4E42', '#C9BFB4'];
        if (resto) top = top.concat([{ k: 'Otros (' + (arr.length - 8) + ')', q: resto }]);
        var a0 = -Math.PI / 2, s = '<svg viewBox="0 0 220 220" class="donut">';
        top.forEach(function (o, i) { var a1 = a0 + o.q / T * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, r = 100, ri = 58, c = function (a, rr) { return (110 + rr * Math.cos(a)).toFixed(2) + ',' + (110 + rr * Math.sin(a)).toFixed(2); };
          if (top.length === 1) { s += '<circle cx="110" cy="110" r="79" fill="none" stroke="' + pal[0] + '" stroke-width="42"/>'; return; }
          s += '<path d="M' + c(a0, r) + ' A' + r + ',' + r + ' 0 ' + big + ' 1 ' + c(a1, r) + ' L' + c(a1, ri) + ' A' + ri + ',' + ri + ' 0 ' + big + ' 0 ' + c(a0, ri) + 'Z" fill="' + pal[i] + '"><title>' + esc(o.k) + ' · ' + ent(o.q) + ' sacos · ' + pc(o.q / T * 100) + '</title></path>'; a0 = a1; });
        s += '<text x="110" y="106" text-anchor="middle" class="dT">' + arr.length + '</text><text x="110" y="126" text-anchor="middle" class="dS">estados</text></svg>';
        $('g-est').innerHTML = s + '<div class="ley">' + top.map(function (o, i) { return '<div><i style="background:' + pal[i] + '"></i>' + esc(o.k) + ' <b>' + pc(o.q / T * 100) + '</b></div>'; }).join('') + '</div>';
      }
      Array.prototype.forEach.call($(id).querySelectorAll('tr.clic'), function (tr) {
        tr.addEventListener('click', function () { if (campo === 'e') $('f-est').value = ST.est === tr.dataset.e ? '' : tr.dataset.e; else $('f-vend').value = ST.vend === tr.dataset.v ? '' : tr.dataset.v; leer(); pintar(); });
      });
    }
    function tabla() {
      var q = ST.q.trim().toUpperCase(), hayAnt = ST.per !== 'py';
      var R = L.filter(function (x) { return (!q || x.n.toUpperCase().indexOf(q) >= 0) && (!ST.clase || x.cl === ST.clase); });
      $('thAnt').style.display = hayAnt ? '' : 'none';
      $('tbody').innerHTML = R.map(function (x) {
        var d = hayAnt ? (x.ant ? (x.q / x.ant - 1) * 100 : null) : null;
        return '<tr class="c' + x.cl + (x.i === nA + 1 ? ' linea' : '') + '"><td class="r">' + x.i + '</td><td><span class="cl cl' + x.cl + '">' + x.cl + '</span></td><td><b>' + esc(x.n) + '</b></td><td>' + esc(x.e) + '</td><td>' + esc(x.v) + '</td><td>' + esc(x.l || '—') + '</td><td class="r"><b>' + ent(x.q) + '</b></td><td class="r">' + pc(x.p) + '</td><td class="r">' + pc(x.a) + '</td>' +
          (hayAnt ? '<td class="r ' + (d == null ? '' : d < 0 ? 'neg' : 'pos') + '">' + (d == null ? (x.ant === 0 ? 'nuevo' : '—') : (d >= 0 ? '+' : '') + pc(d, 0)) + '</td>' : '') +
          '<td><div class="bar sm"><i class="a" style="width:' + (x.q / L[0].q * 100) + '%;background:' + (x.cl === 'A' ? COLA : x.cl === 'B' ? COLB : COLC) + '"></i></div></td></tr>';
      }).join('');
      $('cuenta').textContent = R.length + ' clientes';
    }
    pintar();
  }
  // ---------- estilos y estructura del reporte ----------
  var CSS = [
    ':root{--rojo:#C8102E;--tinta:#241B12;--t2:#6F6357;--linea:#EADFD3;--fondo:#F7F2EC;--panel:#fff}',
    '*{box-sizing:border-box}body{margin:0;background:var(--fondo);color:var(--tinta);font:14px/1.45 "Public Sans",system-ui,sans-serif}',
    'header{background:linear-gradient(120deg,#8E0B20,#C8102E 60%,#E23A3A);color:#fff;padding:22px 32px;display:flex;align-items:center;gap:20px}',
    'header img{height:54px;background:#fff;border-radius:12px;padding:6px}header h1{margin:0;font:900 1.6rem Archivo,sans-serif;letter-spacing:-.01em}header p{margin:2px 0 0;opacity:.9}',
    'header .der{margin-left:auto;text-align:right;font-size:.8rem;opacity:.9}',
    'main{max-width:1280px;margin:0 auto;padding:18px 24px 50px;display:grid;gap:16px}',
    '.filtros{display:flex;flex-wrap:wrap;gap:10px;align-items:end;background:var(--panel);border:1px solid var(--linea);border-radius:14px;padding:12px 14px;position:sticky;top:0;z-index:5;box-shadow:0 4px 14px rgba(0,0,0,.05)}',
    '.filtros label{display:grid;gap:2px;font-size:.7rem;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.04em}',
    'select,input{font:600 .88rem "Public Sans",sans-serif;padding:7px 9px;border:1px solid var(--linea);border-radius:9px;background:#fff;color:var(--tinta)}',
    'button{font:700 .85rem "Public Sans";padding:8px 14px;border-radius:9px;border:1px solid var(--rojo);background:var(--rojo);color:#fff;cursor:pointer;margin-left:auto}',
    '.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}',
    '.kpi{background:var(--panel);border:1px solid var(--linea);border-radius:14px;padding:12px 14px}.kpi span{font-size:.72rem;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.04em}',
    '.kpi .v{font:800 1.55rem Archivo,sans-serif;margin-top:2px}.kpi.hero{background:var(--rojo);color:#fff;border-color:var(--rojo)}.kpi.hero span{color:#fff;opacity:.85}.kpi.hero small{font-size:.9rem;opacity:.85}',
    '.kpi.pos .v{color:#1D7A45}.kpi.neg .v{color:#A80810}',
    '.card{background:var(--panel);border:1px solid var(--linea);border-radius:14px;padding:14px 16px}.card h2{margin:0 0 8px;font:800 1.05rem Archivo,sans-serif}.card h2 small{font:500 .78rem "Public Sans";color:var(--t2);margin-left:6px}',
    '.lectura{background:#FFF6E8;border:1px solid #F1D9A8;border-radius:12px;padding:10px 14px;font-size:.95rem}',
    '.svg{width:100%;height:auto}.grid{stroke:#EEE6DC}.ax{font-size:10px;fill:#8A7E72}.lbl{font-size:9.5px;fill:#5A4E42}.cum{fill:none;stroke:#241B12;stroke-width:2}.cumP{fill:#241B12}',
    '.corte{stroke:var(--rojo);stroke-dasharray:6 4;stroke-width:1.5}.corteT{font-size:11px;font-weight:800;fill:var(--rojo)}.corteV{stroke:#241B12;stroke-dasharray:3 3}',
    '.ley2{display:flex;gap:16px;font-size:.78rem;color:var(--t2);margin-top:4px;flex-wrap:wrap}.ley2 i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}',
    '.dos{display:grid;grid-template-columns:260px 1fr;gap:16px;align-items:start}@media(max-width:900px){.dos{grid-template-columns:1fr}}',
    '.donut{width:220px}.dT{font:900 30px Archivo}.dS{font-size:12px;fill:#6F6357}.ley{display:grid;gap:3px;font-size:.78rem;margin-top:6px}.ley i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}',
    'table{width:100%;border-collapse:collapse;font-size:.84rem}th{position:sticky;top:0;background:#FBF7F2;text-align:left;font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;color:var(--t2);padding:7px 8px;border-bottom:2px solid var(--linea)}',
    'td{padding:6px 8px;border-bottom:1px solid #F2EAE0}.r{text-align:right}.peq{font-size:.75rem;color:var(--t2)}tr.clic{cursor:pointer}tr.clic:hover td{background:#FFF4F4}',
    '.bar{height:10px;background:#F1EAE2;border-radius:6px;position:relative;overflow:hidden}.bar i{position:absolute;left:0;top:0;bottom:0;background:#D9CFC4;border-radius:6px}.bar i.a{background:var(--rojo)}.bar.sm{height:7px;min-width:90px}',
    '.cl{display:inline-block;width:22px;text-align:center;border-radius:6px;font-weight:800;font-size:.75rem;color:#fff}.clA{background:#C8102E}.clB{background:#E8A33D}.clC{background:#B9AFA4}',
    'tr.cC td{color:#8A7E72}tr.linea td{border-top:3px solid var(--rojo)}.pos{color:#1D7A45;font-weight:700}.neg{color:#A80810;font-weight:700}',
    '.lista{max-height:640px;overflow:auto;border:1px solid var(--linea);border-radius:10px}.nota{font-size:.75rem;color:var(--t2);margin-top:4px}.vacio{padding:20px;color:var(--t2)}',
    'footer{text-align:center;font-size:.72rem;color:var(--t2);padding:10px}',
    '@media print{.filtros button,#f-q{display:none}.filtros{position:static;box-shadow:none}body{background:#fff}.lista{max-height:none;overflow:visible}.card,.kpi{break-inside:avoid}header{-webkit-print-color-adjust:exact;print-color-adjust:exact}.kpi.hero,.cl,.bar i{-webkit-print-color-adjust:exact;print-color-adjust:exact}}'
  ].join('\n');
  function html(D, logo) {
    var j = JSON.stringify(D).replace(/</g, '\\u003c');
    return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pareto de clientes · 19 Hermanos Pet Food</title>' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@700;800;900&family=Public+Sans:wght@400;600;700&display=swap"><style>' + CSS + '</style></head><body>' +
      '<header>' + (logo ? '<img src="' + logo + '" alt="">' : '') + '<div><h1>Pareto de clientes</h1><p>¿Qué clientes hacen el <b id="corteTxt"></b> % del volumen? · <span id="periodo"></span></p></div><div class="der">Gerencia Comercial · División Pet Food<br>Generado ' + D.gen + '</div></header><main>' +
      '<div class="filtros"><label>Periodo<select id="f-per"><option value="mes">Un mes</option><option value="ytd">Acumulado del año</option><option value="py">Año anterior</option></select></label>' +
      '<label>Mes / hasta<select id="f-mes"></select></label><label>Corte<select id="f-corte"><option value="70">70 %</option><option value="80">80 %</option><option value="90">90 %</option></select></label>' +
      '<label>Estado<select id="f-est"></select></label><label>Vendedor<select id="f-vend"></select></label><button id="btn-print" type="button">🖨 Imprimir / PDF</button></div>' +
      '<div class="kpis" id="kpis"></div><div class="lectura" id="lectura"></div>' +
      '<div class="card"><h2>Curva de Pareto <small>barras = sacos por cliente · línea = % acumulado</small></h2><div id="g-pareto"></div>' +
      '<div class="ley2"><span><i style="background:#C8102E"></i>A · hacen el corte</span><span><i style="background:#E8A33D"></i>B · hasta 95 %</span><span><i style="background:#B9AFA4"></i>C · cola</span></div></div>' +
      '<div class="card"><h2>Por estado <small>toca un renglón para filtrar</small></h2><div class="dos"><div id="g-est"></div><div id="t-est"></div></div></div>' +
      '<div class="card"><h2>Por vendedor <small>rojo = sacos de sus clientes A</small></h2><div id="t-vend"></div></div>' +
      '<div class="card"><h2>Listado de clientes <small id="cuenta"></small></h2><div class="filtros" style="position:static;box-shadow:none;margin-bottom:8px"><label>Buscar<input id="f-q" placeholder="Nombre del cliente"></label><label>Clase<select id="f-clase"><option value="">A, B y C</option><option value="A">Solo A</option><option value="B">Solo B</option><option value="C">Solo C</option></select></label></div>' +
      '<div class="lista"><table><thead><tr><th class="r">#</th><th>Clase</th><th>Cliente</th><th>Estado</th><th>Vendedor</th><th>Nivel</th><th class="r">Sacos</th><th class="r">% total</th><th class="r">Acumulado</th><th class="r" id="thAnt">vs año ant.</th><th></th></tr></thead><tbody id="tbody"></tbody></table></div></div>' +
      '<footer>Sacos de venta facturados (sin promociones) · fuente: reporte de ventas Odoo cargado en el tablero 04MAS</footer></main>' +
      '<script>(' + app.toString() + ')(' + j + ');<\/script></body></html>';
  }
  function logoData(cb) {
    try {
      fetch('clientes/img/logo-19h.png').then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
        if (!b) return cb('');
        var fr = new FileReader(); fr.onload = function () { cb(fr.result); }; fr.onerror = function () { cb(''); }; fr.readAsDataURL(b);
      }).catch(function () { cb(''); });
    } catch (e) { cb(''); }
  }
  W.ParetoReporte = function (D) {
    var win = null; try { win = window.open('', '_blank'); } catch (e) { }
    logoData(function (logo) {
      var h = html(D, logo), url = URL.createObjectURL(new Blob([h], { type: 'text/html;charset=utf-8' }));
      var a = document.createElement('a'); a.href = url; a.download = 'Pareto_clientes_' + D.fname + '.html'; document.body.appendChild(a); a.click(); a.remove();
      if (win) win.location.href = url;
    });
  };
  W.__paretoHTML = html;
})(window);
