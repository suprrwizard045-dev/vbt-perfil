// Saca de index.html las funciones que se quieren probar, tal y como están, sin abrir la página.
// Así se prueba el código real de la aplicación y no una copia.
const fs = require('node:fs');
const path = require('node:path');

const lineas = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').split(/\r?\n/);

// Declaraciones de index.html que se prueban y las que ellas necesitan
const NOMBRES = [
  'num', 'fin', 'byId', 'today',
  'linreg', 'quadfit', 'compute',
  'rowsWithData', 'sigOf', 'isSaved', 'MAXROWS',
  'isoDay', 'pLog', 'syncPeso',
  'mergeAth', 'intoAth', 'absorb', 'joinNames', 'getSeries',
];

// Una función acaba en la primera línea que es solo «}»; una constante, en la primera que termina en «;».
// Las que caben en una línea acaban en esa misma línea.
function extraer(nombre) {
  const ini = lineas.findIndex(l => l.startsWith(`function ${nombre}(`) || l.startsWith(`const ${nombre}=`));
  if (ini < 0) throw new Error(`No encuentro «${nombre}» en index.html. Si ha cambiado de nombre, actualiza NOMBRES en tests/cargar-app.js`);
  const esFuncion = lineas[ini].startsWith('function');
  let fin = ini;
  if (esFuncion ? !lineas[ini].endsWith('}') : !/;(\s*\/\/.*)?$/.test(lineas[ini])) {
    do fin++; while (fin < lineas.length && !(esFuncion ? lineas[fin] === '}' : lineas[fin].endsWith(';')));
  }
  return lineas.slice(ini, fin + 1).join('\n');
}

const codigo = NOMBRES.map(extraer).join('\n');

// Devuelve una aplicación nueva, con su propia memoria (como si fuera un dispositivo distinto)
function nuevaApp(estado = {}) {
  return new Function('estado', `
    let {athletes=[],teams=[],tlog={},dath={},gmeta={},slots=[],hSel=[],curAth=null,editId=null,cmpStore={}}=estado;
    // en la página salen de los desplegables de «Comparar»; aquí, una sola comparación con todas las pruebas
    const cmpKey=()=>'comparación',testsOf=a=>a.tests;
    ${codigo}
    return {
      compute, absorb, joinNames, getSeries, sigOf, isSaved,
      estado: () => ({athletes,teams,tlog,dath,gmeta,slots,hSel,curAth,editId}),
      // lo que se copia a Drive
      copia: () => JSON.parse(JSON.stringify({athletes,teams,tlog,dath,gmeta})),
    };`)(structuredClone(estado));
}

module.exports = { nuevaApp };
