// Exportar: el CSV va y vuelve sin perder nada ni juntar a nadie sin preguntar, y la comparación y el PDF salen bien.
// Esta prueba es igual en Performance Lab y en VBT Perfil, como el código que comprueba
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { nuevaApp } = require('./cargar-app');

const fila = (load, v, mas = {}) => ({ load: String(load), v: String(v).replace('.', ','), vm: '', p: '', rom: '', inc: true, ...mas });
const prueba = (id, date, k = 1, mas = {}) => ({ id, date, exId: 'sq_prof', exName: 'Sentadilla profunda con pausa (Smith)', mvt: 0.3, vtype: 'VMP', method: 'LV', notes: 'Con «dolor»; revisar\nmañana', peso: 80, bwDay: true, saved: 1700000000000,
  rows: [fila(60 * k, 1), fila('72,5', 0.85, { vm: '0,8', p: '500', rom: '60,5' }), fila(100 * k, 0.5), fila(110 * k, 0.6, { inc: false })], ...mas });
const ana = (mas = {}) => ({ id: 'a1', name: 'Ana Núñez', peso: 80, sexo: 'M', nac: '2001-05-09', talla: 170, dep: 'Judo', pos: '-63', nota: '=Lesión', teams: ['Sub-23', 'Élite; A'], tests: [prueba('t1', '2026-01-10')], updated: 5, ...mas });
const todas = app => app.estado().athletes.flatMap(a => a.tests.map(t => ({ a, t, k: app.xKey(a, t) })));
const pasar = (app, txt, map) => app.mergeCopy(app.csvMap(app.readCsv(txt), map));

test('el CSV lleva la prueba entera a otro dispositivo', () => {
  const app = nuevaApp({ athletes: [ana()] }), txt = app.csvText(todas(app), true), otra = nuevaApp();
  assert.ok(app.isCsv(txt));
  assert.equal(txt.split('\r\n').length, 6); // cabecera, cuatro cargas y el final
  pasar(otra, txt);
  const [a] = otra.estado().athletes, b = ana();
  for (const k of ['id', 'name', 'peso', 'sexo', 'nac', 'talla', 'dep', 'pos', 'nota', 'teams']) assert.deepEqual(a[k], b[k], k);
  assert.deepEqual(a.tests, b.tests);
  assert.deepEqual(otra.compute(a.tests[0].rows, 0.3, 'VMP'), app.compute(b.tests[0].rows, 0.3, 'VMP'));
  assert.equal(pasar(otra, txt).c.same, 1);
  assert.equal(otra.estado().athletes[0].tests.length, 1);
});

test('la sentadilla búlgara conserva la pierna de cada carga', () => {
  const t = prueba('t1', '2026-01-10', 1, { exId: 'bulg', exName: 'Sentadilla búlgara con pausa (Smith)', rows: [fila(30, 1, { leg: 'D' }), fila(50, 0.5, { leg: 'D' }), fila(30, 0.9, { leg: 'I' }), fila(45, 0.5, { leg: 'I' })] });
  const app = nuevaApp({ athletes: [ana({ tests: [t] })] }), otra = nuevaApp();
  pasar(otra, app.csvText(todas(app), false));
  assert.deepEqual(otra.estado().athletes[0].tests[0].rows, t.rows);
});

test('sin marcar las notas no sale ninguna, ni se borran las de quien lo recibe', () => {
  const app = nuevaApp({ athletes: [ana({ tests: [prueba('t1', '2026-01-10', 1, { saved: 1800000000000 })] })] }), txt = app.csvText(todas(app), false);
  assert.doesNotMatch(txt, /dolor|Lesión|Nota/);
  const otra = nuevaApp({ athletes: [ana({ tests: [prueba('t1', '2026-01-10', 1, { notes: 'mía' })] })] });
  assert.equal(pasar(otra, txt).c.upd, 1);
  assert.equal(otra.estado().athletes[0].tests[0].notes, 'mía');
  assert.equal(otra.estado().athletes[0].nota, '=Lesión');
});

test('admite el archivo guardado con Excel: otro separador, punto decimal y fecha sin ceros', () => {
  const app = nuevaApp({ athletes: [ana({ teams: [], dep: '', nota: '', tests: [prueba('t1', '2026-01-09', 1, { notes: '' })] })] });
  const txt = app.csvText(todas(app), false).replace(/(\d),(\d)/g, '$1.$2').replace(/;/g, ',').replace(/09\/01\/2026/g, '9/1/2026');
  const otra = nuevaApp();
  pasar(otra, txt);
  assert.equal(otra.estado().athletes[0].tests[0].date, '2026-01-09');
  assert.equal(app.testKey(otra.estado().athletes[0].tests[0]), app.testKey(app.estado().athletes[0].tests[0]));
});

