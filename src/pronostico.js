/* El mismo pronóstico que muestra la página (curva() en public/app.js), para guardar una copia y medir después cuánto acertó. */
const DIA = 864e5, dia = f => Date.parse(f) / DIA, iso = n => new Date(n * DIA).toISOString().slice(0, 10), r2 = x => Math.round(x * 100) / 100;
const M = { a: 8.539, b: 1.02, k: .026, lag: 1 }, PREVIOS = { '2026-12-19': 8.07, '2026-12-20': 8.26, '2026-12-21': 8.5, '2026-12-22': 8.68 };
/* Cada lectura va con su hora de Paraguay. Sin hora se toma la de las 7:00, que es la oficial de cada mañana; el pronóstico también es para las 7:00. */
export function pronosticar(niveles, q, lec = []) {
  const N = { ...PREVIOS, ...niveles }, ult = Object.keys(N).sort().at(-1), lecturas = lec.filter(l => l.fecha <= ult), H = f => { const [h, m] = f.split(':'); return (+h + m / 60 - 7) / 24 };
  const P = [...Object.keys(N).filter(f => !lecturas.some(l => l.fecha === f)).map(f => [dia(f), N[f]]), ...lecturas.map(l => [dia(l.fecha) + H(l.hora), l.nivel])].sort((a, b) => a[0] - b[0]);
  const en = t => { const a = P.filter(x => x[0] <= t).at(-1), b = P.find(x => x[0] > t); return !a ? b[1] : !b ? a[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]) };
  const d0 = dia(ult), [t0, n0] = P.at(-1); let L = n0, e = L, v = (L - en(t0 - 3)) / 3; const baja = v < 0, dias = [];
  for (let i = 1; i <= 7; i++) {
    const c = q[iso(d0 + i - M.lag)], t = d0 + i - t0, s = i > 1 ? 1 : t; v *= .84 ** s; e += v * s;
    if (c != null && !baja) L += (1 - (1 - M.k) ** s) * (M.a + M.b * c - L); else L = e + (baja ? .05 : .1) * t;
    dias.push([iso(d0 + i), r2(Math.min(L, e)), r2(Math.max(L, e))]);
  }
  return { fecha: ult, nivel: n0, dias };
}
/* Guarda una copia solo si cambió respecto de la última. */
export async function guardarCopia(env, base) {
  const [n, m, u, l] = await env.DB.batch([env.DB.prepare('SELECT fecha,nivel FROM niveles'), env.DB.prepare("SELECT valor FROM config WHERE clave='modelo'"), env.DB.prepare('SELECT fecha,nivel,dias FROM copias ORDER BY hecho DESC LIMIT 1'), env.DB.prepare(LECTURAS)]);
  const p = pronosticar(Object.fromEntries(n.results.map(x => [x.fecha, x.nivel])), { ...base.q, ...(m.results[0] ? JSON.parse(m.results[0].valor).q : {}) }, l.results), dias = JSON.stringify(p.dias), a = u.results[0];
  if (a && a.fecha === p.fecha && a.nivel === p.nivel && a.dias === dias) return 'sin cambios';
  await env.DB.prepare('INSERT OR IGNORE INTO copias VALUES(?,?,?,?)').bind(new Date().toISOString(), p.fecha, p.nivel, dias).run(); return 'guardada';
}
/* Copias de antes de que se guardaran solas, tomadas a mano o recalculadas con los datos de ese momento. */
export const COPIAS_VIEJAS = [
  ['2026-12-22T18:00:00.000Z', '2026-12-22', 8.68, '[["2026-12-23",8.85,8.91],["2026-12-24",8.99,9.14],["2026-12-25",9.11,9.36],["2026-12-26",9.22,9.57],["2026-12-27",9.3,9.76],["2026-12-28",9.37,9.95],["2026-12-29",9.43,10.12]]'],
  ['2026-12-23T02:00:00.000Z', '2026-12-22', 8.75, '[["2026-12-23",8.94,8.98],["2026-12-24",9.1,9.2],["2026-12-25",9.23,9.42],["2026-12-26",9.35,9.63],["2026-12-27",9.44,9.82],["2026-12-28",9.52,10.01],["2026-12-29",9.59,10.18]]'],
  ['2026-12-23T11:25:00.000Z', '2026-12-23', 8.82, '[["2026-12-24",8.98,9.05],["2026-12-25",9.11,9.27],["2026-12-26",9.22,9.48],["2026-12-27",9.31,9.68],["2026-12-28",9.39,9.87],["2026-12-29",9.46,10.04],["2026-12-30",9.51,10.2]]']];
export const LECTURAS = 'SELECT fecha,hora,nivel FROM lecturas ORDER BY fecha DESC,hora DESC LIMIT 60';
/* Lecturas de la ANNP de antes de que se guardara la hora. */
export const LECTURAS_VIEJAS = [['2026-12-22', '07:00', 8.68], ['2026-12-22', '15:00', 8.75], ['2026-12-23', '07:00', 8.82], ['2026-12-23', '13:00', 8.86], ['2026-12-23', '17:30', 8.89], ['2026-12-24', '06:30', 8.93]];
