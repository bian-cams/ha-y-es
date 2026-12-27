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
test('el secreto no cambia entre servidores', async () => { const { DB } = await lista(), s = () => DB.db.prepare("SELECT valor FROM config WHERE clave='secreto'").get().valor, x = s(); await pide(await isolate(), DB); a.equal(s(), x) });
test('si fallan las cargas, el sitio responde igual y no queda nada a medias', async () => { const { DB } = await lista(); caches.default.M.clear(); DB.db.exec("DELETE FROM config WHERE clave='datos'; DELETE FROM reportes"); DB.falla = q => /json_each/.test(q) && 'D1_ERROR: Network connection lost.'; a.equal((await pide(await isolate(), DB)).status, 200); a.equal(aer(DB), 0); DB.falla = () => null; await pide(await isolate(), DB, '/api/mios'); a.ok(aer(DB) > 90) });
test('un tropiezo al leer el secreto se reintenta', async () => { const { DB } = await lista(); caches.default.M.clear(); let k = 0; DB.falla = q => /'secreto'/.test(q) && k++ < 2 && 'D1_ERROR: Network connection lost.'; a.equal((await pide(await isolate(), DB)).status, 200); a.equal(k, 3) });
test('con la base caída se muestra la copia, con su hora', async () => { const { DB, w } = await lista(); await caches.default.delete(B + '/api/estado'); await pide(w, DB); await caches.default.delete(B + '/api/estado'); DB.falla = () => 'D1_ERROR: caída'; const r = await pide(await isolate(), DB), d = await r.json(); a.equal(r.status, 200); a.ok(Date.parse(d.respaldo)); a.ok(d.reportes.length > 90) });
test('el límite diario no se reintenta', async () => { const { DB } = await lista(); caches.default.M.clear(); let k = 0; DB.falla = () => { k++; return "Your account has exceeded D1's free tier daily row read limit." }; a.equal((await pide(await isolate(), DB)).status, 500); a.equal(k, 1) });
test('la copia en caché no toca la base', async () => { const { DB } = await lista(); DB.n = 0; a.equal((await pide(await isolate(), DB)).status, 200); a.equal(DB.n, 0) });
test('con cookie de equipo no se usa la copia pública', async () => { const { DB } = await lista(); DB.falla = () => 'D1_ERROR: caída'; a.equal((await pide(await isolate(), DB, '/api/estado', { headers: { cookie: 'equipo=x.y.z' } })).status, 500) });
