/* Corre el servidor contra una base SQLite en memoria y le provoca fallas. */
import test from 'node:test'; import a from 'node:assert/strict'; import fs from 'node:fs'; import { registerHooks } from 'node:module'; import { DatabaseSync } from 'node:sqlite';
registerHooks({ load: (u, c, sig) => u.split('?')[0].endsWith('.sql') ? { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(fs.readFileSync(new URL(u.split('?')[0]), 'utf8')) } : sig(u, c) });
const B = 'https://sitio.example', silencio = () => {}; console.error = console.warn = console.log = silencio;
function base(db = new DatabaseSync(':memory:')) {
  const D = { db, falla: () => null, n: 0, escrituras: 0 };
  const corre = q => { const s = db.prepare(q.sql), r = /^\s*SELECT|RETURNING/i.test(q.sql) ? { results: s.all(...q.args), meta: {} } : { results: [], meta: { changes: Number(s.run(...q.args).changes) } }; D.escrituras += r.meta.changes || 0; return r };
  const ver = L => { D.n++; const e = D.falla(L.map(q => q.sql).join(';')); if (e) throw new Error(e) };
  const P = (sql, args = []) => { let n = 0; const real = sql.replace(/\?(?!\d)/g, () => '?' + ++n), q = { sql: real, args, bind: (...x) => P(sql, x), all: async () => { ver([q]); return corre(q) }, run: async () => { ver([q]); return corre(q) }, first: async () => { ver([q]); return corre(q).results[0] ?? null } }; return q };
  D.prepare = P; D.batch = async L => { ver(L); db.exec('BEGIN'); try { const r = L.map(corre); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e } }; return D;
}
function cache() { const M = new Map(), k = r => typeof r === 'string' ? r : r.url; return { M, match: async r => M.get(k(r))?.clone(), put: async (r, x) => { M.set(k(r), new Response(await x.text(), { headers: x.headers })) }, delete: async r => M.delete(k(r)) } }
let v = 0; const isolate = async () => (await import('../src/index.js?v=' + ++v)).default;
const pide = async (w, DB, p = '/api/estado', o = {}) => { const t = [], r = await w.fetch(new Request(B + p, o), { DB, TURNSTILE_SITIO: 'x' }, { waitUntil: x => t.push(x) }); await Promise.all(t); return r };
const lista = async () => { globalThis.caches = { default: cache() }; const DB = base(), w = await isolate(); a.equal((await pide(w, DB)).status, 200); return { DB, w } };
const aer = DB => DB.db.prepare("SELECT COUNT(*) n FROM reportes WHERE id LIKE 'aer%' OR id LIKE 'noc%'").get().n;

test('una base vacía se arma sola y carga los puntos', async () => { const { DB } = await lista(); a.ok(aer(DB) > 90); a.ok(DB.db.prepare("SELECT 1 FROM config WHERE clave='datos'").get()) });
test('un servidor nuevo lee poco y no vuelve a escribir', async () => { const { DB } = await lista(); caches.default.M.clear(); DB.n = DB.escrituras = 0; a.equal((await pide(await isolate(), DB)).status, 200); a.equal(DB.n, 2); a.equal(DB.escrituras, 0) });
test('no revive un punto que sacó el equipo', async () => { const { DB } = await lista(); DB.db.exec("DELETE FROM reportes WHERE id='aer2712sl1'"); await pide(await isolate(), DB); a.equal(DB.db.prepare("SELECT COUNT(*) n FROM reportes WHERE id='aer2712sl1'").get().n, 0) });
test('un servicio del equipo se publica una vez y no vuelve si lo quitan', async () => { const { DB } = await lista(), n = () => DB.db.prepare("SELECT COUNT(*) n FROM avisos WHERE id='5e70000000000002' AND tipo='servicio' AND estado='aprobado' AND telefono='0981 133 026'").get().n; a.equal(n(), 1); DB.db.exec("DELETE FROM avisos; DELETE FROM config WHERE clave='datos'"); caches.default.M.clear(); await pide(await isolate(), DB); a.equal(n(), 0); a.ok(DB.db.prepare("SELECT 1 FROM config WHERE clave='datos'").get()) });
test('el secreto no cambia entre servidores', async () => { const { DB } = await lista(), s = () => DB.db.prepare("SELECT valor FROM config WHERE clave='secreto'").get().valor, x = s(); await pide(await isolate(), DB); a.equal(s(), x) });
test('si fallan las cargas, el sitio responde igual y no queda nada a medias', async () => { const { DB } = await lista(); caches.default.M.clear(); DB.db.exec("DELETE FROM config WHERE clave='datos'; DELETE FROM reportes"); DB.falla = q => /json_each/.test(q) && 'D1_ERROR: Network connection lost.'; a.equal((await pide(await isolate(), DB)).status, 200); a.equal(aer(DB), 0); DB.falla = () => null; await pide(await isolate(), DB, '/api/mios'); a.ok(aer(DB) > 90) });
test('un tropiezo al leer el secreto se reintenta', async () => { const { DB } = await lista(); caches.default.M.clear(); let k = 0; DB.falla = q => /'secreto'/.test(q) && k++ < 2 && 'D1_ERROR: Network connection lost.'; a.equal((await pide(await isolate(), DB)).status, 200); a.equal(k, 3) });
test('con la base caída se muestra la copia, con su hora', async () => { const { DB, w } = await lista(); await caches.default.delete(B + '/api/estado'); await pide(w, DB); await caches.default.delete(B + '/api/estado'); DB.falla = () => 'D1_ERROR: caída'; const r = await pide(await isolate(), DB), d = await r.json(); a.equal(r.status, 200); a.ok(Date.parse(d.respaldo)); a.ok(d.reportes.length > 90) });
test('el límite diario no se reintenta', async () => { const { DB } = await lista(); caches.default.M.clear(); let k = 0; DB.falla = () => { k++; return "Your account has exceeded D1's free tier daily row read limit." }; a.equal((await pide(await isolate(), DB)).status, 500); a.equal(k, 1) });
test('la copia en caché no toca la base', async () => { const { DB } = await lista(); DB.n = 0; a.equal((await pide(await isolate(), DB)).status, 200); a.equal(DB.n, 0) });
test('con cookie de equipo no se usa la copia pública', async () => { const { DB } = await lista(); DB.falla = () => 'D1_ERROR: caída'; a.equal((await pide(await isolate(), DB, '/api/estado', { headers: { cookie: 'equipo=x.y.z' } })).status, 500) });

