// Pestañas de la evaluación: guardar, cerrar y elegir deportista sin perder ni mezclar lo que se ha escrito
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp, nuevaEvaluacion } = require('./cargar-app');

// Datos inventados
const ficha = (id, name, mas = {}) => ({ id, name, peso: 70, teams: [], tests: [], updated: 1, ...mas });
const datos = (mas = {}) => ({ athletes: [ficha('a1', 'Ana'), ficha('b1', 'Bruno')], ...mas });
const L1 = [[40, 1.2], [60, 0.9], [80, 0.6]];
const L2 = [[33, 1.1], [44, 0.8], [55, 0.5]];
const cargas = filas => filas.filter(r => r.load).map(r => [+r.load, +r.v]);

test('guardar no toca las cargas de la pestaña a la que le falta deportista', async () => {
  const ev = nuevaEvaluacion(datos());
  ev.escribir(L2); // aún sin deportista
  ev.addAthletes(['a1']);
  ev.activate(1);
  ev.escribir(L1);
  await ev.saveAll();
  const { athletes, slots, curAth } = ev.estado();
  assert.deepEqual(cargas(athletes[0].tests[0].rows), L1);
  assert.equal(slots.length, 1);
  assert.deepEqual(cargas(slots[0].rows), L2);
  assert.equal(slots[0].curAth, null);
  assert.equal(slots[0].curTest, null);
  assert.equal(curAth, null);
  // y al elegirlo se guarda en su ficha, como una prueba distinta
  ev.setAth('b1');
  await ev.saveAll();
  const [ana, bruno] = ev.estado().athletes;
  assert.equal(ana.tests.length, 1);
  assert.deepEqual(cargas(bruno.tests[0].rows), L2);
});

test('tras guardar una prueba de otro día, la siguiente empieza con la fecha de hoy', async () => {
  const ev = nuevaEvaluacion(datos());
  ev.setAth('a1');
  ev.$('date').value = '2026-01-10';
  ev.escribir(L1);
  await ev.saveAll();
  const { athletes, slots } = ev.estado();
  assert.equal(athletes[0].tests[0].date, '2026-01-10');
  assert.equal(slots.length, 1);
  assert.equal(slots[0].curAth, null);
  assert.equal(slots[0].date, ev.today());
  assert.equal(ev.$('date').value, ev.today());
});

test('si el navegador no deja guardar, la prueba sigue abierta', async () => {
  const ev = nuevaEvaluacion(datos());
  ev.setAth('a1');
  ev.escribir(L1);
  ev.store.failed = true;
  await ev.saveAll();
  assert.deepEqual(cargas(ev.estado().slots[0].rows), L1);
});

test('el peso escrito antes de elegir deportista se guarda con la prueba', async () => {
  const ev = nuevaEvaluacion(datos());
  ev.$('bw').value = '72,5';
  ev.escribir(L1);
  ev.setAth('a1');
  await ev.saveAll();
  const [t] = ev.estado().athletes[0].tests;
  assert.equal(t.peso, 72.5);
  assert.equal(t.bwDay, true);
});

test('al cambiar de un deportista a otro, el peso del primero no pasa al segundo', () => {
  const ev = nuevaEvaluacion(datos());
  ev.setAth('a1');
  ev.$('bw').value = '72,5';
  ev.setAth('b1');
  assert.equal(ev.$('bw').value, '');
});

test('la ficha creada desde el selector de la evaluación queda elegida', () => {
  const ev = nuevaEvaluacion(datos());
  ev.setAth('a1');
  ev.openFicha(null, { pick: true });
  ev.$('fName').value = 'Carla';
  assert.equal(ev.createNew(), true);
  const { athletes, curAth, slots } = ev.estado();
  assert.equal(athletes.find(a => a.id === curAth).name, 'Carla');
  assert.equal(slots[0].curAth, curAth);
  assert.equal(slots[0].auto, false);
});

test('la ficha creada en «Deportistas y grupos» no cambia el deportista de la evaluación', () => {
  const ev = nuevaEvaluacion(datos({ view: 'deportistas' }));
  ev.setAth('a1');
  ev.openFicha(null);
  ev.$('fName').value = 'Carla';
  ev.createNew();
  assert.equal(ev.estado().curAth, 'a1');
});

