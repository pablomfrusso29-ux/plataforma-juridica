// Las decisiones que planteó el análisis: quien redacta sigue la que tomó el
// abogado, y si no tomó ninguna no la toma por él.

type Opcion = { titulo?: string; detalle?: string | null; requiere?: string | null; en_contra?: string | null };
type Paso = { paso?: string; opciones?: Opcion[] };

const una = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();

export function bloqueDeDecisiones(estrategia: unknown, decisiones: Record<string, string> | null | undefined): string {
  const pasos = ((Array.isArray(estrategia) ? estrategia : []) as Paso[]).filter((x) => x?.paso && x.opciones?.length);
  if (pasos.length === 0) return '';
  const lineas = pasos.map((x) => {
    const elegida = x.opciones!.find((o) => o.titulo && o.titulo === decisiones?.[x.paso!]);
    if (elegida) return `- ${una(x.paso)}. El abogado eligió «${una(elegida.titulo)}»: ${una(elegida.detalle)}${elegida.requiere ? ` Requiere: ${una(elegida.requiere)}` : ''}`;
    return `- ${una(x.paso)}. SIN ELEGIR. Opciones: ${x.opciones!.map((o) => `«${una(o.titulo)}» (${una(o.detalle)})`).join('; ')}`;
  });
  return `<decisiones>\n${lineas.join('\n')}\nLo que el abogado eligió se sigue, si tiene que ver con este escrito. Lo que está sin elegir no lo decidas: redactá de modo que las opciones sigan abiertas y ponelo en faltantes con «Confirmá: », diciendo qué cambia en el escrito según lo que elija.\n</decisiones>`;
}
