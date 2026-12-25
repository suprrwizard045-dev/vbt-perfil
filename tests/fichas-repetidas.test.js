const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { nuevaApp } = require('./cargar-app');

// Datos inventados
const prueba = (id, mas = {}) => ({ id, saved: 1, rows: [{ load: 50, v: 1 }], ...mas });
const atleta = (id, name, mas = {}) => ({ id, name, tests: [], teams: [], updated: 1000, ...mas });
const ids = l => l.map(x => x.id).sort();
const una = (mas = {}) => atleta('a1', 'Ana', { tests: [prueba('t1')], ...mas });
const otra = (mas = {}) => atleta('b2', ' ANA ', { tests: [prueba('t2')], updated: 2000, ...mas });
// Lo que hace la pantalla cuando se confirma que son la misma persona
const unir = estado => { const app = nuevaApp(estado); app.joinAth(...app.estado().athletes); return app; };

describe('al sincronizar', () => {
  test('dos fichas con el mismo nombre no se unen y avisa de las dos', () => {
    const app = nuevaApp({ athletes: [una({ dep: 'Remo' })] });
    app.absorb({ athletes: [otra({ dep: 'Judo' })] });
    const l = app.estado().athletes;
    assert.deepEqual(l.map(a => [a.id, a.dep, ids(a.tests)]), [['a1', 'Remo', ['t1']], ['b2', 'Judo', ['t2']]]);
    assert.deepEqual(app.twins().map(ids), [['a1', 'b2']]);
    assert.deepEqual(l.map(app.nameOf), ['Ana (1)', 'ANA (2)']);
  });

  test('la misma ficha sigue sumando pruebas sin preguntar', () => {
    const app = nuevaApp({ athletes: [una()] });
    app.absorb({ athletes: [una({ tests: [prueba('t3')] })] });
    assert.deepEqual(ids(app.estado().athletes[0].tests), ['t1', 't3']);
    assert.deepEqual(app.twins(), []);
  });

  test('«son personas distintas» llega al otro dispositivo, aunque haya cambios más recientes', () => {
    const movil = nuevaApp({ athletes: [una(), otra()] }), tablet = nuevaApp({ athletes: [una({ updated: 9e15 }), otra({ updated: 9e15 })] });
    movil.setApart(...movil.estado().athletes);
    assert.deepEqual(movil.twins(), []);
    tablet.absorb(movil.copia());
    assert.deepEqual(tablet.twins(), []);
    assert.equal(tablet.estado().athletes.length, 2);
  });

  test('mayúsculas y espacios no distinguen nombres, pero una tilde sí', () => {
    const app = nuevaApp({ athletes: [atleta('a1', 'Ana López'), atleta('b2', ' ANA LÓPEZ '), atleta('c3', 'Ana Lopez'), atleta('d4', 'Ana')] });
    assert.deepEqual(app.twins().map(ids), [['a1', 'b2']]);
  });

  test('con tres iguales, decidir una pareja no decide las demás', () => {
    const app = nuevaApp({ athletes: [una(), otra(), atleta('c3', 'Ana')] });
    app.setApart(...app.estado().athletes.slice(0, 2));
    assert.deepEqual(app.twins().map(ids), [['a1', 'c3'], ['b2', 'c3']]);
  });
});

