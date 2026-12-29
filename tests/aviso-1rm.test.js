// Avisos de «1RM poco fiable». Solo son avisos: la 1RM se sigue calculando igual.
const test = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp } = require('./cargar-app');

const { compute } = nuevaApp();
const filas = l => l.map(([load, v, inc = true]) => ({ load: String(load), v: String(v), vm: '', p: '', rom: '', inc }));
const calc = (l, mvt = 0.33) => compute(filas(l), mvt, 'VMP');
const motivos = (l, mvt) => calc(l, mvt).warn.map(w => w.k);
const casi = (a, b, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} no es ${b}`);

test('caso real: 100 y 110 kg con MVT 0,33 toman los 110 kg levantados como 1RM y avisan por cargas muy próximas', () => {
  const r = calc([[100, '0,30'], [110, '0,20']]);
  assert.deepEqual([r.rm, r.real, r.vrm], [110, true, 0.2]);
  assert.deepEqual(r.warn.map(w => w.k), ['juntas']);
  assert.match(r.warn[0].text, /de 100 a 110 kg.*9,1 %.*cambia mucho la recta/);
});

test('un perfil con R² alto y cargas separadas no avisa y conserva sus resultados', () => {
  const r = calc([[60, 1], [80, '0,75'], [100, '0,5']]);
  assert.deepEqual(r.warn, []);
  casi(r.rm, 113.6);
  casi(r.V0, 1.75);
  casi(r.L0, 140);
});

test('avisa con R² por debajo de 0,95', () => {
  const bajo = calc([[60, 1], [80, '0,55'], [100, '0,6'], [110, '0,38']]);
  assert.ok(bajo.r2 < 0.95);
  assert.deepEqual(bajo.warn.map(w => w.k), ['r2']);
  const bueno = calc([[60, 1], [80, '0,7'], [100, '0,58'], [110, '0,4']]);
  assert.ok(bueno.r2 > 0.95 && bueno.r2 < 0.97);
  assert.deepEqual(bueno.warn, []);
});

test('avisa si entre la carga más baja y la más alta hay menos del 25 % de la 1RM; con el 25 % justo, no', () => {
  // recta con 1RM de 100 kg: V = 1,33 - Carga / 100
  assert.deepEqual(motivos([[50, '0,83'], [60, '0,73'], [74, '0,59']]), ['juntas']);
  assert.deepEqual(motivos([[50, '0,83'], [60, '0,73'], [75, '0,58']]), []);
});

test('las cargas sin marcar no cuentan para la separación', () => {
  assert.deepEqual(motivos([[50, '0,83'], [60, '0,73'], [90, '0,43', false]]), ['juntas']);
});

test('puede avisar por los dos motivos a la vez', () => {
  assert.deepEqual(motivos([[50, '0,83'], [55, '0,60'], [60, '0,73']], 0.5), ['r2', 'juntas']);
});

test('no avisa por tener dos cargas, por una 1RM menor que lo levantado ni por cargas ligeras', () => {
  assert.deepEqual(motivos([[60, 1], [100, '0,5']]), []);
  assert.deepEqual(motivos([[60, 1], [100, '0,3'], [110, '0,2']]), []);
  assert.deepEqual(motivos([[0, '1,33'], [35, '0,98'], [60, '0,73']]), []);
});

test('sin 1RM calculable no hay avisos', () => {
  for (const l of [[], [[60, 1]], [[60, '0,5'], [80, '0,9']]]) {
    const r = calc(l);
    assert.equal(r.ok, false);
    assert.deepEqual(r.warn, []);
  }
  assert.deepEqual(motivos([[60, 1], [80, '0,7'], [100, '0,5']], NaN), []);
});
