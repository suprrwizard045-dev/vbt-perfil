// Dispositivos con la hora distinta: lo último que se cambia manda, aunque lo anterior lleve una hora más avanzada
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp } = require('./cargar-app');

// Datos inventados. ADELANTO: fecha de un dispositivo con el reloj una hora por delante
const ADELANTO = Date.now() + 3600e3;
const prueba = (mas = {}) => ({ id: 't1', exId: 'sq_prof', exName: 'Sentadilla', mvt: 0.33, vtype: 'VMP', date: '2026-01-10', saved: ADELANTO, rows: [{ load: 50, v: 1 }], ...mas });
const ana = (mas = {}) => ({ id: 'a1', name: 'Ana', tests: [prueba()], teams: [], updated: ADELANTO, ...mas });

test('la hora de un cambio siempre es posterior a la del anterior', () => {
  const { later } = nuevaApp();
  assert.equal(later(ADELANTO), ADELANTO + 1);
  assert.ok(later(1) >= Date.now() - 1000);
  assert.ok(later(undefined) >= Date.now() - 1000);
});

test('volver a guardar una prueba sustituye a la guardada con la hora adelantada', () => {
  const app = nuevaApp({ athletes: [ana()] }), a = app.estado().athletes[0], antes = app.copia();
  const t = app.testFromState({ ...app.slotFromTest(a, a.tests[0]), notes: 'corregida' });
  a.tests = [t];
  app.absorb(antes);
  assert.equal(app.estado().athletes[0].tests[0].notes, 'corregida');
});

test('un peso nuevo sustituye al del mismo día anotado con la hora adelantada', () => {
  for (const id of ['m2026-01-10', 'base']) {
    const app = nuevaApp({ athletes: [ana({ tests: [], peso: 70, pesos: [{ id, d: '2026-01-10', kg: 70, at: ADELANTO }] })] }), antes = app.copia();
    const a = app.estado().athletes[0];
    app.setPeso(a, '2026-01-10', 72);
    assert.equal(a.peso, 72);
    app.absorb(antes);
    assert.equal(app.estado().athletes[0].peso, 72);
  }
});