test('una ficha nueva entra en el grupo que se está viendo, no en el de otra pantalla', () => {
  const crear = (mas, opciones) => {
    const ev = nuevaEvaluacion(datos({ dTeam: 'Senior', ...mas }));
    ev.openFicha(null, opciones);
    ev.$('fName').value = 'Carla';
    ev.createNew();
    return ev.estado().athletes.find(a => a.name === 'Carla').teams;
  };
  assert.deepEqual(crear({ view: 'deportistas' }), ['Senior']);
  assert.deepEqual(crear({ view: 'deportistas', dTeam: '\u0001' }), []); // «Sin grupo»
  assert.deepEqual(crear({}, { team: 'Sub-18', pick: true }), ['Sub-18']);
  assert.deepEqual(crear({}, { team: '', pick: true }), []);
  assert.deepEqual(crear({}), []);
});

test('una evaluación nueva no hereda la velocidad de la 1RM anterior al cambio, y las guardadas la conservan', () => {
  const rows = L1.map(([load, v]) => ({ load, v }));
  const t = { id: 't1', exId: 'sq_prof', mvt: 0.33, vtype: 'VMP', date: '2026-01-10', rows };
  const vacia = { v: 2, active: 0, slots: [{ rows: [], ex: 'sq_prof', mvt: '0,33', auto: true }] };
  const ev = nuevaEvaluacion(datos({ athletes: [ficha('a1', 'Ana', { tests: [t] }), ficha('b1', 'Bruno')], sesion: vacia }));
  assert.equal(ev.$('mvt').value, '0,30');

  // Una con cargas a medias se deja como estaba; la que se abre desde ella ya lleva la nueva
  const aMedias = { v: 2, active: 0, slots: [{ ...ev.slotFromTest(ficha('a1', 'Ana'), t), curTest: null }] };
  const ev2 = nuevaEvaluacion(datos({ sesion: aMedias }));
  assert.equal(ev2.$('mvt').value, '0,33');
  ev2.addAthletes(['b1']);
  assert.deepEqual(ev2.estado().slots.map(s => s.mvt), ['0,33', '0,30']);
  assert.equal(t.mvt, 0.33);

  // La que escribe la persona y la de otros ejercicios no se tocan
  for (const [ex, mvt] of [['sq_prof', '0,35'], ['sq_par', '0,33'], ['custom', '0,33']])
    assert.equal(nuevaEvaluacion(datos({ sesion: { v: 2, active: 0, slots: [{ rows: [], ex, mvt }] } })).$('mvt').value, mvt, ex);
});

test('velocidades de la 1RM, de la sentadilla al 40 % y de la dominada según los estudios', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const EX = new Function(html.slice(html.indexOf('const EX=['), html.indexOf('];', html.indexOf('const EX=[')) + 2) + 'return EX')();
  const e = id => EX.find(x => x[0] === id);
  assert.deepEqual(['sq_prof', 'sq_par', 'prensa', 'domin', 'militar'].map(id => e(id)[2]), [0.30, 0.33, 0.21, 0.20, 0.22]);
  assert.equal(e('sq_prof')[3][5], 1.12);
  assert.equal(e('prensa')[4], 'Conceição et al. 2016');
  // Sánchez-Moreno 2017, tabla 1: el estudio solo cubre del 65 al 95 %, así que no hay referencia por debajo del 70 %
  assert.deepEqual(e('domin')[3], [0.39, 0.57, 0.75]);
  // García-Ramos 2018, tabla 1. Pérez-Castilla 2021 solo da la de la 1RM
  assert.deepEqual(e('pb_sin').slice(2, 5), [0.18, [0.35, 0.52, 0.70, 0.87, 1.05, 1.22], 'García-Ramos et al. 2018']);
  assert.deepEqual(e('remo_polea').slice(2, 5), [0.40, [], 'Pérez-Castilla et al. 2021']);
  assert.deepEqual(e('jalon').slice(2, 5), [0.47, [], 'Pérez-Castilla et al. 2021']);
  // Kasovic 2019 (hombres), tablas 2 y 3, en cm/s: cada %1RM es el punto medio de dos tramos seguidos (90-99, 80-89… 30-39 %)
  const tramos = { sq_front: [32, [36, 48, 58, 64, 71, 81, 82]], dm_sumo: [24, [26, 35, 43, 58, 55, 68, 78]] };
  for (const [id, [rm, t]] of Object.entries(tramos))
    assert.deepEqual(e(id).slice(2, 4), [rm / 100, t.slice(1).map((v, i) => Math.round((t[i] + v) / 2) / 100)], id);
});

