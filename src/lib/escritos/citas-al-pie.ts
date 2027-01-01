// Los datos de un fallo cortan la lectura en el medio de la frase. En el Word van
// al pie, sin perder nada; las normas, que son cortas, quedan en el texto.

const TRIBUNAL = /^[^"]{0,60}\b(Cámara|Corte|Tribunal|Juzgado)\b/;
const esFallo = (cita: string) => /"/.test(cita) && ((TRIBUNAL.test(cita) && /\b\d{4}\b/.test(cita)) || /^".*", ya citado\b/.test(cita));

/** Dónde cierra el paréntesis que abre en `i`. Los que están entre comillas son de la carátula. */
function cierre(t: string, i: number): number {
  let hondo = 0;
  let citado = false;
  let primero = -1;
  for (let j = i; j < t.length; j++) {
    if (t[j] === '"') citado = !citado;
    if (citado) continue;
    if (t[j] === '(') hondo++;
    if (t[j] !== ')') continue;
    if (--hondo === 0) return j;
    if (primero < 0) primero = j;
  }
  // Hay expedientes cargados con un paréntesis abierto de más: cierra el primero.
  return primero;
}

/** El párrafo en tramos; cada nota va después de su tramo y del signo que lo cierra. */
export function separarFallos(parrafo: string): { texto: string; nota?: string }[] {
  const tramos: { texto: string; nota?: string }[] = [];
  let desde = 0;
  for (let i = 0; i < parrafo.length; i++) {
    if (parrafo[i] !== '(') continue;
    const fin = cierre(parrafo, i);
    if (fin < 0) continue;
    const cita = parrafo.slice(i + 1, fin);
    if (!esFallo(cita)) continue;
    const signo = /^[.,;:]/.exec(parrafo.slice(fin + 1))?.[0] ?? '';
    tramos.push({ texto: parrafo.slice(desde, i).trimEnd() + signo, nota: `${cita.replace(/\.$/, '')}.` });
    desde = fin + 1 + signo.length;
    i = desde - 1;
  }
  if (desde < parrafo.length || !tramos.length) tramos.push({ texto: parrafo.slice(desde) });
  return tramos;
}