describe('unir, ya confirmado', () => {
  test('conserva las pruebas y los grupos, y apunta en las notas los datos que no coinciden', () => {
    const a = unir({ athletes: [una({ nac: '2001-02-03', dep: 'Remo', nota: 'Nota A', teams: ['X'] }), otra({ nac: '1989-07-08', dep: 'Remo', nota: 'Nota B', teams: ['Y'] })] }).estado().athletes;
    assert.deepEqual(ids(a), ['a1']);
    assert.deepEqual(ids(a[0].tests), ['t1', 't2']);
    assert.deepEqual([...a[0].teams].sort(), ['X', 'Y']);
    assert.equal(a[0].nac, '1989-07-08');
    assert.equal(a[0].nota, 'Nota A\n\nNota B\n\nDatos de la ficha unida: nacimiento 03/02/2001.');
  });

  test('un peso anotado solo en el perfil no se pierde', () => {
    const a = unir({ athletes: [una({ updated: Date.UTC(2026, 0, 10, 12), peso: 60 }), otra({ updated: Date.UTC(2026, 0, 1, 12), peso: 55, pesos: [{ id: 'm2026-01-01', d: '2026-01-01', kg: 55, at: 1 }] })] }).estado().athletes[0];
    assert.equal(a.peso, 60);
    assert.deepEqual(a.pesos.map(p => p.kg).sort(), [55, 60]);
  });

  test('se conservan dos pesos distintos con el mismo identificador, y repetir la unión no los duplica', () => {
    const p = (d, kg, at) => [{ id: 'base', d, kg, at }], b = otra({ pesos: p('2025-12-01', 60, 2) });
    const app = unir({ athletes: [una({ pesos: p('2025-11-01', 58, 1) }), b] });
    app.absorb({ athletes: [b] }); // otra copia que todavía trae la ficha repetida
    assert.deepEqual(app.estado().athletes[0].pesos.map(p => p.kg).sort(), [58, 60]);
  });

  test('las comparaciones guardadas conservan la prueba', () => {
    const app = unir({ athletes: [una(), otra()], cmpStore: { comparación: [{ a: 'a1', t: 't1' }, { a: 'b2', t: 't2' }] } });
    assert.deepEqual(app.getSeries().map(s => s.t), ['t1', 't2']);
  });

  test('una prueba guardada sin conexión en la ficha unida pasa a la que queda', () => {
    const tablet = unir({ athletes: [una(), otra()] });
    const movil = nuevaApp({ athletes: [una(), otra({ tests: [prueba('t2'), prueba('t3')] })] });
    movil.absorb(tablet.copia());
    assert.deepEqual(ids(movil.estado().athletes), ['a1']);
    assert.deepEqual(ids(movil.estado().athletes[0].tests), ['t1', 't2', 't3']);
  });

  test('de una misma prueba queda la guardada más tarde, y una borrada no vuelve', () => {
    const app = unir({ athletes: [
      una({ tests: [prueba('t1', { saved: 5, notes: 'nueva' })], delTests: ['t2'] }),
      otra({ tests: [prueba('t1', { saved: 2, notes: 'vieja' }), prueba('t2'), prueba('t3')] }),
    ] });
    const { tests, delTests } = app.estado().athletes[0];
    assert.deepEqual(tests.map(t => [t.id, t.notes]).sort(), [['t1', 'nueva'], ['t3', undefined]]);
    assert.deepEqual(delTests, ['t2']);
  });

  test('los datos que le faltan a la más reciente se toman de la otra, sin apuntar nada en las notas', () => {
    const a = unir({ athletes: [una({ talla: 170, dep: 'Remo' }), otra({ talla: null, sexo: 'M' })] }).estado().athletes[0];
    assert.deepEqual([a.talla, a.dep, a.sexo, a.nota], [170, 'Remo', 'M', null]);
  });

  test('con tres iguales, unirlas de una en una las deja en una sola', () => {
    const app = nuevaApp({ athletes: [atleta('c3', 'Ana', { tests: [prueba('t3')] }), otra(), una()] });
    while (app.twins().length) app.joinAth(...app.twins()[0]);
    const l = app.estado().athletes;
    assert.deepEqual(ids(l), ['a1']);
    assert.deepEqual(ids(l[0].tests), ['t1', 't2', 't3']);
    assert.deepEqual([...l[0].from].sort(), ['b2', 'c3']);
  });

  test('lo que está abierto en pantalla pasa a la ficha que queda', () => {
    const { sigOf, isSaved } = nuevaApp();
    const pestaña = { curAth: 'b2', curTest: 't2', rows: [{ load: '50', v: '1' }] };
    const e = unir({
      athletes: [una(), otra()], curAth: 'b2', editId: 'b2', hSel: [{ a: 'b2', t: 't2' }],
      slots: [{ ...pestaña, sig: sigOf(pestaña) }, { ...pestaña, sig: 'otra' }],
    }).estado();
    assert.deepEqual([e.curAth, e.editId, e.hSel[0].a, ...e.slots.map(s => s.curAth)], Array(5).fill('a1'));
    // la que estaba guardada sigue constando como guardada y la que tenía cambios, como pendiente
    assert.deepEqual(e.slots.map(isSaved), [true, false]);
  });

  test('la unión llega al otro dispositivo aunque el reloj de la ficha unida fuera adelantado', () => {
    const b = otra({ updated: 9e15 });
    const tablet = unir({ athletes: [una(), b] });
    const movil = nuevaApp({ athletes: [una(), b] });
    movil.absorb(tablet.copia());
    assert.deepEqual(ids(movil.estado().athletes), ['a1']);
    assert.deepEqual(movil.twins(), []);
  });

  test('si dos dispositivos unen por separado eligiendo cada uno una ficha, no se pierde ninguna prueba', () => {
    const tablet = unir({ athletes: [una(), otra()] });
    const movil = unir({ athletes: [otra({ updated: 9e15 }), una({ tests: [prueba('t1'), prueba('t4')] })] });
    const antes = tablet.copia();
    tablet.absorb(movil.copia());
    movil.absorb(antes);
    for (const app of [tablet, movil]) {
      assert.equal(app.estado().athletes.length, 1);
      assert.deepEqual(ids(app.estado().athletes[0].tests), ['t1', 't2', 't4']);
    }
  });

  test('si la ficha unida se edita después en otro dispositivo, vuelve a preguntar sin perder nada', () => {
    const tablet = unir({ athletes: [una(), otra()] });
    const movil = nuevaApp({ athletes: [una(), otra({ tests: [prueba('t2'), prueba('t3')], updated: 9e15 })] });
    movil.absorb(tablet.copia());
    assert.deepEqual(movil.twins().map(ids), [['a1', 'b2']]);
    movil.joinAth(...movil.twins()[0]);
    assert.deepEqual(ids(movil.estado().athletes), ['a1']);
    assert.deepEqual(ids(movil.estado().athletes[0].tests), ['t1', 't2', 't3']);
  });

  // Fallo conocido: se ve en el resultado sin que el comando falle. Al corregirlo, quita «todo»
  test('al volver a unir la misma ficha, su nota no se repite', { todo: 'la nota de la ficha unida queda escrita dos veces' }, () => {
    const a = una({ nota: 'Nota A' }), b = otra({ nota: 'Nota B' });
    const tablet = unir({ athletes: [a, b] });
    const movil = nuevaApp({ athletes: [a, { ...b, updated: 9e15 }] }); // editada en el móvil después de unirla en la tablet
    movil.absorb(tablet.copia());
    movil.joinAth(...movil.twins()[0]);
    assert.equal(movil.estado().athletes[0].nota, 'Nota A\n\nNota B');
  });
});

describe('añadir datos de otro archivo', () => {
  test('con dos fichas iguales en la copia, no las mezcla', () => {
    const app = nuevaApp();
    app.mergeCopy({ athletes: [una(), otra()] });
    app.mergeCopy({ athletes: [una(), otra()] });
    assert.deepEqual(app.estado().athletes.map(a => [a.id, ids(a.tests)]), [['a1', ['t1']], ['b2', ['t2']]]);
  });

  test('con varias iguales en la aplicación, no elige una al azar', () => {
    const app = nuevaApp({ athletes: [una(), otra()] });
    app.mergeCopy({ athletes: [atleta('c3', 'Ana', { tests: [prueba('t9')] })] });
    assert.deepEqual(ids(app.estado().athletes), ['a1', 'b2', 'c3']);
  });

  test('con una sola en cada lado, une por el nombre', () => {
    const app = nuevaApp({ athletes: [una()] });
    app.mergeCopy({ athletes: [otra({ tests: [prueba('t2', { rows: [{ load: 70, v: 0.8 }] })] })] });
    assert.deepEqual(ids(app.estado().athletes[0].tests), ['t1', 't2']);
  });
});