test('un texto que parece una fórmula no se ejecuta en Excel y vuelve igual', () => {
  const app = nuevaApp({ athletes: [ana({ name: '=1+1', pos: "'=x", tests: [prueba('t1', '2026-01-10')] })] }), txt = app.csvText(todas(app), true), otra = nuevaApp();
  assert.doesNotMatch(txt, /(^|;)"?[=+@]/m);
  pasar(otra, txt);
  assert.equal(otra.estado().athletes[0].name, '=1+1');
  assert.equal(otra.estado().athletes[0].pos, "'=x");
});

test('una ficha con el mismo nombre no se junta sin confirmarlo', () => {
  const app = nuevaApp({ athletes: [ana()] }), txt = app.csvText(todas(app), true);
  const mia = () => nuevaApp({ athletes: [ana({ id: 'z9', tests: [prueba('t7', '2025-01-01', 1.1)] })] });
  let otra = mia();
  assert.deepEqual(otra.csvAsk(otra.readCsv(txt)).map(x => x.id), ['a1']);
  // es la misma: se suma y no vuelve a preguntar
  pasar(otra, txt, { a1: 'z9' });
  assert.deepEqual(otra.estado().athletes.map(a => [a.id, a.tests.length]), [['z9', 2]]);
  assert.equal(otra.csvAsk(otra.readCsv(txt)).length, 0);
  // es otra persona: ficha aparte y sin aviso de repetidos
  otra = mia(); pasar(otra, txt, { a1: '+' });
  assert.deepEqual(otra.estado().athletes.map(a => a.tests.length), [1, 1]);
  assert.equal(otra.twins().length, 0);
  // no añadir
  otra = mia(); pasar(otra, txt, { a1: '-' });
  assert.deepEqual(otra.estado().athletes.map(a => a.tests.length), [1]);
});

test('un CSV de otra cosa se rechaza', () => {
  const app = nuevaApp();
  assert.equal(app.isCsv('Nombre;Fecha\nAna;1'), false);
  assert.throws(() => app.readCsv('Id deportista;Otra\n1;2'));
});

test('la comparación usa la última de cada uno o todas, y no compara a uno consigo mismo', () => {
  const app = nuevaApp({ athletes: [ana({ tests: [prueba('t1', '2026-01-10'), prueba('t2', '2026-02-10', 1.1)] }), ana({ id: 'a2', name: 'Eva', tests: [prueba('t3', '2026-01-10', 1.2), prueba('t4', '2026-01-10', 1, { vtype: 'VM' })] })] }), l = todas(app);
  const [g, ...mas] = app.xCompare(l, false);
  assert.equal(mas.length, 0);
  assert.deepEqual(g.rows.map(o => o.t.id), ['t2', 't3']);
  assert.deepEqual(app.xCompare(l, true)[0].rows.map(o => o.t.id).sort(), ['t1', 't2', 't3']);
  assert.equal(g.stats[0].rm.mean, (g.rows[0].m.rm + g.rows[1].m.rm) / 2);
  assert.equal(app.xCompare(l.filter(o => o.a.id === 'a1'), true).length, 0);
});

test('la media, la desviación y el cambio son los del ejemplo de la guía', () => {
  const app = nuevaApp(), s = app.meanSd([1.2, 1.4, 1.6, NaN]), guia = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.equal(s.n, 3);
  assert.ok(guia.includes(`1RM / peso de 1,20, 1,40 y 1,60: media ${app.fmt(s.mean, 2)} y DE √(0,08 / 2) = ${app.fmt(s.sd, 2)}.`));
  assert.ok(Number.isNaN(app.meanSd([1]).sd));
});

test('el PDF es válido y parte los textos largos', async () => {
  const app = nuevaApp(), d = app.pdfDoc('Prueba ñ', null);
  d.add(); d.text('Núñez − 1RM (kg)', 40, 40, { b: true }); d.rect(0, 0, 10, 10, '#e3120b'); d.add();
  const s = Buffer.from(await d.bytes()).toString('latin1'), x = +/startxref\n(\d+)\n%%EOF\n$/.exec(s)[1];
  assert.ok(s.startsWith('%PDF-1.4'));
  assert.ok(s.slice(x).startsWith('xref\n'));
  // cada objeto está donde dice la tabla
  s.slice(x).split('\n').slice(3).filter(l => / n $/.test(l)).forEach((l, i) => assert.ok(s.slice(+l.slice(0, 10)).startsWith(`${i + 1} 0 obj`)));
  assert.match(s, /\/Count 2/);
  const l = app.pdfWrap('una nota bastante larga ' + 'x'.repeat(80), 100, 9);
  assert.ok(l.length > 3 && l.every(t => app.pdfWidth(t, 9) <= 100));
  assert.ok(app.pdfCodes('Łuk').includes(null));
});

test('cada hoja del informe dice de quién es', async () => {
  const luz = ana({ id: 'a2', name: 'Luz Gil', tests: [prueba('t2', '2026-01-10'), prueba('t3', '2026-02-10', 1.1), prueba('t4', '2026-03-10', 1.2)] });
  const app = nuevaApp({ athletes: [ana({ nota: 'Nota larga. '.repeat(900) }), luz] });
  const u = Buffer.from(await app.reportPdf(todas(app), { notes: true, cmp: true, all: false })), s = u.toString('latin1');
  const hojas = [...s.matchAll(/\/Contents (\d+) 0 R/g)].map(m => {
    const i = s.indexOf(`\n${m[1]} 0 obj\n`), ini = s.indexOf('stream\n', i) + 7, n = +/\/Length (\d+)/.exec(s.slice(i, ini))[1];
    const txt = zlib.inflateSync(u.subarray(ini, ini + n)).toString('latin1');
    return [...txt.matchAll(/<([0-9a-f]*)> Tj/g)].map(x => Buffer.from(x[1], 'hex').toString('latin1'));
  });
  const suyas = hojas.slice(1, -1), k = suyas.findIndex(h => h[0] === 'Luz Gil');
  assert.equal(hojas[0][0], 'Informe de pruebas');
  assert.match(hojas.at(-1)[0], /^Comparación/);
  assert.ok(k > 2 && suyas.length - k >= 4, `${k} y ${suyas.length - k} hojas`);
  suyas.forEach((h, i) => assert.equal(h[0], i < k ? 'Ana Núñez' : 'Luz Gil'));
});
