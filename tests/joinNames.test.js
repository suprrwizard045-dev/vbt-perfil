const { test, describe, before, after, mock } = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp } = require('./cargar-app.js');

const AHORA = Date.UTC(2026, 0, 15, 12); // la hora se fija para que el resultado no dependa del día
before(() => mock.timers.enable({ apis: ['Date'], now: AHORA }));
after(() => mock.timers.reset());

const prueba = (id, mas = {}) => ({ id, saved: 1, rows: [{ load: 50, v: 1 }], ...mas });
const atleta = (id, name, mas = {}) => ({ id, name, tests: [], teams: [], updated: 1000, ...mas });
const unir = estado => { const app = nuevaApp(estado); app.joinNames(); return app.estado(); };
const ids = lista => lista.map(x => x.id).sort();

describe('joinNames: a quién une', () => {
  test('une dos deportistas con el mismo nombre y conserva todas las pruebas', () => {
    const e = unir({ athletes: [atleta('a1', 'Ana', { tests: [prueba('t1')] }), atleta('b2', 'Ana', { tests: [prueba('t2')] })] });
    assert.deepEqual(ids(e.athletes), ['a1']);
    assert.deepEqual(ids(e.athletes[0].tests), ['t1', 't2']);
  });

  test('no distingue mayúsculas ni espacios alrededor', () => {
    assert.equal(unir({ athletes: [atleta('a1', 'Ana López'), atleta('b2', '  ANA LÓPEZ ')] }).athletes.length, 1);
  });

  test('no une nombres distintos, tampoco si solo cambia una tilde', () => {
    const antes = { athletes: [atleta('a1', 'Ana López'), atleta('b2', 'Ana Lopez'), atleta('c3', 'Ana')] };
    const e = unir(antes);
    assert.deepEqual(e.athletes, antes.athletes);
    assert.deepEqual(e.dath, {});
  });

  test('une tres o más repetidos en uno', () => {
    const e = unir({ athletes: ['c3', 'a1', 'b2'].map(id => atleta(id, 'Ana', { tests: [prueba('t-' + id)] })) });
    assert.deepEqual(ids(e.athletes), ['a1']);
    assert.deepEqual(ids(e.athletes[0].tests), ['t-a1', 't-b2', 't-c3']);
    assert.deepEqual([...e.athletes[0].from].sort(), ['b2', 'c3']);
  });

  test('se queda siempre el mismo identificador, venga en el orden que venga', () => {
    const l = [atleta('b2', 'Ana', { updated: 9000 }), atleta('a1', 'Ana')];
    assert.equal(unir({ athletes: l }).athletes[0].id, 'a1');
    assert.equal(unir({ athletes: l.toReversed() }).athletes[0].id, 'a1');
  });

  test('sin deportistas no hace nada', () => {
    assert.deepEqual(unir({}).athletes, []);
  });
});

