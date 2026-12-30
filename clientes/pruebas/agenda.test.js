// Prueba del prepedido que levanta el vendedor y de la agenda de cargas: node clientes/pruebas/agenda.test.js
// La base de prueba es estricta como Firebase: rechaza undefined, rutas con caracteres no válidos y rutas encimadas.
const assert = require('assert');
const C = require('../cli-core.js');
const T0 = Date.parse('2026-12-29T15:00:00Z'); let t = T0, n = 0; const tree = {};
const partes = (p) => String(p).split('/').filter(Boolean);
const lee = (p) => { let o = tree; for (const k of partes(p)) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : JSON.parse(JSON.stringify(o)); };
const limpia = (v, r) => { if (v === undefined) throw new Error('undefined en ' + r); if (v && typeof v === 'object') Object.keys(v).forEach((k) => { if (/[.#$[\]/]/.test(k)) throw new Error('llave no válida ' + r + '/' + k); limpia(v[k], r + '/' + k); }); };
const pon = (p, v) => { const a = partes(p); a.forEach((k) => { if (/[.#$[\]]/.test(k)) throw new Error('ruta no válida ' + p); }); let o = tree; for (let i = 0; i < a.length - 1; i++) { if (!o[a[i]] || typeof o[a[i]] !== 'object') o[a[i]] = {}; o = o[a[i]]; } if (v === null) delete o[a[a.length - 1]]; else o[a[a.length - 1]] = JSON.parse(JSON.stringify(v)); };
let core; const cola = [];
async function escribe(cambios) {   // aplica y dispara cliEmbarque como Firebase
  const ids = [...new Set(Object.keys(cambios).map(partes).filter((a) => a[0] === 'embarques').map((a) => a[1]))], antes = ids.map((i) => lee('embarques/' + i));
  Object.keys(cambios).forEach((k) => { limpia(cambios[k], k); pon(k, cambios[k]); });
  ids.forEach((i, x) => cola.push([antes[x], lee('embarques/' + i), i]));
}
async function disparar() { while (cola.length) { const [a, d, i] = cola.shift(); await core.onEmbarque(a, d, i); } }
const db = { get: async (p) => lee(p), set: (p, v) => escribe({ [p]: v }), remove: (p) => escribe({ [p]: null }),
  update: async (b, o) => { const ks = Object.keys(o); ks.forEach((x) => ks.forEach((y) => { if (x !== y && y.startsWith(x + '/')) throw new Error('rutas encimadas ' + x + ' y ' + y); })); const m = {}; ks.forEach((k) => { m[partes(b + '/' + k).join('/')] = o[k]; }); return escribe(m); } };
core = C.create({ db, now: () => (t += 1000), newId: () => 'id' + String(++n).padStart(5, '0'), hashPin: (p) => p });
const st = (u, rol, vk) => { pon('cli/staff/' + u, { nombre: u, rol, vk: vk || '', activo: true }); return (a, b) => core.staff({ u, rol, vk: vk || '', v: 1 }, a, b).then(async (r) => { await disparar(); return r; }); };
const falla = (p, re) => assert.rejects(p, (e) => re.test(e.publico || e.message) || (console.error(e), false));
(async () => {
  pon('skan', { _index: { vendors: ['ARMANDO', 'VICTOR', 'ADMINISTRACION'] }, ARMANDO: { v: 'ARMANDO', updated: 1, rows: [{ n: 'FORRAJES EL SOL S.A. DE C.V.', avg: 300, pm: {} }, { n: 'LA LUNA', avg: 90, pm: {} }] }, VICTOR: { v: 'VICTOR', updated: 1, rows: [{ n: 'EL TORO', avg: 50, pm: {} }] }, ADMINISTRACION: { v: 'ADMINISTRACION', updated: 1, rows: [{ n: 'MOSTRADOR', avg: 5, pm: {} }] } });
  pon('config', { limites: { TORTON: 40, 'TRAILER 30 TON': 50 }, capacidad: { ini: '06:00', fin: '23:00', andenes: 1 } });
  pon('embarques', { r1: { id: 'r1', cliente: 'EL TORO', pedido: '900', tipo: 'TORTON', fechaProg: '2026-12-30', horaProg: '09:00', peso: '15000' }, r2: { id: 'r2', cliente: 'LA LUNA', pedido: '901', tipo: 'TORTON', fechaProg: '2026-12-30', horaProg: '12:00', peso: '9000' }, viejo: { id: 'viejo', cliente: 'X', fechaProg: '2026-01-02' } });
  const V = st('ARMANDO', 'vendedor', 'ARMANDO'), V2 = st('VICTOR', 'vendedor', 'VICTOR'), A = st('VENTAS1', 'admin'), E = st('CITLALI', 'programacion'), G = st('RICARDO', 'gerencia');
  const items = [{ code: '04MAS003', piezas: 400, conFactura: true }, { code: '04MAS001', piezas: 100, conFactura: false }], cita = { fecha: '2026-12-30', hora: '09:00', tipo: 'TORTON' };

  // --- quién puede y a quién
  assert.equal((await V('nuevoDatos')).clientes.length, 2); assert.deepEqual((await A('nuevoDatos')).clientes.map((c) => c.n), ['MOSTRADOR']); assert.equal((await G('nuevoDatos')).clientes.length, 4);
  await falla(E('nuevoDatos'), /permiso/); await falla(V('nuevoCliente', { skanName: 'EL TORO' }), /cartera/); await falla(A('crearPrepedido', { skanName: 'LA LUNA', vk: 'ARMANDO', items, cita }), /cartera/);
  assert.ok((await V('nuevoCliente', { skanName: 'LA LUNA' })).precios.productos.length);
  await falla(V('crearPrepedido', { skanName: 'LA LUNA', items }), /día y la hora/); await falla(V('crearPrepedido', { skanName: 'LA LUNA', items, cita: { fecha: '2026-12-28', hora: '09:00' } }), /ya pasó/); await falla(V('crearPrepedido', { skanName: 'LA LUNA', items: [], cita }), /producto/);

  // --- el cliente ya tiene la app: ve el pedido que le levantó su vendedor
  pon('cli/usuarios/u1', { uid: 'u1', tel: '3310000000', nombre: 'Luis Sol', razonSocial: 'Forrajes El Sol', estado: 'activo', clienteKey: 'FORRAJESELSOLSADECV', skanName: 'FORRAJES EL SOL S.A. DE C.V.', vk: 'ARMANDO' }); pon('cli/ix/clienteUid/FORRAJESELSOLSADECV/u1', 1);
  const cuerpo = { clave: 'abcdefghij12', skanName: 'FORRAJES EL SOL S.A. DE C.V.', items, modalidad: 'entrega', destino: 'Arandas', nota: 'Urge', cita };
  let r = await V('crearPrepedido', cuerpo); const id = r.pedido.id; assert.equal(r.pedido.estado, 'confirmado'); assert.equal(r.pedido.ton, 12.5); assert.equal(r.pedido.entregaLabel, 'Entrega · Arandas');
  assert.ok((await V('crearPrepedido', cuerpo)).repetido, 'reintento no duplica'); assert.equal(Object.keys(lee('cli/pedidos')).length, 1);
  let y = await core.cliente({ uid: 'u1' }, 'yo', {}); assert.equal(y.pedidos[0].id, id); assert.equal(y.pedidos[0].origen, 'vendedor'); assert.ok(!y.pedidos[0].cita, 'horario tentativo no se le promete al cliente'); assert.ok(/levantado por tu vendedor/.test(y.notifs[0].titulo));
  assert.equal(Object.keys(lee('embarques')).length, 3, 'sugerir no toca el Programador');

  // --- agenda: cada quien ve lo suyo
  let ag = await V('agenda', { desde: '2026-12-30', dias: 1 }), d = ag.dias['2026-12-30']; assert.equal(d.length, 3);
  assert.ok(d.find((x) => x.k === 'r1').ajeno && !d.find((x) => x.k === 'r1').cli, 'de otro vendedor solo ve ocupado'); assert.equal(d.find((x) => x.k === 'r2').cli, 'LA LUNA', 'reconoce a su cliente capturado a mano'); assert.equal(d.find((x) => x.k === 'p_' + id).est, 'sugerida');
  ag = await E('agenda', { desde: '2026-12-30', dias: 1 }); assert.ok(ag.dias['2026-12-30'].every((x) => x.cli)); assert.equal(ag.params.limites.TORTON, 40);

  // --- Ventas revisa: ajusta sacos, mueve la hora y pone el número
  let b = await A('bandeja'); assert.equal(b.cont.confirmado, 1); assert.equal(b.avisosNuevos, 1); await A('avisosLeidos'); assert.equal((await A('bandeja')).avisosNuevos, 0);
  await falla(E('citaValidar', { id, cita }), /Ventas/);
  await A('fincar', { id, remision: 'S00500', items: [{ code: '04MAS003', piezas: 440, conFactura: true }, { code: '04MAS001', piezas: 100, conFactura: false }], cita: { fecha: '2026-12-30', hora: '10:00', tipo: 'TORTON' } });
  let p = lee('cli/pedidos/' + id); assert.equal(p.ton, 13.5); assert.equal(p.cita.estado, 'propuesta'); assert.equal(p.cita.hora, '10:00'); assert.equal(lee('cli/erp/salida/' + id).orden.lineas[0].cantidad, 440); assert.equal(lee('cli/agenda/dias/2026-12-30/p_' + id).ton, 13.5);
  assert.equal((await E('bandeja')).cont.citas, 1); assert.equal((await V('bandeja')).avisos[0].t, 'Pedido S00500 por validar en la agenda');
  await falla(V('citaMover', { id, cita }), /Ventas ya acomodó/); await falla(V('citaValidar', { id, cita }), /permiso/); await falla(A('citaValidar', { id, cita }), /permiso/);

  // --- Embarques modifica y valida: nace la unidad
  await E('citaValidar', { id, cita: { fecha: '2026-12-31', hora: '07:30', tipo: 'TORTON' }, anden: '2' });
  const eid = 'pp_' + id; let e = lee('embarques/' + eid); assert.equal(e.pedido, 'S00500'); assert.equal(e.fechaProg, '2026-12-31'); assert.equal(e.horaProg, '07:30'); assert.equal(e.peso, '13500'); assert.equal(e.anden, '2'); assert.equal(e.destino, 'Arandas'); assert.ok(/440 /.test(e.obs) && /Urge/.test(e.obs));
  assert.ok(!lee('cli/agenda/dias/2026-12-30/p_' + id) && !lee('cli/agenda/dias/2026-12-31/p_' + id)); assert.equal(lee('cli/agenda/dias/2026-12-31/' + eid).vk, 'ARMANDO');
  assert.ok(/Carga confirmada/.test((await V('bandeja')).avisos[0].t) && /se había pedido mié 30 dic 10:00/.test((await A('bandeja')).avisos[0].c));
  y = await core.cliente({ uid: 'u1' }, 'yo', {}); assert.equal(y.pedidos[0].cita.hora, '07:30'); assert.ok(/ya tiene horario/.test(y.notifs[0].titulo));
  const nAv = Object.keys(lee('cli/avisos/V_ARMANDO')).length; await disparar(); assert.equal(Object.keys(lee('cli/avisos/V_ARMANDO')).length, nAv, 'no avisa dos veces');

  // --- piden cambio: la unidad no se mueve hasta que Embarques acepte
  await V('citaMover', { id, cita: { fecha: '2026-12-31', hora: '16:00' } }); assert.equal(lee('embarques/' + eid).horaProg, '07:30'); assert.equal((await E('bandeja')).cont.citas, 1); assert.equal(lee('cli/agenda/dias/2026-12-31/p_' + id).est, 'cambio');
  await E('citaValidar', { id, cita: { fecha: '2026-12-31', hora: '07:30', tipo: 'TORTON' } }); assert.ok(/Sin cambio/.test((await V('bandeja')).avisos[0].t)); assert.equal((await E('bandeja')).cont.citas, 0); assert.ok(!lee('cli/agenda/dias/2026-12-31/p_' + id));

  // --- Citlali la mueve directo en el Programador
  await db.update('embarques/' + eid, { fechaProg: '2027-01-02', horaProg: '11:00' }); await disparar();
  p = lee('cli/pedidos/' + id); assert.equal(p.cita.fecha, '2027-01-02'); assert.ok(/Cambio de programa/.test((await V('bandeja')).avisos[0].t)); assert.ok(!lee('cli/agenda/dias/2026-12-31/' + eid)); assert.ok(lee('cli/agenda/dias/2027-01-02/' + eid));
  await A('editarRemision', { id, remision: 'S00501', motivo: 'cambió en Odoo' }); assert.equal(lee('embarques/' + eid).pedido, 'S00501');

  // --- otro pedido en la misma unidad
  let q = (await V('crearPrepedido', { skanName: 'LA LUNA', items: [{ code: '04MAS003', piezas: 40 }], modalidad: 'recoge', cita: { fecha: '2027-01-02', hora: '11:00' } })).pedido.id; await A('fincar', { id: q, remision: 'S00502' });
  assert.equal(lee('cli/pedidos/' + q).cita.estado, 'propuesta'); await E('citaValidar', { id: q, juntar: eid }); e = lee('embarques/' + eid); assert.equal(e.pedido, 'S00501, S00502'); assert.equal(e.peso, '14500'); assert.ok(/LA LUNA/.test(e.cliente));

  // --- se cancela la unidad: los dos pedidos vuelven a la cola
  await db.update('embarques/' + eid, { cancelado: true }); await disparar(); assert.equal((await E('bandeja')).cont.citas, 2); assert.ok(!lee('cli/pedidos/' + q).cita.emb);
  await E('citaValidar', { id, cita: { fecha: '2027-01-02', hora: '13:00', tipo: 'TORTON' } }); e = lee('embarques/' + eid); assert.ok(!e.cancelado); assert.equal(e.pedido, 'S00501');

  // --- como siempre: Embarques captura a mano con el número y se liga sola; Cargadores finaliza
  await db.set('embarques/r9', { id: 'r9', cliente: 'LA LUNA', pedido: '502', tipo: 'TORTON', fechaProg: '2027-01-03', horaProg: '08:00' }); await disparar(); p = lee('cli/pedidos/' + q); assert.equal(p.cita.emb, 'r9'); assert.equal(p.cita.estado, 'validada');
  await db.update('embarques/' + eid, { despachado: true, finCarga: '13:50', horaSalida: '13:55', lotes: [{ prod: 'SILVER KAN 18% 25 KGS', lote: 'L1', sacos: 440 }] }); await disparar(); assert.equal(lee('cli/pedidos/' + id).estado, 'liberado'); assert.equal(lee('cli/pedidos/' + q).estado, 'fincado'); assert.ok(/Salió S00501/.test((await V('bandeja')).avisos[0].t));

  // --- cancelar, cliente nuevo y cliente que activa su app después
  let z = (await V('crearPrepedido', { skanName: 'Tienda Nueva', nuevo: true, items: [{ code: '04MAS003', piezas: 10 }], cita })).pedido; assert.ok(z.clienteNuevo); await V('rechazar', { id: z.id, motivo: 'me equivoqué' }); assert.ok(!lee('cli/agenda/dias/2026-12-30/p_' + z.id)); await falla(V('rechazar', { id: q, motivo: 'no va' }), /Administración/);
  await falla(V2('citaMover', { id: q, cita }), /no encontrado/i);
  pon('cli/usuarios/u2', { uid: 'u2', tel: '3320000000', nombre: 'Ana Luna', razonSocial: 'La Luna', estado: 'pendiente' }); await G('vincular', { uid: 'u2', skanName: 'LA LUNA', vk: 'ARMANDO' }); y = await core.cliente({ uid: 'u2' }, 'yo', {}); assert.equal(y.pedidos.length, 1); assert.equal(y.pedidos[0].id, q);
  // el prepedido del cliente sigue igual; al confirmar, su vendedor puede sugerir horario
  const c1 = (await core.cliente({ uid: 'u2' }, 'prepedido', { items: [{ code: '04MAS003', piezas: 5 }] })).pedido.id; await V('confirmar', { id: c1, cita: { fecha: '2026-12-30', hora: '15:00' } }); assert.equal(lee('cli/pedidos/' + c1).cita.estado, 'sugerida');
  await db.remove('embarques/r9'); await disparar(); assert.ok(!lee('cli/pedidos/' + q).cita.emb, 'borrar la unidad regresa el pedido');

  // --- modo ERP: el pedido va a Odoo hasta que Ventas lo aprueba
  core = C.create({ db, now: () => (t += 1000), newId: () => 'e' + String(++n).padStart(5, '0'), hashPin: (x) => x, odooAuto: true, extraEmbarque: (p) => ({ origenErp: 'pedido', sacos: String(p.items[0].piezas) }) });
  pon('cli/catalogo/ELNUEVO', { n: 'EL NUEVO.', v: 'Armando', l: [] }); assert.ok((await V('nuevoDatos')).clientes.some((c) => c.n === 'EL NUEVO'));
  const w = (await V('crearPrepedido', { skanName: 'EL NUEVO', items: [{ code: '04MAS003', piezas: 20 }], cita: { fecha: '2027-01-04', hora: '09:00', tipo: 'TORTON' } })).pedido; assert.ok(!w.clienteNuevo);
  const pend = async () => (await core.erp('pendientes')).ordenes.map((o) => o.id); assert.ok(!(await pend()).includes(w.id), 'el vendedor autoriza pero todavía no va a Odoo');
  await falla(V('aprobar', { id: w.id }), /permiso/); assert.ok((await A('bandeja')).odooAuto); await A('aprobar', { id: w.id, items: [{ code: '04MAS003', piezas: 30 }], cita: { fecha: '2027-01-04', hora: '10:00', tipo: 'TORTON' } });
  assert.ok((await pend()).includes(w.id)); const od = await core.erp('orden', { id: w.id }); assert.equal(od.orden.lineas[0].cantidad, 30); assert.equal(od.orden.cita.hora, '10:00');
  await core.erp('capturado', { id: w.id, ref: 'S00900' }); assert.ok(!(await pend()).includes(w.id)); assert.equal(lee('cli/pedidos/' + w.id).cita.por, 'VENTAS1');
  await falla(E('citaValidar', { id: w.id, cita: { fecha: '2027-01-04', hora: '10:00' } }), /andén/); await E('citaValidar', { id: w.id, cita: { fecha: '2027-01-04', hora: '10:00' }, anden: '1' }); assert.equal(lee('embarques/pp_' + w.id).origenErp, 'pedido'); assert.equal(lee('embarques/pp_' + w.id).sacos, '30');
  console.log('AGENDA OK');
})().catch((e) => { console.error('FALLÓ', e); process.exit(1); });