test('las referencias de cada %1RM salen con la velocidad que midió el estudio, y la de la 1RM siempre', () => {
  const app = nuevaApp({});
  const refs = (id, vtype) => app.pctRows({ vtype }, id).filter(o => o.ref != null).map(o => [o.p, o.ref]);
  for (const id of ['sq_front', 'dm_sumo', 'remo_polea', 'jalon', 'militar', 'pb_sin']) assert.equal(app.refV(id), 'VM', id);
  assert.equal(app.refV('sq_prof'), 'VMP');
  assert.deepEqual(refs('dm_sumo', 'VM'), [[100, 0.24], [90, 0.31], [80, 0.39], [70, 0.51], [60, 0.57], [50, 0.62], [40, 0.73]]);
  assert.deepEqual(refs('dm_sumo', 'VMP'), [[100, 0.24]]);
  assert.deepEqual(refs('remo_polea', 'VM'), [[100, 0.40]]);
  assert.deepEqual(refs('domin', 'VMP'), [[100, 0.20], [90, 0.39], [80, 0.57], [70, 0.75]]);
  assert.deepEqual(refs('domin', 'VM'), [[100, 0.20]]);
  assert.deepEqual(refs('custom', 'VMP'), []);
});

test('al empezar de cero desde una prueba guardada con la velocidad anterior, se pone la nueva', () => {
  const rows = L1.map(([load, v]) => ({ load: String(load), v: String(v), inc: true }));
  const abrir = (mvt = 0.33) => {
    const t = { id: 't1', exId: 'sq_prof', mvt, vtype: 'VMP', date: '2026-01-10', rows }, ana = ficha('a1', 'Ana', { tests: [t] });
    const slot = nuevaEvaluacion(datos()).slotFromTest(ana, t);
    return nuevaEvaluacion(datos({ athletes: [ana, ficha('b1', 'Bruno')], sesion: { v: 2, active: 0, slots: [slot] } }));
  };
  // otro deportista en la misma pestaña
  const ev = abrir();
  assert.equal(ev.$('mvt').value, '0,33');
  ev.setAth('b1');
  assert.equal(ev.$('mvt').value, '0,30');
  // «Vaciar»
  const ev2 = abrir();
  ev2.newTest();
  assert.equal(ev2.$('mvt').value, '0,30');
  assert.equal(ev2.estado().athletes[0].tests[0].mvt, 0.33); // la guardada no cambia
  // una velocidad escrita por la persona se queda
  const ev3 = abrir(0.35);
  ev3.setAth('b1');
  assert.equal(ev3.$('mvt').value, '0,35');
});

test('borrar una prueba desde Historial cierra su pestaña, pero no si tiene cambios sin guardar', async () => {
  const t = (id, date) => ({ id, date, exId: 'sq_prof', exName: 'Sentadilla', mvt: 0.3, vtype: 'VMP', method: 'LV', notes: '', peso: null, saved: 1, rows: L1.map(([load, v]) => ({ load: String(load), v: String(v), vm: '', p: '', rom: '', inc: true })) });
  const ev = nuevaEvaluacion(datos({ athletes: [ficha('a1', 'Ana', { tests: [t('t1', '2026-01-10'), t('t2', '2026-02-10')] })] }));
  const [ana] = ev.estado().athletes;
  ev.openTest(ana, ana.tests[0]);
  await ev.delTest('a1', 't1');
  assert.deepEqual(ana.tests.map(x => x.id), ['t2']);
  assert.deepEqual(ana.delTests, ['t1']); // así no vuelve desde otro dispositivo
  assert.deepEqual(cargas(ev.estado().slots.flatMap(d => d.rows)), []);
  ev.openTest(ana, ana.tests[0]);
  ev.escribir(L2);
  await ev.delTest('a1', 't2');
  const abierta = ev.estado().slots.find(d => cargas(d.rows).length);
  assert.deepEqual(ana.tests, []);
  assert.deepEqual(cargas(abierta.rows), L2);
  assert.equal(abierta.curTest, null); // al guardarla será una prueba nueva
});
