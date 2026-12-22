/* Aviso por correo al equipo cuando hay algo nuevo para revisar. Junta lo que llega y manda como mucho uno cada 15 minutos. */
const ESPERA = 15 * 60e3;
const QUE = { hay: 'Hay agua', prof: 'Hay agua', llego: 'El agua llega hasta acá', seco: 'Está seco', falta: 'Está seco', bajo: 'Ya no hay agua' };
export function armar(R, A, total, url) {
  const L = [...R.map(r => `- ${QUE[r.tipo] || 'Reporte'}${r.nfotos ? `, con ${r.nfotos} ${r.nfotos === 1 ? 'foto' : 'fotos'}` : ''}${r.comentario ? `: "${r.comentario}"` : ''}`), ...A.map(a => `- ${a.tipo === 'lugar' ? a.categoria : 'Servicio'}: ${a.titulo}`)];
  const n = L.length;
  return { subject: `${n} ${n === 1 ? 'novedad' : 'novedades'} para revisar en Inundaciones Villa Hayes`, text: `Llegó esto:\n\n${L.slice(0, 15).join('\n')}${n > 15 ? `\n- y ${n - 15} más` : ''}\n\nEn total quedan ${total} por revisar.\n\nEntrá acá: ${url}/equipo\n` };
}
export async function avisarEquipo(env, url) {
  const clave = env.RESEND_CLAVE || env.RENSED_CLAVE; /* en Cloudflare quedó cargada con las letras cambiadas */
  if (!clave || !env.CORREO_AVISOS) return 'sin configurar';
  const u = await env.DB.prepare("SELECT valor FROM config WHERE clave='correo'").first(), antes = u ? JSON.parse(u.valor) : '1970-01-01T00:00:00.000Z', t = new Date().toISOString();
  if (Date.now() - Date.parse(antes) < ESPERA) return 'espera';
  const [r, a, c] = await env.DB.batch([
    env.DB.prepare("SELECT tipo,comentario,(SELECT COUNT(*) FROM fotos f WHERE f.reporte=r.id) nfotos FROM reportes r WHERE (estado='pendiente' OR (estado='confirmado' AND revisado=0)) AND r.creado>? ORDER BY r.creado LIMIT 60").bind(antes),
    env.DB.prepare("SELECT tipo,categoria,titulo FROM avisos WHERE estado='pendiente' AND creado>? ORDER BY creado LIMIT 60").bind(antes),
    env.DB.prepare("SELECT (SELECT COUNT(*) FROM reportes WHERE estado='pendiente' OR (estado='confirmado' AND revisado=0))+(SELECT COUNT(*) FROM avisos WHERE estado='pendiente') n")]);
  if (!r.results.length && !a.results.length) return 'nada nuevo';
  /* se anota antes de enviar: si dos pedidos llegan juntos, solo uno manda */
  const g = await env.DB.prepare("INSERT INTO config VALUES('correo',?1) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor WHERE valor=?2").bind(JSON.stringify(t), JSON.stringify(antes)).run();
  if (!g.meta.changes) return 'ya lo manda otro';
  try {
    const h = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + clave.trim(), 'content-type': 'application/json' }, body: JSON.stringify({ from: 'Inundaciones Villa Hayes <onboarding@resend.dev>', to: env.CORREO_AVISOS.split(',').map(x => x.trim()).filter(Boolean), ...armar(r.results, a.results, c.results[0].n, url) }), signal: AbortSignal.timeout(10000) });
    if (!h.ok) throw new Error(h.status + ' ' + (await h.text()).slice(0, 200)); return 'enviado';
  } catch (e) { await env.DB.prepare("UPDATE config SET valor=? WHERE clave='correo'").bind(JSON.stringify(antes)).run(); console.error('correo: ' + e.message); return 'error' }
}
