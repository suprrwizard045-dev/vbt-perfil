// Comparar pruebas guardadas con distinta velocidad de la 1RM: se calculan con la misma, sin tocar lo guardado.
// Esta prueba es igual en Performance Lab y en VBT Perfil, como el código que comprueba
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp, nuevaEvaluacion } = require('./cargar-app');

// Datos inventados
const CARGAS = [[60, 0.98], [80, 0.76], [100, 0.55], [110, 0.44]];
const filas = l => l.map(([load, v]) => ({ load: String(load), v: String(v).replace('.', ','), vm: '', p: '', rom: '', inc: true }));
const prueba = (id, date, mvt, mas = {}) => ({ id, date, exId: 'sq_prof', exName: 'Sentadilla profunda con pausa (Smith)', mvt, vtype: 'VMP', method: 'LV', notes: '', peso: 75, rows: filas(CARGAS), saved: 1, ...mas });
const ficha = (id, name, tests) => ({ id, name, peso: 75, teams: [], tests, updated: 1 });
const items = app => app.estado().athletes.flatMap(a => a.tests.map(t => ({ a, t, k: app.xKey(a, t) })));
const mvts = l => l.map(o => o.t.mvt);

test('con las mismas cargas, la 1RM no cambia aunque cambie la velocidad guardada', () => {
  const app = nuevaApp({ athletes: [ficha('a1', 'Ana', [prueba('t1', '2026-06-01', 0.33), prueba('t2', '2026-12-30', 0.3)])] });
  const antes = structuredClone(app.estado().athletes), [v, n] = app.xRows(items(app));
  assert.equal(v.m.rm, n.m.rm);
  assert.ok(Math.abs(n.m.rm - 123.04) < 0.01);
  assert.deepEqual([v.t.mvt, v.t.mvt0, n.t.mvt0], [0.3, 0.33, undefined]);
  assert.deepEqual(app.estado().athletes, antes); // lo guardado sigue igual
});

test('un deportista usa la velocidad de su prueba más reciente, sea cual sea el orden', () => {
  const l = [prueba('t2', '2026-12-30', 0.28), prueba('t1', '2026-06-01', 0.33), prueba('t0', '2026-01-01', 0.3)];
  const app = nuevaApp({ athletes: [ficha('a1', 'Ana', l)] });
  assert.deepEqual(mvts(app.sameMvt(items(app))), [0.28, 0.28, 0.28]);
});

test('entre deportistas se actualiza la publicada antigua y se respeta la puesta a mano', () => {
  const app = nuevaApp({ athletes: [ficha('a1', 'Ana', [prueba('t1', '2026-06-01', 0.33)]), ficha('b1', 'Bruno', [prueba('t2', '2026-12-30', 0.3)]), ficha('c1', 'Carla', [prueba('t3', '2026-12-30', 0.27)])] });
  assert.deepEqual(mvts(app.sameMvt(items(app))), [0.3, 0.3, 0.27]);
  assert.deepEqual(mvts(app.xCompare(items(app), false)[0].rows), [0.3, 0.3, 0.27]);
});

test('si todas tienen la misma velocidad no se recalcula nada ni sale el aviso', () => {
  const app = nuevaApp({ athletes: [ficha('a1', 'Ana', [prueba('t1', '2026-06-01', 0.33)]), ficha('b1', 'Bruno', [prueba('t2', '2026-12-01', 0.33)])] });
  const l = app.sameMvt(items(app));
  assert.deepEqual(mvts(l), [0.33, 0.33]);
  assert.equal(app.mvtNote(l, () => 'x'), '');
});

test('una prueba sin velocidad de la 1RM no inventa una', () => {
  const app = nuevaApp({ athletes: [ficha('a1', 'Ana', [prueba('t0', '2026-01-01', null), prueba('t1', '2026-06-01', 0.33), prueba('t2', '2026-12-30', 0.3)])] });
  assert.deepEqual(mvts(app.sameMvt(items(app))), [null, 0.3, 0.3]);
  for (const m of [NaN, 0, undefined]) assert.equal(app.asMvt(prueba('t1', '2026-06-01', 0.33), m).mvt, 0.33);
});

test('el aviso nombra cada prueba una vez, también con una fila por pierna', () => {
  const rows = [...filas([[30, 1], [50, 0.5]]).map(r => ({ ...r, leg: 'D' })), ...filas([[30, 0.9], [45, 0.5]]).map(r => ({ ...r, leg: 'I' }))];
  const b = (id, d, m) => prueba(id, d, m, { exId: 'bulg', exName: 'Sentadilla búlgara con pausa (Smith)', rows });
  const app = nuevaApp({ athletes: [ficha('a1', 'Ana', [b('t1', '2026-06-01', 0.3), b('t2', '2026-12-30', 0.25)])] });
  const l = app.xRows(items(app));
  assert.equal(l.length, 4);
  assert.equal(app.mvtNote(l, o => app.fdate(o.t.date)), 'Para poder comparar la 1RM, se ha recalculado con la misma velocidad en: 01/06/2026 (0,25 m/s en vez de 0,30). La prueba guardada no cambia.');
});

test('la prueba anterior se calcula con la velocidad de la evaluación abierta', () => {
  const ev = nuevaEvaluacion({ athletes: [ficha('a1', 'Ana', [prueba('t1', '2026-06-01', 0.33)])] });
  ev.setAth('a1');
  Object.entries({ exSel: 'sq_prof', vtype: 'VMP', mvt: '0,30', date: '2026-12-30' }).forEach(([k, v]) => { ev.$(k).value = v; });
  const p = ev.prevTest();
  assert.ok(Math.abs(ev.summary(p).rm - 123.04) < 0.01);
  assert.match(ev.prevMvt(p), /recalculada con 0,30 m\/s.*se guardó con 0,33/);
  assert.equal(ev.estado().athletes[0].tests[0].mvt, 0.33);
  ev.$('mvt').value = ''; // mientras se escribe, la guardada
  assert.equal(ev.prevTest().mvt, 0.33);
  assert.equal(ev.prevMvt(ev.prevTest()), '');
});
