// Lo que se dice cuando no se puede dar la potencia media más alta. Es igual en las dos aplicaciones
const test = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp } = require('./cargar-app');

const app = nuevaApp();
const nota = ps => app.pwNote?.(app.compute([20, 40, 60, 80].map((load, i) => ({ load, v: [1.2, 0.9, 0.6, 0.3][i], p: ps[i] })), 0.17, 'VMP'));

test('si la potencia sigue subiendo, pide más carga', () => {
  assert.match(nota([200, 380, 540, 680]), /todavía sube: añade más carga/);
  assert.match(nota([200, 300, 420, 560]), /todavía sube: añade más carga/);
});

test('si la potencia baja desde la primera carga, pide una más ligera y no más peso', () => {
  assert.match(nota([600, 520, 470, 450]), /ya baja desde la carga más ligera: añade otra con menos peso/);
  assert.match(nota([600, 550, 495, 435]), /ya baja desde la carga más ligera: añade otra con menos peso/);
});

test('si baja y luego sube, pide revisar los datos', () => {
  assert.match(nota([600, 450, 450, 600]), /revisa las potencias/);
});

test('con un punto más alto, o sin potencias, no dice nada', () => {
  assert.equal(nota([300, 450, 450, 300]), '');
  assert.equal(nota([]), '');
});
