// Los papeles firmados (fotos y PDF): cómo se guardan, se copian en Drive y se borran.
// Usa el código real de index.html con un Drive y un navegador de mentira. Datos inventados
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const lineas = html.split(/\r?\n/);
// Trozo de la página que empieza en una línea y acaba en la primera que es igual a «fin»
const trozo = (ini, fin) => { const i = lineas.findIndex(l => l.startsWith(ini)); assert.ok(i >= 0, 'No encuentro ' + ini); return lineas.slice(i, fin ? lineas.indexOf(fin, i) + 1 : i + 1).join('\n'); };
const linea = (...l) => l.map(x => trozo(x)).join('\n');
const PRECARGA = `const LS='datos',inClaude=false,fid='f';
  let athletes=[],dath={},teams=[],slots=[],demo=null,disco={};
  const ls={set(){},get(){return null}},avisos=[],toast=(m,t,f)=>avisos.push(f),window={},document={querySelector:()=>({content:'cliente'})},navigator={};
  const store={put(a){a.updated=later(a.updated)},del(id){dath[id]=Date.now()},status(){},writeLocal(){},failed:false};
  const now=()=>structuredClone({athletes,dath}),dataSig=d=>JSON.stringify([d?.athletes||[],d?.dath||{}]);
  const absorb=d=>{dath={...d.dath,...dath};d.athletes.forEach(a=>{const o=athletes.find(x=>x.id===a.id);if(dath[a.id])return;if(!o)athletes.push(a);else o.cons=joinAt(a.cons,o.cons)});athletes=athletes.filter(a=>!dath[a.id])};
  const refreshAll=()=>{},syncSlot=refreshAll,dropSlots=refreshAll,renderAthletes=refreshAll,update=refreshAll,redoD=refreshAll,show=refreshAll,uid=()=>'u'+(++uid.n);uid.n=0;
  const badData=false,pageData=now,inside=null,wait=refreshAll,hash=x=>x;`;
const crear = new Function('APP', 'PAGE', 'fetch', 'setTimeout', `${PRECARGA}
  ${linea('const fin=', 'const later=', 'const isDate=', 'const RE_DATA=', 'const readData=', 'const joinAt=', 'const RE_DOCS=', 'const DOCK=', 'const DNAME=', 'const b64of=', 'const b64bytes=', 'const CNQ=', 'const CNSIG=', 'const consOf=', 'const putCons=')}
  ${trozo('function cleanCons(', '}')}
  ${trozo('const buildPage=', '};')}
  ${trozo('const file=', '};')}
  ${trozo('const drive=', '};')}
  ${trozo('const docs={', '};')}
  ${trozo('function delAth(', '}')}
  // el almacén del navegador, en memoria
  docs.idb=async(m,f)=>{const r={put:(o,k)=>{disco[k]=o},get:k=>disco[k],getAllKeys:()=>Object.keys(disco),delete:k=>{delete disco[k]}};return f(r)};
  drive.panel=drive.changed=drive.later=()=>{};
  return{docs,drive,file,delAth,consOf,putCons,later,avisos,disco,fichas:()=>athletes,
    poner:l=>{athletes=structuredClone(l)},
    conectar(){Object.assign(drive.c,{on:true,tok:'t',exp:Date.now()+9e6,email:'x'})},
    entrarDemo(){demo={athletes};athletes=[{id:'d1',name:'Ejemplo'}]},salirDemo(){athletes=demo.athletes;demo=null}};`);

