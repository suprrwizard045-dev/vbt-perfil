const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp } = require('./cargar-app.js');

const { compute } = nuevaApp();

const cerca = (real, esperado, margen = 1e-6) =>
  assert.ok(Math.abs(real - esperado) <= margen, `esperaba ${esperado} y ha salido ${real}`);

// Perfil exacto: carga = 150 − 100·velocidad. Con MVT 0,30 la 1RM es 120 kg
const RECTA = [[50, 1], [70, 0.8], [90, 0.6], [110, 0.4]].map(([load, v]) => ({ load, v }));
// Potencia exacta: P = −0,1·L² + 12·L + 40, con máximo de 400 W en 60 kg
const potencia = L => -0.1 * L * L + 12 * L + 40;
const CON_POTENCIA = RECTA.map(r => ({ ...r, p: potencia(r.load) }));

describe('compute: recta carga-velocidad', () => {
  test('calcula 1RM, V0, L0, pendientes y R² de un perfil exacto', () => {
    const r = compute(RECTA, 0.3, 'VMP');
    assert.equal(r.ok, true);
    cerca(r.rm, 120);
    cerca(r.L0, 150);
    cerca(r.V0, 1.5);
    cerca(r.lv.slope, -100);
    cerca(r.vl.slope, -0.01);
    cerca(r.r2, 1);
  });

  test('con datos dispersos usa mínimos cuadrados de la carga sobre la velocidad', () => {
    // A mano: medias v = 0,7 y L = 80; Sxy = −22, Sxx = 0,2, Syy = 2500
    const r = compute([[45, 1], [75, 0.8], [85, 0.6], [115, 0.4]].map(([load, v]) => ({ load, v })), 0.3, 'VMP');
    cerca(r.lv.slope, -110);
    cerca(r.L0, 157);
    cerca(r.rm, 124);
    cerca(r.r2, 484 / 500);
  });

  test('la recta en % de la 1RM da la MVT al 100 %', () => {
    const { vpct } = compute(RECTA, 0.3, 'VMP');
    cerca(vpct.slope * 100 + vpct.int, 0.3);
    cerca(vpct.slope * 50 + vpct.int, 0.9);
  });

  test('bastan dos cargas', () => {
    const r = compute(RECTA.slice(0, 2), 0.3, 'VMP');
    assert.equal(r.ok, true);
    cerca(r.rm, 120);
  });

  test('acepta los textos del formulario, con coma o con punto decimal', () => {
    const r = compute([{ load: '52,5', v: '0,975' }, { load: '90.0', v: '0.6' }, { load: '110', v: '0,4' }], 0.3, 'VMP');
    assert.equal(r.pts[0].load, 52.5);
    cerca(r.rm, 120);
  });
});

describe('compute: 1RM levantada', () => {
  // con MVT 0,45 la recta da 105 kg, pero ya se han levantado 110 kg a 0,40 m/s
  test('si la carga más alta va más lenta que la MVT, esa carga es la 1RM', () => {
    const r = compute(RECTA, 0.45, 'VMP');
    assert.deepEqual([r.rm, r.real, r.vrm], [110, true, 0.4]);
    cerca(r.L0, 150);
    cerca(r.V0, 1.5);
    cerca(r.vpct.slope * 100 + r.vpct.int, 0.4);
  });

  test('también si la recta estimaba más que esa carga', () => {
    const r = compute([{ load: 50, v: 1 }, { load: 90, v: 0.9 }, { load: 110, v: 0.28 }], 0.3, 'VMP');
    assert.ok(r.lv.slope * 0.3 + r.lv.int > 110);
    assert.equal(r.rm, 110);
  });

  test('a la misma velocidad que la MVT o más rápido, la 1RM la estima la recta', () => {
    for (const mvt of [0.4, 0.3]) {
      const r = compute(RECTA, mvt, 'VMP');
      assert.deepEqual([r.real, r.vrm], [false, mvt]);
      cerca(r.rm, 150 - 100 * mvt);
    }
  });

  test('no cuentan las cargas sin marcar, las de velocidad 0 ni una lenta con otra más alta y rápida', () => {
    for (const mas of [{ load: 130, v: 0.1, inc: false }, { load: 130, v: 0 }]) {
      const r = compute([...RECTA, mas], 0.3, 'VMP');
      assert.equal(r.real, false);
    }
    assert.equal(compute([...RECTA, { load: 80, v: 0.2 }], 0.3, 'VMP').real, false);
  });

  test('con la misma carga repetida cuenta el intento más lento', () => {
    const r = compute([...RECTA, { load: 110, v: 0.25 }], 0.3, 'VMP');
    assert.deepEqual([r.rm, r.vrm], [110, 0.25]);
  });
});

