// Copias dañadas o hechas a mano: se añade lo que vale y nada de lo que traen llega a la página sin revisar
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp } = require('./cargar-app');

const MAL = '<img src=x onerror=alert(1)>';
const copia = (tests, mas = {}) => ({ athletes: [{ id: 'a1', name: 'Ana', tests, ...mas }] });

test('una fila vacía no impide añadir la copia', () => {
  const app = nuevaApp();
  app.mergeCopy(copia([{ id: 't1', exId: 'sq_prof', mvt: 0.33, date: '2026-01-10', rows: [null, { load: 50, v: 1 }] }]));
  assert.deepEqual(app.estado().athletes[0].tests[0].rows, [{ load: 50, v: 1 }]);
});

test('una fecha que no es una fecha se queda sin poner', () => {
  const app = nuevaApp();
  app.mergeCopy(copia([{ id: 't1', exId: 'sq_prof', mvt: 0.33, date: MAL, rows: [{ load: 50, v: 1 }] }]));
  assert.equal(app.estado().athletes[0].tests[0].date, '');
  assert.equal(app.fdate(MAL), '—');
  assert.equal(app.fdate('2026-01-10'), '10/01/2026');
});

test('una pierna desconocida pasa a «sin indicar» para que sus cargas se vean', () => {
  const app = nuevaApp();
  app.mergeCopy(copia([{ id: 't1', exId: 'bulg', mvt: 0.25, date: '2026-01-10', rows: [{ load: 50, v: 1, leg: 'X' }, { load: 50, v: 1, leg: 'I' }] }]));
  assert.deepEqual(app.estado().athletes[0].tests[0].rows, [{ load: 50, v: 1 }, { load: 50, v: 1, leg: 'I' }]);
});