describe('joinNames: qué datos quedan', () => {
  test('en el perfil manda el modificado más tarde y los huecos se rellenan con el otro', () => {
    const e = unir({ athletes: [
      atleta('a1', 'Ana', { updated: 1000, peso: 60, talla: 170, dep: 'Remo' }),
      atleta('b2', 'Ana', { updated: 2000, peso: 62, talla: null }),
    ] });
    const { peso, talla, dep } = e.athletes[0];
    assert.deepEqual({ peso, talla, dep }, { peso: 62, talla: 170, dep: 'Remo' });
  });

  test('suma los grupos sin repetirlos', () => {
    const e = unir({ athletes: [atleta('a1', 'Ana', { teams: ['Sub-20', 'Élite'] }), atleta('b2', 'Ana', { teams: ['Élite', 'Remo'] })] });
    assert.deepEqual([...e.athletes[0].teams].sort(), ['Remo', 'Sub-20', 'Élite'].sort());
  });

  test('de una misma prueba se queda la guardada más tarde', () => {
    const e = unir({ athletes: [
      atleta('a1', 'Ana', { tests: [prueba('t1', { saved: 5, notes: 'nueva' })] }),
      atleta('b2', 'Ana', { tests: [prueba('t1', { saved: 2, notes: 'vieja' })] }),
    ] });
    assert.deepEqual(e.athletes[0].tests.map(t => t.notes), ['nueva']);
  });

  test('una prueba borrada no vuelve', () => {
    const e = unir({ athletes: [atleta('a1', 'Ana', { delTests: ['t1'] }), atleta('b2', 'Ana', { tests: [prueba('t1'), prueba('t2')] })] });
    assert.deepEqual(ids(e.athletes[0].tests), ['t2']);
    assert.deepEqual(e.athletes[0].delTests, ['t1']);
  });

  test('suma el historial de peso', () => {
    const e = unir({ athletes: [
      atleta('a1', 'Ana', { pesos: [{ id: 'm2026-01-01', d: '2026-01-01', kg: 60, at: 1 }] }),
      atleta('b2', 'Ana', { pesos: [{ id: 'm2026-01-08', d: '2026-01-08', kg: 61, at: 2 }] }),
    ] });
    assert.deepEqual(e.athletes[0].pesos.map(p => p.kg).sort(), [60, 61]);
  });

  test('al guardar tras la unión, el peso del perfil es el último del historial', () => {
    const app = nuevaApp({ athletes: [
      atleta('a1', 'Ana', { updated: 2000, peso: 60, pesos: [{ id: 'm2026-01-01', d: '2026-01-01', kg: 60, at: 1 }] }),
      atleta('b2', 'Ana', { updated: 1000, peso: 61, pesos: [{ id: 'm2026-01-08', d: '2026-01-08', kg: 61, at: 2 }] }),
    ] });
    app.joinNames();
    app.absorb({}); // la aplicación lo hace al guardar, justo después de unir
    assert.equal(app.estado().athletes[0].peso, 61);
  });

  test('anota el borrado del repetido y la fecha del cambio, aunque otro reloj vaya adelantado', () => {
    const futuro = AHORA + 5000;
    const e = unir({ athletes: [atleta('a1', 'Ana'), atleta('b2', 'Ana', { updated: futuro })] });
    assert.equal(e.athletes[0].updated, AHORA);
    assert.deepEqual(e.dath, { b2: futuro });
  });
});

describe('joinNames: lo que está abierto en pantalla', () => {
  test('la pestaña, la ficha y la selección del repetido pasan al que queda', () => {
    const { sigOf } = nuevaApp();
    const pestaña = { curAth: 'b2', curTest: 't2', rows: [{ load: '50', v: '1' }] };
    const e = unir({
      athletes: [atleta('a1', 'Ana'), atleta('b2', 'Ana', { tests: [prueba('t2')] })],
      slots: [{ ...pestaña, sig: sigOf(pestaña) }, { ...pestaña, sig: 'otra' }],
      hSel: [{ a: 'b2', t: 't2' }], curAth: 'b2', editId: 'b2',
    });
    assert.deepEqual([e.curAth, e.editId, e.hSel[0].a, e.slots[0].curAth, e.slots[1].curAth], ['a1', 'a1', 'a1', 'a1', 'a1']);
    // la que estaba guardada sigue constando como guardada y la que tenía cambios, como pendiente
    const { isSaved } = nuevaApp();
    assert.deepEqual(e.slots.map(isSaved), [true, false]);
  });
});

