// La guía explica los cálculos con un ejemplo. Aquí se comprueba que sus cifras son las que da la aplicación
// y que no remite a documentos que la gente no puede ver.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { nuevaApp } = require('./cargar-app');

const app = nuevaApp();
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const guia = html.slice(html.indexOf('<section class="wrap gui">')).split('</section>')[0];
const es = (v, d) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const dice = t => assert.ok(guia.includes(t), `La guía no dice «${t}»`);

test('el ejemplo de la guía coincide con lo que calcula la aplicación', () => {
  dice('60 kg a 0,98 m/s, 80 kg a 0,76, 100 kg a 0,55 y 110 kg a 0,44, con potencias medias de 577, 596, 540 y 475 W, una MVT de 0,30 m/s y un deportista de 75 kg');
  const fila = (load, v, p) => ({ load: String(load), v, vm: '', p: String(p), rom: '', inc: true });
  const cargas = [fila(60, '0,98', 577), fila(80, '0,76', 596), fila(100, '0,55', 540), fila(110, '0,44', 475)];
  const r = app.compute(cargas, 0.3, 'VMP');
  dice(`Carga = ${es(r.lv.slope, 2)} × velocidad + ${es(r.L0, 2)}`);
  dice(`velocidad = ${es(r.V0, 2)} − ${es(-r.p, 4)} × Carga`);
  dice(`${es(r.lv.slope, 2)} × 0,30 + ${es(r.L0, 2)} = ${es(r.rm, 1)} kg`);
  dice(`${es(r.lv.slope, 2)} × 0,33 + ${es(r.L0, 2)} = ${es(app.compute(cargas, 0.33, 'VMP').rm, 1)} kg`);
  dice(`= ${es(r.V0, 2)} m/s y L0 = ${es(r.L0, 1)} kg`);
  dice(`R² = ${es(r.r2, 4)}`);
  dice(`= ${es(100 * 100 / r.rm, 1)} %`);
  const f80 = app.pctRows(r, 'sq_prof').find(o => o.p === 80);
  dice(`a = ${es(r.vpct.slope, 5)} y b = ${es(r.vpct.int, 3)}. Al 80 %: ${es(f80.load, 1)} kg y ${es(f80.v, 2)} m/s`);
  dice(`a = ${es(r.qf.a, 5)}, b = ${es(r.qf.b, 2)} y c = ${es(r.qf.c, 2)}: ${es(r.Pmax, 0)} W con ${es(r.Lp, 1)} kg, el ${es(r.Lp * 100 / r.rm, 0)} % de la 1RM`);
  dice(`= ${es(r.rm / 75, 2)} kg/kg y ${es(r.Pmax, 0)} / 75 = ${es(r.Pmax / 75, 2)} W/kg`);
  dice(`= ${es(50 * 100 / r.rm, 1)} %: no avisa`);
  assert.deepEqual(r.warn, []);
  assert.equal(app.compute([...cargas, fila(120, '0,28', 330)], 0.3, 'VMP').rm, 120);
});

test('la potencia es la media: ni la guía ni las etiquetas hablan de potencia máxima', () => {
  assert.doesNotMatch(guia, /Pmax|potencia máxima/i);
  assert.doesNotMatch(html, /Potencia máxima|Pmax (\(W\)|\/ peso)|[Cc]arga (en )?Pmax/);
});

test('la guía no remite a documentos que la gente no puede ver', () => {
  assert.doesNotMatch(guia, /tu Excel|Excel original|hoja original|tu base de datos|recopilación/i);
});
