// Descargar los datos en un CSV y subirlo en otra aplicación: va lo elegido, completo, y nada más.
// Esta prueba es igual en Performance Lab y en VBT Perfil, como el código que comprueba
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp } = require('./cargar-app');

const fila = (load, v) => ({ load: String(load), v: String(v).replace('.', ','), vm: '', p: '', rom: '', inc: true });
const prueba = (id, date, mas = {}) => ({ id, date, exId: 'sq_prof', exName: 'Sentadilla profunda con pausa (Smith)', mvt: 0.3, vtype: 'VMP', method: 'LV', notes: 'nota de ' + id, peso: null, bwDay: true, saved: 1700000000000, rows: [fila(60, 1), fila(100, 0.5)], ...mas });
const peso = (id, d, kg) => ({ id, d, kg, at: 1700000000000 });
const datos = () => ({ teams: ['Sub-18', 'Senior'], athletes: [
  { id: 'a', name: 'Ana', nac: '2001-05-09', sexo: 'M', dep: 'Judo', nota: 'Nota de Ana', teams: ['Sub-18', 'Senior'], peso: 63, updated: 5,
    pesos: [peso('base', '2026-01-02', 60), peso('m2026-03-01', '2026-03-01', 62), peso('m2026-06-01', '2026-06-01', 63)], tests: [prueba('t1', '2026-01-10'), prueba('t2', '2026-03-10'), prueba('t3', '')] },
  { id: 'b', name: 'Bea', teams: ['Senior'], peso: 70, updated: 5, tests: [prueba('t4', '2026-02-10')] },
  { id: 'c', name: 'Carla', teams: [], updated: 5, tests: [] }] });
const pasar = (app, txt, map) => app.mergeCopy(app.csvMap(app.readCsv(txt), map));
const llega = (txt, estado) => { const otra = nuevaApp(estado); pasar(otra, txt); return otra.estado(); };
const de = (app, ...ids) => app.estado().athletes.filter(a => ids.includes(a.id));

test('sin filtros llega todo a una aplicación vacía, también quien no tiene pruebas', () => {
  const app = nuevaApp(datos()), txt = app.shText(app.estado().athletes, { notes: true }), otra = nuevaApp();
  assert.ok(app.isCsv(txt));
  assert.equal(app.readCsv(txt).bad, 0);
  pasar(otra, txt);
  const { athletes, teams } = otra.estado(), [a, b, c] = athletes, d = datos().athletes;
  assert.deepEqual(athletes.map(x => x.name), ['Ana', 'Bea', 'Carla']);
  assert.deepEqual(new Set(teams), new Set(['Sub-18', 'Senior']));
  for (const k of ['id', 'nac', 'sexo', 'dep', 'nota', 'teams', 'peso', 'pesos']) assert.deepEqual(a[k], d[0][k], k);
  assert.deepEqual(a.tests.map(t => [t.id, t.date, t.notes, t.rows]), [...d[0].tests].map(t => [t.id, t.date, t.notes, t.rows]).sort((x, y) => (a.tests.findIndex(t => t.id === x[0])) - (a.tests.findIndex(t => t.id === y[0]))));
  assert.equal(b.peso, 70);
  assert.deepEqual(c.tests, []);
  const otraVez = pasar(otra, txt).c;
  assert.deepEqual([otraVez.ath, otraVez.add, otraVez.upd, otraVez.same], [0, 0, 0, 4]);
  assert.equal(otra.estado().athletes[0].pesos.length, 3);
});

test('las fechas dejan fuera lo demás, pero el último peso va siempre con su fecha', () => {
  const app = nuevaApp(datos()), [a] = llega(app.shText(de(app, 'a'), { d1: '2026-02-01', d2: '2026-03-31' })).athletes;
  assert.deepEqual(a.tests.map(t => t.id), ['t2']);
  assert.deepEqual(a.pesos.map(p => [p.d, p.kg]), [['2026-03-01', 62], ['2026-06-01', 63]]);
  assert.equal(a.peso, 63);
  assert.deepEqual(app.shOf(de(app, 'a')[0], '2026-01-10', '2026-01-10').tests.map(t => t.id), ['t1']); // los dos días cuentan
});

test('si el último peso es el de una prueba que no va, llega igual', () => {
  const d = datos();d.athletes[0].tests.push(prueba('t9', '2026-09-01', { peso: 65 }));
  const app = nuevaApp(d), [a] = llega(app.shText(de(app, 'a'), { d2: '2026-03-31' })).athletes;
  assert.equal(a.peso, 65);
  assert.ok(!a.tests.some(t => t.id === 't9'));
});

test('un grupo sin marcar no sale, aunque alguien marcado esté en él', () => {
  const app = nuevaApp(datos()), txt = app.shText(de(app, 'a'), { teams: ['Senior'] }), { athletes, teams } = llega(txt);
  assert.doesNotMatch(txt, /Sub-18|Bea|Carla/);
  assert.deepEqual(athletes.map(a => [a.name, a.teams]), [['Ana', ['Senior']]]);
  assert.deepEqual(teams, ['Senior']);
});

