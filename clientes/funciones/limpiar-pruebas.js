/* Limpieza de pruebas de la App Clientes · arrancar en 0.
   Se corre UNA vez en Cloud Shell, dentro de la carpeta functions:
     node limpiar-pruebas.js            → solo muestra lo que se borraría (no toca nada)
     node limpiar-pruebas.js --borrar   → guarda un respaldo en un archivo y borra
   Borra solo lo transaccional de /cli: cuentas de clientes, prepedidos, avisos, mensajes,
   bandeja de Odoo, folios, índices y contadores. NO toca la configuración: accesos del
   personal, fletes, listas de precios, catálogo, precio por cliente, productos disponibles,
   ajustes ni la bitácora. Tampoco toca embarques, ventas ni ninguna otra app. */
const admin = require('firebase-admin');
const fs = require('fs');
admin.initializeApp({ databaseURL: 'https://embarques-mascotas-default-rtdb.firebaseio.com' });
const db = admin.database();
const BORRAR = ['usuarios', 'pedidos', 'notifs', 'mensajes', 'erp', 'seq', 'rl', 'ix', '_ids'];
const CONSERVA = ['staff', 'fletes', 'precios', 'catalogo', 'clientes', 'disponibilidad', 'config', 'vendTel', 'audit'];
(async () => {
  const cli = (await db.ref('cli').get()).val() || {};
  const n = (x) => (x && typeof x === 'object') ? Object.keys(x).length : (x == null ? 0 : 1);
  console.log('\n=== Se borraría ===');
  BORRAR.forEach((k) => console.log('  ' + k.padEnd(10) + n(cli[k])));
  console.log('\n  Prepedidos:');
  Object.values(cli.pedidos || {}).forEach((p) => console.log('   - ' + (p.folio || '') + ' · ' + (p.skanName || p.razonSocial || '') + ' · ' + (p.estado || '')));
  console.log('\n  Cuentas de clientes:');
  Object.values(cli.usuarios || {}).forEach((u) => console.log('   - ' + (u.razonSocial || u.nombre || '(sin nombre)') + ' · ' + (u.estado || '')));
  console.log('\n=== Se conserva ===');
  CONSERVA.forEach((k) => console.log('  ' + k.padEnd(14) + n(cli[k])));
  const otros = Object.keys(cli).filter((k) => !BORRAR.includes(k) && !CONSERVA.includes(k));
  if (otros.length) console.log('  (otros, se conservan: ' + otros.join(', ') + ')');
  if (!process.argv.includes('--borrar')) { console.log('\nNo se borró nada. Si la lista es correcta corre:  node limpiar-pruebas.js --borrar\n'); process.exit(0); }
  const f = 'cli-respaldo-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
  fs.writeFileSync(f, JSON.stringify(cli));
  console.log('\nRespaldo completo guardado en ' + f);
  const m = {}; BORRAR.forEach((k) => { m[k] = null; });
  m['audit/' + db.ref('cli/_x').push().key] = { ts: Date.now(), quien: 'MAESTRO', accion: 'limpiezaPruebas', det: { borrado: BORRAR, respaldo: f } };
  await db.ref('cli').update(m);
  console.log('Listo: la App Clientes arranca en 0 (folios desde 0001).\n');
  process.exit(0);
})().catch((e) => { console.error('Error:', e.message); process.exit(1); });
