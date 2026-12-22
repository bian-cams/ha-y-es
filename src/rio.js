/* Tareas automáticas: nivel del río (DMH) y caudal previsto (GloFAS vía Open-Meteo). */
const DMH = 'https://www.meteorologia.gov.py/nivel-rio/indexconvencional.php';
const hoyPy = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);

/* Lee la fila de Asunción: fecha y nivel del día. Devuelve null si algo no coincide con lo esperado. */
export function leerDMH(html) {
  const filas = String(html).split(/<tr\b/i).map(f => f.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&oacute;/g, 'ó').replace(/\s+/g, ' ').trim());
  for (const f of filas) {
    const m = f.match(/(?:^|>|\s)Asunci[oó]n\s+(\d{1,2})[-/](\d{1,2})[-/](\d{4})\s+(-?\d{1,2}[.,]\d{1,2})\s*m\b/i);
    if (m) return { fecha: `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, nivel: +m[4].replace(',', '.') };
  }
  return null;
}
/* Un dato automático solo entra si es reciente y no salta más de 40 cm por día respecto del último. */
export function creible(n, ultimo, hoy = hoyPy()) {
  if (!n || n.fecha > hoy || !(n.nivel >= -3 && n.nivel <= 13)) return false;
  if (!ultimo) return true;
  const dias = Math.round((Date.parse(n.fecha) - Date.parse(ultimo.fecha)) / 864e5);
  return dias > 0 && Math.abs(n.nivel - ultimo.nivel) <= Math.min(2, .4 * dias);
}
/* Elige la celda del modelo que corresponde al cauce principal: la que coincide con la serie ya usada para la regresión. */
export function elegirCelda(celdas, previa) {
  let mejor = null;
  for (const c of celdas) {
    const t = c?.daily?.time || [], v = c?.daily?.river_discharge || [], q = {};
    t.forEach((d, i) => { if (typeof v[i] === 'number' && isFinite(v[i])) q[d] = +(v[i] / 1000).toFixed(3) });
    const com = Object.keys(q).filter(d => previa[d] != null); if (com.length < 3) continue;
    const err = com.reduce((s, d) => s + Math.abs(q[d] - previa[d]) / previa[d], 0) / com.length;
    if (!mejor || err < mejor.err) mejor = { q, err };
  }
  return mejor && mejor.err < .25 ? mejor.q : null;
}
const LAT = [-25.075, -25.125, -25.175, -25.225, -25.275, -25.325], LON = [-57.475, -57.525, -57.575, -57.625, -57.675];
export async function actualizar(env, base) {
  const r = {};
  try {
    const u = await env.DB.prepare('SELECT fecha,nivel FROM niveles ORDER BY fecha DESC LIMIT 1').first();
    const ultimo = !u || base.ultimo.fecha > u.fecha ? base.ultimo : u;
    const h = await fetch(DMH, { headers: { 'user-agent': 'InundacionesVillaHayes/1.0 (sitio vecinal)' }, signal: AbortSignal.timeout(15000) });
    const n = h.ok ? leerDMH(await h.text()) : null;
    if (creible(n, ultimo)) { await env.DB.prepare("INSERT INTO niveles VALUES(?,?,'dmh') ON CONFLICT(fecha) DO NOTHING").bind(n.fecha, n.nivel).run(); r.nivel = n }
    else r.nivel = n ? 'sin cambio o no creíble' : 'no se pudo leer (' + h.status + ')';
  } catch (e) { r.nivel = 'error: ' + e.message }
  try {
    const c = await env.DB.prepare("SELECT valor FROM config WHERE clave='modelo'").first(), previa = c ? JSON.parse(c.valor).q : base.q;
    const la = [], lo = []; for (const a of LAT) for (const b of LON) { la.push(a); lo.push(b) }
    const h = await fetch(`https://flood-api.open-meteo.com/v1/flood?latitude=${la}&longitude=${lo}&daily=river_discharge&past_days=30&forecast_days=16`, { signal: AbortSignal.timeout(20000) });
    if (!h.ok) throw new Error('GloFAS ' + h.status);
    const j = await h.json(), q = elegirCelda(Array.isArray(j) ? j : [j], previa);
    if (q) { await env.DB.prepare("INSERT INTO config VALUES('modelo',?) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor").bind(JSON.stringify({ q, actualizado: new Date().toISOString() })).run(); r.modelo = 'actualizado' }
    else r.modelo = 'ninguna celda coincide';
  } catch (e) { r.modelo = 'error: ' + e.message }
  return r;
}
