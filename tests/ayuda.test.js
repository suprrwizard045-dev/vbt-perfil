// Ayuda: lo que se envía al buzón y cómo se añaden las respuestas. Es igual en las dos aplicaciones.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { nuevaApp } = require('./cargar-app');

const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const app = nuevaApp({ athletes: [{ id: 'a1', name: 'Persona Inventada', tests: [] }] });
const env = { v: 'x-1', dev: 'Navegador', err: '' };
const charla = (ms, mas = {}) => ({ id: 'c1', tipo: 'Duda', seen: 0, ms, ...mas });
const mio = (i, ok = true) => ({ i, at: '2026-12-30T10:00:00.000Z', w: '', x: 'Hola', ok });

test('solo se envía el mensaje y los datos técnicos que se anuncian, nada de los deportistas', () => {
  const c = charla([mio('m1', false)]);
  c.otro = 'no debe salir';
  const p = app.ayPay(c, c.ms[0], env);
  assert.deepEqual(Object.keys(p).sort(), ['a', 'app', 'c', 'dev', 'err', 'm', 'tipo', 'v', 'x']);
  assert.doesNotMatch(JSON.stringify(p), /Persona Inventada|no debe salir/);
});

test('una respuesta se añade una sola vez y cuenta como nueva hasta leerla', () => {
  const l = [charla([mio('m1')])], r = { c1: [{ i: 'r1', at: '2026-12-31T08:00:00.000Z', w: 'Claude', x: 'Prueba esto' }] };
  app.ayMerge(l, r); app.ayMerge(l, r);
  assert.equal(l[0].ms.length, 2);
  assert.equal(app.ayNew(l), 1);
  l[0].seen = 1;
  assert.equal(app.ayNew(l), 0);
});

test('se descartan respuestas de quien no toca, vacías o de otra conversación', () => {
  const l = [charla([mio('m1')])];
  app.ayMerge(l, { c1: [{ i: 'r1', w: 'Usuario', x: 'a' }, { i: 'r2', w: 'Claude', x: '' }, { i: 'r3', w: 'constructor', x: 'a' }], c2: [{ i: 'r4', w: 'Claude', x: 'a' }] });
  app.ayMerge(l, null);
  assert.equal(l[0].ms.length, 1);
});

test('si lo guardado está dañado, empieza vacío', () => {
  for (const t of [null, '', '{', '{}', '5', '[null,{"id":1}]']) assert.deepEqual(app.ayRead(t), []);
});

test('la guía y la página de privacidad cuentan qué se envía y quién lo lee', () => {
  assert.match(html, /id="gAyu"/);
  const p = fs.readFileSync(path.join(raiz, 'privacidad.html'), 'utf8');
  assert.match(p, /Mensajes de «Ayuda»/);
  assert.match(p, /Anthropic, porque Claude, su asistente de inteligencia artificial/);
});

test('la política tiene lo que pide la ley y un correo de contacto de verdad, el mismo en todas partes', () => {
  const p = fs.readFileSync(path.join(raiz, 'privacidad.html'), 'utf8');
  for (const x of [/Quién es el responsable/, /base legal/, /Quién lo recibe/, /Cuánto tiempo/, /Tus derechos/, /Agencia Española de Protección de Datos/, /menos de 14 años/]) assert.match(p, x);
  const correo = /mailto:([^"]+)/.exec(p)[1];
  assert.match(correo, /^[^@\s]+@[^@\s]+\.[a-z]+$/i);
  assert.equal(html.split(correo).length - 1, 3);
});

test('la fecha de la política es la misma en la página y en la aplicación, para que avise al cambiar', () => {
  const p = fs.readFileSync(path.join(raiz, 'privacidad.html'), 'utf8');
  assert.equal(/datetime="([^"]+)"/.exec(p)[1], /const PRIV='(\d{4}-\d\d-\d\d)[^']*'/.exec(html)[1]);
});

test('el código que se enseña identifica la conversación sin dar acceso a ella', () => {
  const id = 'c' + '0123456789abcdef'.repeat(2);
  assert.equal(app.ayCode({ id }), '01234567');
});

test('un mensaje que sí ha llegado no se da por fallido porque otro antiguo no salga', () => {
  const l = [charla([mio('viejo', false)]), charla([mio('nuevo')], { id: 'c2' })];
  assert.equal(app.ayLeft?.(l, 'nuevo'), false);
  assert.equal(app.ayLeft?.(l, 'viejo'), true);
});
