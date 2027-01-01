// Consentimiento del deportista: la hoja, la firma y cómo viaja entre dispositivos. Datos inventados
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { nuevaApp } = require('./cargar-app');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const firmado = (mas = {}) => ({ id: 'c1', at: 10, v: 1, app: 'Performance Lab', k: 's', d: '2026-05-04', ts: 1777900000000, m: 0, n: 'Ana Ruiz', by: 'Ana Ruiz', r: 'Club Prueba', c: 'hola@ejemplo.es', h: 'Un año', o: '', po: 0, sig: 'M10 10L50 90L120 30', ...mas });
const papel = (mas = {}) => ({ id: 'c2', at: 10, v: 1, app: 'VBT Perfil', k: 'p', d: '2026-05-05', m: 1, n: 'Leo', by: 'Eva Gil', q: 'm', f: [{ id: 'f1', t: 'image/jpeg' }], ...mas });
const ana = (mas = {}) => ({ id: 'a1', name: 'Ana Ruiz', tests: [], teams: [], updated: 1000, ...mas });

test('el texto de una versión publicada no cambia: quien firmó aceptó ese y no otro', () => {
  const { CNTX } = nuevaApp(), c = { n: 'N', r: 'R', c: 'C', h: 'H', o: 'O' };
  const t = [0, 1].flatMap(m => ['VBT Perfil', 'Performance Lab'].flatMap(app => [CNTX[1]({ ...c, m, app }), CNTX[1]({ ...c, m, app, o: '' })]));
  // si falla, no cambies esta huella: deja cnText1 como estaba y crea cnText2
  assert.equal(createHash('sha256').update(JSON.stringify(t)).digest('hex').slice(0, 16), '20f5f731d1cb6fea');
});

test('la hoja tiene lo que pide la norma y la de menores va dirigida a su familia', () => {
  const { CNTX } = nuevaApp();
  for (const m of [0, 1]) {
    const t = CNTX[1]({ ...firmado(), m }), s = JSON.stringify(t);
    for (const x of ['Club Prueba', 'hola@ejemplo.es', 'Un año', 'datos de salud', 'consentimiento explícito', 'retirar este consentimiento', 'Agencia Española de Protección de Datos', 'Firmar es voluntario', 'Google Drive', 'pruebas de fuerza y de salto']) assert.ok(s.includes(x), x);
    assert.equal(/patria potestad/.test(s), !!m);
    assert.equal(t.secs[0][0], m ? 'Explicado para Ana Ruiz' : 'Quién guarda los datos');
  }
  assert.doesNotMatch(JSON.stringify(CNTX[1](firmado({ app: 'VBT Perfil' }))), /salto/);
});

test('compartir los resultados con otros es un permiso aparte', () => {
  const { CNTX } = nuevaApp();
  assert.equal(CNTX[1](firmado()).perm.length, 1);
  assert.match(CNTX[1](firmado({ o: 'el cuerpo técnico' })).perm[1], /el cuerpo técnico/);
});

test('un consentimiento dañado o manipulado no se acepta', () => {
  const { cleanCons } = nuevaApp(), MAL = '"><img src=x onerror=alert(1)>';
  assert.deepEqual(cleanCons(firmado()), firmado());
  assert.deepEqual(cleanCons(papel()), papel());
  for (const c of [null, {}, firmado({ id: MAL }), firmado({ sig: 'M1 1' + MAL }), firmado({ sig: '' }), firmado({ d: MAL }), firmado({ k: 'x' }), firmado({ v: 0 }), papel({ f: [] }), papel({ f: [{ id: "x' or name contains '", t: 'image/jpeg' }] }), papel({ f: [{ id: 'f1', t: 'text/html' }] })]) assert.equal(cleanCons(c), null);
  assert.equal(cleanCons(firmado({ out: MAL })).out, undefined);
});

test('la ficha no necesita consentimiento', () => {
  const { consOf } = nuevaApp();
  assert.deepEqual(consOf(ana()), []);
  assert.deepEqual(consOf(null), []);
});

