// Saca de index.html las funciones que se quieren probar, tal y como están, sin abrir la página.
// Así se prueba el código real de la aplicación y no una copia.
const fs = require('node:fs');
const path = require('node:path');

const lineas = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').split(/\r?\n/);

// Lo que se prueba. Las funciones y constantes que estas necesiten se añaden solas
const PROBADAS = ['compute', 'absorb', 'twins', 'joinAth', 'setApart', 'nameOf', 'getSeries', 'sigOf', 'isSaved', 'mergeCopy',
  'slotFromTest', 'testFromState', 'later', 'setPeso', 'fdate'];

// Memoria de la aplicación y piezas que en la página dependen de los desplegables de «Comparar»
// (aquí, una sola comparación con todas las pruebas) o que guardan los datos (aquí, solo en memoria)
const PREPARACION = `
  let {athletes=[],teams=[],tlog={},dath={},gmeta={},slots=[],hSel=[],curAth=null,editId=null,cmpStore={}}=estado;
  const cmpKey=()=>'comparación',testsOf=a=>a.tests;
  const store={put(a){a.updated=later(a.updated)},del(id,at){dath[id]=Math.max(Date.now(),at||0)}};`;
const PREPARADAS = ['cmpKey', 'testsOf', 'store'];
// Constantes que se definen en la misma línea que otra: se saca la línea entera
const JUNTAS = { isUni: 'UNI', LEGO: 'LEG' };

// Dónde empieza cada función o constante de primer nivel
const inicio = new Map();
lineas.forEach((l, i) => {
  const m = /^(?:function (\w+)\(|const (\w+)=)/.exec(l);
  if (m && !inicio.has(m[1] || m[2])) inicio.set(m[1] || m[2], i);
});

for (const [n, con] of Object.entries(JUNTAS)) inicio.set(n, inicio.get(con));

// Una función acaba en la primera línea que es solo «}»; una constante, en la primera que termina en «;».
// Las que caben en una línea acaban en esa misma línea.
function extraer(nombre) {
  const ini = inicio.get(nombre);
  if (ini === undefined) throw new Error(`No encuentro «${nombre}» en index.html. Si ha cambiado de nombre, actualiza tests/cargar-app.js`);
  const esFuncion = lineas[ini].startsWith('function');
  let fin = ini;
  if (esFuncion ? !lineas[ini].endsWith('}') : !/;(\s*\/\/.*)?$/.test(lineas[ini])) {
    do fin++; while (fin < lineas.length && !(esFuncion ? lineas[fin] === '}' : lineas[fin].endsWith(';')));
  }
  return lineas.slice(ini, fin + 1).join('\n');
}

const trozos = new Map();
const pendientes = [...PROBADAS];
while (pendientes.length) {
  const n = pendientes.pop(), nombre = JUNTAS[n] || n;
  if (trozos.has(nombre)) continue;
  const trozo = extraer(nombre);
  trozos.set(nombre, trozo);
  // nombres que usa, sin contar propiedades (.nombre)
  for (const [n] of trozo.matchAll(/(?<![\w$.]|\.\.\.)\b[A-Za-z_]\w*|(?<=\.\.\.)[A-Za-z_]\w*/g)) {
    if (inicio.has(n) && !PREPARADAS.includes(n)) pendientes.push(n);
  }
}
// en el mismo orden que en la página
const codigo = [...trozos.keys()].sort((a, b) => inicio.get(a) - inicio.get(b)).map(n => trozos.get(n)).join('\n');

const crear = new Function('estado', `${PREPARACION}
  ${codigo}
  return {
    ${PROBADAS.join()},
    estado: () => ({athletes,teams,tlog,dath,gmeta,slots,hSel,curAth,editId}),
    // lo que se copia a Drive
    copia: () => JSON.parse(JSON.stringify({athletes,teams,tlog,dath,gmeta})),
  };`);

// Devuelve una aplicación nueva, con su propia memoria (como si fuera un dispositivo distinto)
const nuevaApp = (estado = {}) => crear(structuredClone(estado));

module.exports = { nuevaApp };
