// Pestañas de la evaluación: guardar, cerrar y elegir deportista sin perder ni mezclar lo que se ha escrito
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nuevaEvaluacion } = require('./cargar-app');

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
