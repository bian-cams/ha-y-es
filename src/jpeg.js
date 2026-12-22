/* Reconstruye una foto JPEG pieza por pieza. Solo se copian los segmentos que hacen falta para verla.
   Se descartan los metadatos (EXIF, ubicación, miniaturas, comentarios, perfiles) y todo lo que venga después del final.
   Devuelve null si no es un JPEG sano. */
const DEJA = new Set([0xdb, 0xc4, 0xc0, 0xc1, 0xc2, 0xdd]); // tablas, tamaño de la imagen, reinicios
export function limpiarJpeg(b, ladoMax = 1700) {
  if (b.length < 200 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const partes = [b.subarray(0, 2)]; let i = 2, marco = null, datos = false;
  while (i < b.length) {
    if (b[i] !== 0xff) return null;
    while (b[i] === 0xff) i++;
    const m = b[i++];
    if (m === undefined) return null;
    if (m === 0xd9) { if (!marco || !datos) return null; partes.push(new Uint8Array([0xff, 0xd9])); return unir(partes); }
    if (m === 0 || m === 1 || (m >= 0xd0 && m <= 0xd8)) return null;
    if (i + 2 > b.length) return null;
    const n = b[i] << 8 | b[i + 1], fin = i + n;
    if (n < 2 || fin > b.length) return null;
    if (m === 0xda) {
      if (!marco) return null;
      let j = fin; // datos de la imagen: siguen hasta la próxima marca real
      for (;;) { j = b.indexOf(0xff, j); if (j < 0 || j + 1 >= b.length) return null; const s = b[j + 1]; if (s === 0 || (s >= 0xd0 && s <= 0xd7)) { j += 2; continue } if (s === 0xff) { j++; continue } break; }
      partes.push(new Uint8Array([0xff, m]), b.subarray(i, j)); datos = true; i = j; continue;
    }
    if (m >= 0xc0 && m <= 0xc2) {
      if (marco || n < 11) return null;
      const h = b[i + 3] << 8 | b[i + 4], w = b[i + 5] << 8 | b[i + 6], c = b[i + 7];
      if (b[i + 2] !== 8 || !w || !h || w > ladoMax || h > ladoMax || (c !== 1 && c !== 3) || n !== 8 + 3 * c) return null;
      marco = { w, h };
    } else if (!DEJA.has(m) && !((m >= 0xe0 && m <= 0xef) || m === 0xfe)) return null;
    if (DEJA.has(m)) partes.push(new Uint8Array([0xff, m]), b.subarray(i, fin));
    i = fin;
  }
  return null;
}
function unir(p) { const o = new Uint8Array(p.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length } return o }