test('entre dispositivos se suman; la retirada y el borrado más recientes mandan', () => {
  const movil = nuevaApp({ athletes: [ana({ cons: [firmado({ at: 20, out: '2026-06-01' })], updated: 2000 })] });
  const tablet = nuevaApp({ athletes: [ana({ cons: [firmado(), papel()], updated: 3000 })] });
  const a = movil.copia(), b = tablet.copia(); movil.absorb(b); tablet.absorb(a);
  for (const x of [movil, tablet]) {
    const l = x.consOf(x.estado().athletes[0]);
    assert.deepEqual(l.map(c => [c.id, c.out]), [['c2', undefined], ['c1', '2026-06-01']]);
  }
  assert.equal(movil.dataSig(movil.copia()), tablet.dataSig(tablet.copia()));
  movil.absorb({ athletes: [ana({ cons: [{ id: 'c2', at: 99, del: 1 }] })] });
  assert.deepEqual(movil.consOf(movil.estado().athletes[0]).map(c => c.id), ['c1']);
});

test('al unir dos fichas de la misma persona quedan los consentimientos de las dos', () => {
  const app = nuevaApp({ athletes: [ana({ cons: [firmado()] }), ana({ id: 'a2', cons: [papel()] })] }), [x, y] = app.estado().athletes;
  app.joinAth(x, y);
  assert.deepEqual(app.consOf(app.estado().athletes[0]).map(c => c.id).sort(), ['c1', 'c2']);
});

test('se recuperan de una copia, sin pisar uno más reciente ni aceptar los dañados', () => {
  const app = nuevaApp({ athletes: [ana({ cons: [firmado({ at: 50, out: '2026-06-01' })] })] });
  app.mergeCopy({ athletes: [ana({ cons: [firmado(), papel(), { id: 'c3' }] })] });
  const l = app.consOf(app.estado().athletes[0]);
  assert.deepEqual(l.map(c => [c.id, c.out]), [['c2', undefined], ['c1', '2026-06-01']]);
});

test('no van en el CSV que se comparte', () => {
  const app = nuevaApp({ athletes: [ana({ cons: [firmado({ r: 'ClubSecreto' })] })] });
  const t = app.shText(app.estado().athletes, { notes: true });
  assert.match(t, /Ana Ruiz/);
  assert.doesNotMatch(t, /ClubSecreto|M10 10/);
});

test('la firma guarda solo el dibujo', () => {
  const { cnDraw, cleanCons } = nuevaApp();
  const s = cnDraw([[[10, 10], [50, 90]], [[5, 5]]]);
  assert.equal(s, 'M10 10L50 90M5 5L5 5');
  assert.ok(cleanCons(firmado({ sig: s })));
});

test('el PDF se crea con la firma y los datos, y también la hoja en blanco para imprimir', async () => {
  const app = nuevaApp();
  for (const c of [firmado({ o: 'el club', po: 1 }), firmado({ m: 1, q: 'm', by: 'Eva Gil', out: '2026-06-01' }), { v: 1, app: 'VBT Perfil', n: 'Leo', m: 1, r: 'Club', c: 'x@y.es', h: 'Un año', o: '' }]) {
    const u = await app.consPdf(c), s = Buffer.from(u).toString('latin1');
    assert.equal(s.slice(0, 5), '%PDF-');
    assert.match(s, /%%EOF\s*$/);
    assert.ok(!/NaN|undefined/.test(s));
  }
});

test('un archivo que se abre en otro ordenador lleva dentro los papeles', () => {
  assert.match(html, /<script type="application\/json" id="pcvDocs"><\/script>/);
  assert.match(html, /replace\(RE_DOCS,/);
});

test('la política cuenta que se guardan consentimientos y dónde', () => {
  const p = fs.readFileSync(path.join(__dirname, '..', 'privacidad.html'), 'utf8');
  for (const x of [/consentimiento firmado/i, /padre, madre o tutor/, /no van en el CSV/]) assert.match(p, x);
});