describe('sincronizar entre dos dispositivos', () => {
  const sincronizar = (app, copia) => { app.absorb(copia); app.joinNames(); };

  test('los dos acaban con el mismo deportista y las mismas pruebas', () => {
    const movil = nuevaApp({ athletes: [atleta('b2', 'Ana', { tests: [prueba('t2')] })] });
    const tablet = nuevaApp({ athletes: [atleta('a1', 'ana', { tests: [prueba('t1')] })] });
    sincronizar(tablet, movil.copia());
    sincronizar(movil, tablet.copia());
    for (const app of [movil, tablet]) {
      assert.deepEqual(ids(app.estado().athletes), ['a1']);
      assert.deepEqual(ids(app.estado().athletes[0].tests), ['t1', 't2']);
    }
  });

  test('repetir la sincronización no cambia nada', () => {
    const app = nuevaApp({ athletes: [atleta('a1', 'Ana', { tests: [prueba('t1')] }), atleta('b2', 'Ana', { tests: [prueba('t2')] })] });
    app.joinNames();
    const una = app.copia();
    sincronizar(app, una);
    assert.deepEqual(app.copia(), una);
  });

  test('una prueba guardada sin conexión en el repetido, antes de la unión, no se pierde', () => {
    const a = atleta('a1', 'Ana', { tests: [prueba('t1')] }), b = atleta('b2', 'Ana', { tests: [prueba('t2')] });
    const tablet = nuevaApp({ athletes: [a, b] });
    tablet.joinNames();
    const movil = nuevaApp({ athletes: [a, { ...b, tests: [prueba('t2'), prueba('t3')], updated: AHORA - 1 }] });
    sincronizar(movil, tablet.copia());
    assert.deepEqual(ids(movil.estado().athletes), ['a1']);
    assert.deepEqual(ids(movil.estado().athletes[0].tests), ['t1', 't2', 't3']);
  });

  test('y si se guardó después de la unión, tampoco', () => {
    const a = atleta('a1', 'Ana', { tests: [prueba('t1')] }), b = atleta('b2', 'Ana', { tests: [prueba('t2')] });
    const tablet = nuevaApp({ athletes: [a, b] });
    tablet.joinNames();
    const movil = nuevaApp({ athletes: [a, { ...b, tests: [prueba('t2'), prueba('t3')], updated: AHORA + 1 }] });
    sincronizar(movil, tablet.copia());
    assert.deepEqual(ids(movil.estado().athletes), ['a1']);
    assert.deepEqual(ids(movil.estado().athletes[0].tests), ['t1', 't2', 't3']);
  });
});

// Fallos encontrados al escribir estas pruebas. Describen lo que debería pasar y todavía no pasa:
// «todo» hace que se vean en el resultado sin que el comando falle. Al corregir uno, quita su «todo».
describe('fallos conocidos', () => {
  test('un peso anotado solo en el perfil no se pierde al unirlo con uno que tiene historial', { todo: 'el peso se sustituye por uno más antiguo' }, () => {
    const app = nuevaApp({ athletes: [
      atleta('a1', 'Ana', { updated: Date.UTC(2026, 0, 10), peso: 60 }), // datos anteriores al historial de peso
      atleta('b2', 'Ana', { updated: Date.UTC(2026, 0, 1), peso: 55, pesos: [{ id: 'm2026-01-01', d: '2026-01-01', kg: 55, at: 1 }] }),
    ] });
    app.joinNames();
    app.absorb({}); // la aplicación lo hace al guardar, justo después de unir
    assert.equal(app.estado().athletes[0].peso, 60);
  });

  test('se conservan los dos pesos iniciales cuando cada deportista tenía el suyo', { todo: 'los dos llevan el identificador «base» y solo queda uno' }, () => {
    const e = unir({ athletes: [
      atleta('a1', 'Ana', { pesos: [{ id: 'base', d: '2025-11-01', kg: 58, at: 1 }] }),
      atleta('b2', 'Ana', { pesos: [{ id: 'base', d: '2025-12-01', kg: 60, at: 2 }] }),
    ] });
    assert.deepEqual(e.athletes[0].pesos.map(p => p.kg).sort(), [58, 60]);
  });

  test('una comparación guardada conserva la prueba del deportista unido', { todo: 'la comparación sigue apuntando al identificador antiguo y la prueba desaparece de ella' }, () => {
    const app = nuevaApp({
      athletes: [atleta('a1', 'Ana', { tests: [prueba('t1')] }), atleta('b2', 'Ana', { tests: [prueba('t2')] })],
      cmpStore: { comparación: [{ a: 'a1', t: 't1' }, { a: 'b2', t: 't2' }] },
    });
    assert.equal(app.getSeries().length, 2);
    app.joinNames();
    assert.deepEqual(app.getSeries().map(s => s.t), ['t1', 't2']);
  });
});