// Un Drive con lo justo: buscar, leer, crear, cambiar y mandar a la papelera
function nuevoDrive() {
  const D = { files: [], n: 0, alSubirDatos: null };
  D.papeles = () => D.files.filter(f => f.appProperties.papel).map(f => [f.appProperties.papel, !!f.trashed]);
  D.envejecer = () => D.files.forEach(f => { f.createdTime = '2026-01-01T00:00:00Z'; });
  D.fetch = async (url, o = {}) => {
    const u = new URL(url), id = /\/files\/(\w+)/.exec(u.pathname)?.[1], f = D.files.find(x => x.id === id), json = x => ({ ok: true, json: async () => x });
    const fecha = () => new Date(Date.now() + ++D.n).toISOString();
    if (u.pathname.includes('/upload/')) {
      const t = Buffer.from(await new Response(o.body).arrayBuffer()).toString('latin1');
      if (D.alSubirDatos) { D.alSubirDatos(); D.alSubirDatos = null; }
      if (f) { Object.assign(f, { body: t, modifiedTime: fecha() }); return json(f); }
      const p = t.split('--' + /boundary=(.+)/.exec(o.headers['Content-Type'])[1]).map(x => x.slice(x.indexOf('\r\n\r\n') + 4, -2));
      const n = { id: 'F' + ++D.n, ...JSON.parse(p[1]), body: p[2], createdTime: fecha(), modifiedTime: fecha() };
      D.files.push(n); return json(n);
    }
    if (f && o.method === 'PATCH') { Object.assign(f, JSON.parse(o.body)); return json(f); }
    if (f) return u.searchParams.get('alt') ? { ok: true, text: async () => f.body, arrayBuffer: async () => Uint8Array.from(Buffer.from(f.body, 'latin1')).buffer } : json(f);
    const c = [...u.searchParams.get('q').matchAll(/key='([^']+)' and value='([^']+)'/g)];
    return json({ files: D.files.filter(x => !x.trashed && c.every(([, k, v]) => x.appProperties[k] === v)) });
  };
  return D;
}
const PAGINA = '<script type="application/json" id="pcvDatos"></script><script type="application/json" id="pcvDocs"></script><b id="saveTest"></b>';
// Un dispositivo. «pasar» hace como que ha pasado el tiempo de deshacer
function aparato(D, { app = true, fichas = [] } = {}) {
  const t = [], a = crear(app, PAGINA, D?.fetch, f => { t.push(f); });
  a.poner(fichas); a.pasar = () => t.splice(0).forEach(f => f()); if (D) a.conectar(); return a;
}
const ficha = (id = 'a1') => ({ id, name: 'Ana Ruiz', tests: [], updated: 1 });
const papel = f => ({ id: 'c' + f, at: 10, v: 1, app: 'X', k: 'p', d: '2026-05-05', m: 0, n: 'Ana', by: 'Ana', f: [{ id: f, t: 'image/jpeg' }] });
const firmar = async (x, f, i = 0) => { await x.docs.put(f, 'image/jpeg', new Uint8Array([1, 2, 3])); x.putCons(x.fichas()[i], papel(f)); await x.drive.sync(); };
const borrar = (x, f, i = 0) => { x.putCons(x.fichas()[i], { id: 'c' + f, at: 99, del: 1 }); x.docs.del([f]); };

test('ver un papel en otro dispositivo no lo sube otra vez a Drive', async () => {
  const D = nuevoDrive(), a = aparato(D, { fichas: [ficha(), ficha('a2')] }), b = aparato(D);
  await firmar(a, 'f1'); await b.drive.sync(); await firmar(a, 'f2', 1); await b.drive.sync();
  assert.deepEqual([...(await b.docs.get({ id: 'f2', t: 'image/jpeg' })).u], [1, 2, 3]);
  await b.drive.sync();
  assert.deepEqual(D.papeles(), [['f1', false], ['f2', false]]);
});

test('al borrar un papel se va de este dispositivo y de Drive', async () => {
  const D = nuevoDrive(), a = aparato(D, { fichas: [ficha()] });
  await firmar(a, 'f1'); borrar(a, 'f1'); await a.drive.sync();
  assert.deepEqual(D.papeles(), [['f1', true]]); assert.deepEqual(Object.keys(a.disco), []);
});