describe('compute: qué filas y qué velocidad usa', () => {
  test('una carga desmarcada sale en la gráfica pero no cuenta en el cálculo', () => {
    const r = compute([...RECTA, { load: 100, v: 1.4, inc: false }], 0.3, 'VMP');
    assert.equal(r.pts.length, 5);
    assert.equal(r.used.length, 4);
    cerca(r.rm, 120);
  });

  test('ignora filas vacías, sin carga o sin velocidad', () => {
    const r = compute([...RECTA, { load: '', v: '' }, { load: '', v: '0,5' }, { load: '80', v: '' }, { load: 'abc', v: 1 }], 0.3, 'VMP');
    assert.equal(r.pts.length, 4);
    cerca(r.rm, 120);
  });

  test('con VM usa la columna VM y con VMP la columna VMP', () => {
    const filas = RECTA.map(r => ({ ...r, vm: r.v - 0.1 })); // carga = 140 − 100·VM
    const vm = compute(filas, 0.3, 'VM'), vmp = compute(filas, 0.3, 'VMP');
    assert.equal(vm.vtype, 'VM');
    cerca(vm.rm, 110);
    assert.equal(vmp.vtype, 'VMP');
    cerca(vmp.rm, 120);
  });

  test('un tipo de velocidad desconocido se trata como VMP', () => {
    assert.equal(compute(RECTA, 0.3, undefined).vtype, 'VMP');
  });

  test('el rango de movimiento es la media de las filas marcadas que lo tienen', () => {
    const r = compute([{ ...RECTA[0], rom: '50' }, { ...RECTA[1], rom: '52,5' }, { ...RECTA[2], rom: 90, inc: false }, RECTA[3]], 0.3, 'VMP');
    cerca(r.rom, 51.25);
    assert.ok(Number.isNaN(compute(RECTA, 0.3, 'VMP').rom));
  });

  test('no modifica las filas recibidas', () => {
    const filas = structuredClone(CON_POTENCIA);
    compute(filas, 0.3, 'VMP');
    assert.deepEqual(filas, CON_POTENCIA);
  });
});

describe('compute: perfiles que no se pueden calcular', () => {
  test('sin filas, con una sola carga o sin MVT no hay 1RM, pero tampoco error', () => {
    for (const [filas, mvt] of [[[], 0.3], [RECTA.slice(0, 1), 0.3], [RECTA, NaN], [RECTA, undefined]]) {
      const r = compute(filas, mvt, 'VMP');
      assert.equal(r.ok, false);
      assert.equal(r.rm, undefined);
      assert.ok(!r.bad);
    }
  });

  test('con todas las cargas o todas las velocidades iguales no hay 1RM', () => {
    assert.equal(compute([{ load: 80, v: 0.7 }, { load: 80, v: 0.6 }], 0.3, 'VMP').ok, false);
    assert.equal(compute([{ load: 60, v: 0.7 }, { load: 80, v: 0.7 }], 0.3, 'VMP').ok, false);
  });

  test('si la velocidad sube con la carga, lo marca como perfil incorrecto', () => {
    const r = compute([{ load: 50, v: 0.4 }, { load: 70, v: 0.6 }, { load: 90, v: 0.8 }], 0.3, 'VMP');
    assert.equal(r.ok, false);
    assert.equal(r.bad, true);
  });

  test('si la MVT es mayor que V0, la 1RM saldría negativa y lo marca como incorrecto', () => {
    const r = compute(RECTA, 1.6, 'VMP');
    assert.equal(r.ok, false);
    assert.equal(r.bad, true);
  });
});

describe('compute: potencia', () => {
  test('encuentra la potencia máxima y su carga', () => {
    const r = compute(CON_POTENCIA, 0.3, 'VMP');
    cerca(r.Lp, 60);
    cerca(r.Pmax, 400);
  });

  test('necesita potencia en tres cargas distintas', () => {
    const dos = CON_POTENCIA.map((r, i) => (i < 2 ? r : { ...r, p: '' }));
    const r = compute(dos, 0.3, 'VMP');
    assert.equal(r.ok, true);
    assert.equal(r.qf, null);
    assert.ok(Number.isNaN(r.Pmax));
  });

  test('las filas desmarcadas no cuentan en la potencia', () => {
    const r = compute([...CON_POTENCIA, { load: 100, p: 5000, inc: false }], 0.3, 'VMP');
    assert.equal(r.pw.length, 5);
    cerca(r.Pmax, 400);
  });

  test('descarta un máximo por encima de la 1RM', () => {
    // Máximo en 130 kg, con una 1RM de 120 kg
    const r = compute(RECTA.map(r => ({ ...r, p: 500 - 0.05 * (r.load - 130) ** 2 })), 0.3, 'VMP');
    assert.equal(r.ok, true);
    assert.ok(Number.isNaN(r.Pmax));
    assert.ok(Number.isNaN(r.Lp));
  });

  test('descarta una parábola con mínimo en lugar de máximo', () => {
    const r = compute(RECTA.map(r => ({ ...r, p: 200 + 0.05 * (r.load - 80) ** 2 })), 0.3, 'VMP');
    assert.ok(Number.isNaN(r.Pmax));
  });

  test('sin velocidades también da la potencia máxima', () => {
    const r = compute(CON_POTENCIA.map(({ load, p }) => ({ load, p })), 0.3, 'VMP');
    assert.equal(r.ok, false);
    cerca(r.Pmax, 400);
  });
});