/* equipo y estadísticas */
const manda = (w, DB, p, d, env = {}, h = {}) => w.fetch(new Request(B + p, { method: 'POST', headers: { origin: B, 'content-type': 'application/json', 'cf-connecting-ip': '1.1.1.' + (h.ip || 1), ...(h.ck ? { cookie: h.ck } : {}) }, body: JSON.stringify(d) }), { DB, ...env }, { waitUntil() { } });
const CL = { CLAVES_EQUIPO: 'bianca:clave-de-prueba-uno, cristian:clave-de-prueba-dos', CLAVES_EQUIPO_2: 'ana:clave-de-prueba-tres, bianca:clave-de-prueba-xxx' };
test('la segunda lista suma personas y no pisa a las primeras', async () => {
  const { DB, w } = await lista(), entra = async (c, env = CL) => { const r = await manda(w, DB, '/api/equipo/entrar', { clave: c }, env); return r.status === 200 ? (await r.json()).nombre : r.status };
  a.equal(await entra('clave-de-prueba-uno'), 'bianca'); a.equal(await entra('clave-de-prueba-dos'), 'cristian'); a.equal(await entra('clave-de-prueba-tres'), 'ana'); a.equal(await entra('clave-de-prueba-xxx'), 401); a.equal(await entra('clave-de-prueba-uno', { CLAVES_EQUIPO: CL.CLAVES_EQUIPO }), 'bianca');
});
test('estadísticas: cerradas al público, sin datos de personas, y no cuentan al equipo como visita', async () => {
  const { DB, w } = await lista(), ver = ck => w.fetch(new Request(B + '/api/equipo/estadisticas', { headers: ck ? { cookie: ck } : {} }), { DB, ...CL }, { waitUntil() { } });
  a.equal((await ver()).status, 401); a.equal((await ver('equipo=9999999999.ana.' + '0'.repeat(64))).status, 401);
  const ck = (await manda(w, DB, '/api/equipo/entrar', { clave: 'clave-de-prueba-tres' }, CL)).headers.get('set-cookie').split(';')[0]; a.equal((await (await ver(ck)).json()).total.n, 0);
  const v = await manda(w, DB, '/api/visita', {}, CL, { ip: 2 }); a.equal(v.status, 200); a.equal(v.headers.get('set-cookie'), null); await manda(w, DB, '/api/visita', {}, CL, { ip: 3 }); await manda(w, DB, '/api/visita', {}, CL, { ck });
  DB.db.exec("INSERT INTO reportes(id,tipo,moja,lat,lon,fecha,creado,estado,revisado,persona,red,por) VALUES('p1','hay',1,-25.09,-57.52,'2026-12-27','2026-12-28T01:30:00.000Z','confirmado',2,'secretoA','redA','ana'),('p2','hay',1,-25.09,-57.52,'2026-12-28','2026-12-28T12:00:00.000Z','rechazado',2,'secretoA','redA','ana')");
  const t = await (await ver(ck)).text(), d = JSON.parse(t); a.ok(!/secretoA|redA/.test(t)); const hoy = new Date(Date.now() - 108e5).toISOString().slice(0, 10), vis = Object.fromEntries(d.visitas.map(x => [x.fecha, x.n])); a.equal(vis[hoy], 2 + (hoy === '2026-12-28' ? 330 : 0)); a.equal(vis['2026-12-23'], 1542); a.deepEqual([d.total.n, d.total.personas, d.total.confirmados, d.total.rechazados], [2, 1, 1, 1]); a.deepEqual(d.dias.map(x => x.fecha), ['2026-12-28', '2026-12-27']); a.equal(d.puntos.length, 1); a.deepEqual({ ...d.por[0] }, { por: 'ana', aprobados: 1, rechazados: 1 }); a.ok(d.total.equipo > 90);
  for (let i = 0; i < 60; i++) await manda(w, DB, '/api/visita', {}, CL, { ip: 9 }); a.equal((await manda(w, DB, '/api/visita', {}, CL, { ip: 9 })).status, 429);
});