test('al borrar el único deportista también se borran sus papeles', async () => {
  const D = nuevoDrive(), a = aparato(D, { fichas: [ficha()] });
  await firmar(a, 'f1'); a.delAth(['a1']); await a.drive.sync();
  assert.deepEqual(D.papeles(), [['f1', false]]); // todavía se puede deshacer
  a.pasar(); await a.drive.sync();
  assert.deepEqual(D.papeles(), [['f1', true]]); assert.deepEqual(Object.keys(a.disco), []);
});

test('si se cierra la aplicación antes, los papeles se borran al volver a abrirla', async () => {
  const D = nuevoDrive(), a = aparato(D, { fichas: [ficha()] });
  await firmar(a, 'f1'); a.delAth(['a1']); await a.drive.sync();
  // se abre otro día: nada en espera, y la limpieza del comienzo
  D.envejecer(); a.docs.hold.clear(); a.drive.swept = false; a.disco[Object.keys(a.disco)[0]].at = 1;
  await a.docs.boot(); await a.drive.sync();
  assert.deepEqual(D.papeles(), [['f1', true]]); assert.deepEqual(Object.keys(a.disco), []);
});

test('un papel borrado con Drive desconectado se borra allí al volver a conectarlo', async () => {
  const D = nuevoDrive(), a = aparato(D, { fichas: [ficha()] });
  await firmar(a, 'f1'); a.drive.off(); borrar(a, 'f1'); D.envejecer();
  a.conectar(); await a.drive.sync();
  assert.deepEqual(D.papeles(), [['f1', true]]);
});

test('entrar en la demostración mientras se copia no borra los papeles de Drive', async () => {
  const D = nuevoDrive(), a = aparato(D, { fichas: [ficha()] });
  await firmar(a, 'f1'); D.envejecer(); a.drive.swept = false;
  a.fichas()[0].nota = 'x'; D.alSubirDatos = () => a.entrarDemo();
  await a.drive.sync();
  assert.deepEqual(D.papeles(), [['f1', false]]);
});

test('deshacer un borrado y entrar en la demostración no pierde el papel', async () => {
  const a = aparato(null, { fichas: [ficha()] });
  await a.docs.put('f1', 'image/jpeg', new Uint8Array([1])); a.putCons(a.fichas()[0], papel('f1'));
  a.delAth(['a1']); a.avisos.pop()(); a.entrarDemo(); a.pasar(); a.salirDemo(); a.pasar();
  assert.equal(a.fichas().length, 1); assert.ok(await a.docs.here('f1'));
});

test('un papel que también es de otra ficha no se borra', async () => {
  const a = aparato(null, { fichas: [ficha(), ficha('a2')] });
  await a.docs.put('f1', 'image/jpeg', new Uint8Array([1])); a.fichas().forEach(x => a.putCons(x, papel('f1')));
  borrar(a, 'f1'); assert.ok(await a.docs.here('f1'));
  borrar(a, 'f1', 1); assert.equal(await a.docs.here('f1'), null);
});

test('en el archivo suelto, un papel borrado no vuelve al guardar el archivo', async () => {
  const a = aparato(null, { app: false, fichas: [ficha()] }); let txt = PAGINA;
  a.file.h = { name: 'x', queryPermission: async () => 'granted', getFile: async () => ({ text: async () => txt }), createWritable: async () => ({ write: async t => { txt = t; }, close() {} }) };
  await a.docs.put('f1', 'image/jpeg', new Uint8Array([1, 2, 3])); a.putCons(a.fichas()[0], papel('f1'));
  assert.equal(await a.file.write(), true); assert.match(txt, /"b":"AQID"/);
  borrar(a, 'f1'); assert.equal(await a.file.write(), true);
  assert.doesNotMatch(txt, /AQID/); assert.equal(a.docs.mem.size, 0); assert.deepEqual(Object.keys(a.disco), []);
});