test('marcar y quitar grupos marca y quita a los suyos', () => {
  const app = nuevaApp(datos()), quien = () => [...app.shS.s].sort().join('');
  app.shAll(true);assert.equal(quien(), 'abc');assert.deepEqual([...app.shS.g].sort(), ['', 'Senior', 'Sub-18']);
  app.shPick('Senior', false);assert.equal(quien(), 'ac'); // Ana sigue: está también en Sub-18
  app.shPick('Sub-18', false);assert.equal(quien(), 'c');
  app.shPick('', false);assert.equal(quien(), '');
  app.shPick('Senior', true);assert.equal(quien(), 'ab');
});

test('sin marcar las notas no sale ninguna', () => {
  const app = nuevaApp(datos());
  assert.doesNotMatch(app.shText(app.estado().athletes), /nota/i);
});

test('con un nombre que ya existe se pregunta, y al unir no se pierde ningún peso', () => {
  const app = nuevaApp(datos()), txt = app.shText(de(app, 'a')), mia = { athletes: [{ id: 'z', name: 'Ana', teams: [], tests: [], peso: 58, pesos: [peso('base', '2025-05-01', 58)], updated: 5 }] };
  const otra = nuevaApp(mia), d = otra.readCsv(txt);
  assert.deepEqual(otra.csvAsk(d).map(x => x.id), ['a']);
  otra.mergeCopy(otra.csvMap(d, { a: 'z' }));
  const [a, ...mas] = otra.estado().athletes;
  assert.equal(mas.length, 0);
  assert.deepEqual(a.pesos.map(p => p.kg).sort(), [58, 60, 62, 63]);
  assert.equal(a.peso, 63);
  otra.mergeCopy(otra.csvMap(otra.readCsv(txt)));
  assert.equal(otra.estado().athletes[0].pesos.length, 4);
  assert.equal(llega(txt, mia).athletes.length, 2); // sin contestar no se junta nada
});

test('aunque Excel ordene las filas de otra manera, llega lo mismo', () => {
  const app = nuevaApp(datos()), [cab, ...filas] = app.shText(app.estado().athletes).trimEnd().split('\r\n');
  const orden = e => JSON.stringify(e.athletes.map(a => [a.name, a.sexo, a.nac, [...a.teams].sort(), a.peso, a.tests.map(t => t.id).sort(), a.tests.map(t => t.rows.length)]).sort());
  assert.equal(orden(llega([cab, ...filas.reverse()].join('\r\n'))), orden(llega([cab, ...filas].join('\r\n'))));
});

test('una fila de un tipo desconocido se salta sin estropear el resto', () => {
  const app = nuevaApp(datos()), txt = app.shText(de(app, 'b')), d = app.readCsv(txt + txt.split('\r\n')[1].replace('Ficha', 'Otra cosa') + '\r\n');
  assert.equal(d.bad, 1);
  assert.equal(d.athletes[0].tests.length, 1);
});

test('un archivo con saltos se lee entero en las dos aplicaciones', () => {
  const app = nuevaApp({ athletes: [{ id: 'a', name: 'Ana', teams: [], tests: [prueba('t1', '2026-01-10')], updated: 1, jumps: [{ id: 'v202601101000cmj-1', k: 'v', d: '2026-01-10', h: '10:00', t: 'CMJ', alt: 31.25, at: 7 }] }] });
  const d = app.readCsv(app.shText(app.estado().athletes));
  assert.deepEqual(d.athletes[0].jumps, app.estado().athletes[0].jumps);
  const otra = nuevaApp();otra.mergeCopy(otra.csvMap(d));
  assert.equal(otra.estado().athletes[0].tests.length, 1);
});

test('en tu otro dispositivo manda la ficha más reciente; en la de otro profesional solo se completa lo que falta', () => {
  const app = nuevaApp({ athletes: [{ id: 'a', name: 'Ana', dep: 'Judo', pos: '-63', teams: [], tests: [], updated: 1700000009000 }] }), txt = app.shText(app.estado().athletes);
  const vieja = { athletes: [{ id: 'a', name: 'Ana', dep: 'Kárate', teams: [], tests: [], updated: 1700000000000 }] };
  assert.equal(llega(txt, vieja).athletes[0].dep, 'Judo');
  vieja.athletes[0].updated = 1700000010000;
  assert.equal(llega(txt, vieja).athletes[0].dep, 'Kárate');
  const otra = nuevaApp({ athletes: [{ id: 'z', name: 'Ana', dep: 'Kárate', teams: [], tests: [], updated: 5 }] });
  pasar(otra, txt, { a: 'z' });
  assert.deepEqual([otra.estado().athletes[0].dep, otra.estado().athletes[0].pos], ['Kárate', '-63']);
});

test('un grupo con una barra en el nombre llega entero', () => {
  const d = datos();d.teams = ['Sub-18 | Fem', 'a\\|b'];d.athletes[1].teams = [...d.teams];
  const app = nuevaApp(d), b = de(app, 'b');
  assert.deepEqual(llega(app.shText(b)).athletes[0].teams, d.teams);
  assert.deepEqual(llega(app.csvText([{ a: b[0], t: b[0].tests[0] }])).athletes[0].teams, d.teams);
});

test('las filas que no se han podido leer se cuentan para avisar', () => {
  const app = nuevaApp(datos()), d = app.readCsv(app.shText(de(app, 'a')).replace('02/01/2026', '2 de enero'));
  assert.equal(app.csvMap(d).bad, 1);
});
