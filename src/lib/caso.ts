// Lo que necesita la ficha del caso: sus pestañas y la cronología de actuaciones.
import { diasEntre, fechaDeInstante } from './fechas';
import type { AvisoCliente, Caso, Entrevista, Movimiento, Nota, Presentacion } from './tipos';

export type VistaCaso = 'resumen' | 'analisis' | 'actuaciones' | 'documentos' | 'plazos';

export const VISTAS_CASO: { id: VistaCaso; titulo: string }[] = [
  { id: 'resumen', titulo: 'Resumen' },
  { id: 'analisis', titulo: 'Análisis' },
  { id: 'actuaciones', titulo: 'Actuaciones' },
  { id: 'documentos', titulo: 'Documentos' },
  { id: 'plazos', titulo: 'Tareas y plazos' },
];

/** La pestaña que pide la dirección; si no dice o no existe, el resumen. */
export function leerVista(v: string | string[] | undefined): VistaCaso {
  const pedida = Array.isArray(v) ? v[0] : v;
  return VISTAS_CASO.find((x) => x.id === pedida)?.id ?? 'resumen';
}

export type MovimientoDeCaso = Movimiento & { created_at: string };

export type Hecho =
  | { clase: 'inicio' | 'cierre'; clave: string; fecha: string }
  | { clase: 'movimiento'; clave: string; fecha: string; movimiento: MovimientoDeCaso }
  | { clase: 'entrevista'; clave: string; fecha: string; entrevista: Entrevista }
  | { clase: 'presentacion'; clave: string; fecha: string; titulo: string }
  | { clase: 'aviso'; clave: string; fecha: string; aviso: AvisoCliente }
  | { clase: 'nota'; clave: string; fecha: string; nota: Nota };

/**
 * Todo lo que pasó en el caso, de lo más nuevo a lo más viejo. En un mismo día
 * va primero lo último que se cargó; el inicio queda al final y el cierre, arriba.
 */
export function cronologiaDelCaso(d: {
  caso: Pick<Caso, 'fecha_inicio' | 'fecha_cierre' | 'etapa'>;
  movimientos: MovimientoDeCaso[];
  entrevistas: Entrevista[];
  notas: Nota[];
  /** Escritos del caso; los presentados sin expediente no tienen movimiento y se muestran acá. */
  escritos?: ({ id: string; titulo: string } & Presentacion)[];
  /** Lo que se le avisó al cliente; lo que se prefirió no avisar no va. */
  avisos?: AvisoCliente[] | null;
}): Hecho[] {
  const filas: { hecho: Hecho; rango: number; instante: number }[] = [
    { hecho: { clase: 'inicio', clave: 'inicio', fecha: d.caso.fecha_inicio }, rango: 0, instante: 0 },
    ...d.movimientos.map((m) => ({
      hecho: { clase: 'movimiento' as const, clave: `m-${m.id}`, fecha: m.fecha, movimiento: m },
      rango: 1,
      instante: Date.parse(m.created_at),
    })),
    ...d.entrevistas.map((e) => ({
      hecho: { clase: 'entrevista' as const, clave: `e-${e.id}`, fecha: e.fecha_entrevista, entrevista: e },
      rango: 1,
      instante: Date.parse(e.created_at),
    })),
    ...(d.escritos ?? []).flatMap((e) =>
      e.presentado_el && !e.presentado_en
        ? [{ hecho: { clase: 'presentacion' as const, clave: `p-${e.id}`, fecha: e.presentado_el, titulo: e.titulo }, rango: 1, instante: 0 }]
        : [],
    ),
    ...(d.avisos ?? [])
      .filter((a) => a.estado === 'mandado')
      .map((a) => ({
        hecho: { clase: 'aviso' as const, clave: `a-${a.id}`, fecha: fechaDeInstante(a.created_at), aviso: a },
        rango: 1,
        instante: Date.parse(a.created_at),
      })),
    ...d.notas.map((n) => ({
      hecho: { clase: 'nota' as const, clave: `n-${n.id}`, fecha: fechaDeInstante(n.created_at), nota: n },
      rango: 1,
      instante: Date.parse(n.created_at),
    })),
  ];
  if (d.caso.etapa === 'cerrado' && d.caso.fecha_cierre) {
    filas.push({ hecho: { clase: 'cierre', clave: 'cierre', fecha: d.caso.fecha_cierre }, rango: 2, instante: 0 });
  }
  return filas
    .sort((a, b) => b.hecho.fecha.localeCompare(a.hecho.fecha) || b.rango - a.rango || b.instante - a.instante)
    .map((f) => f.hecho);
}

/** "Vence hoy", "Vence mañana", "Vence en 5 días", "Venció ayer", "Venció hace 3 días". Días corridos. */
export function cuantoFalta(hoy: string, fecha: string): string {
  const dif = diasEntre(hoy, fecha);
  if (dif === 0) return 'Vence hoy';
  if (dif === 1) return 'Vence mañana';
  if (dif === -1) return 'Venció ayer';
  return dif > 0 ? `Vence en ${dif} días` : `Venció hace ${-dif} días`;
}

/** «1) … 2) … 3) …» en un solo renglón: cada número, si siguen el orden, abre el suyo. */
function enRenglones(texto: string): string {
  if (!/^\s*1[.)]\s/.test(texto)) return texto;
  let sigue = 2;
  return texto.replace(/\s+(\d{1,2})([.)])\s+/g, (m, n: string, cierre: string) => (Number(n) === sigue ? `\n${sigue++}${cierre} ` : m));
}

/**
 * Separa «Falta saber» en renglones para tildar, sin perder texto: lo que no es
 * pregunta queda como renglón propio, y una introducción («Sobre el pago, ¿…?»)
 * va con su pregunta.
 */
export function separarPreguntas(texto: string | null): string[] {
  const lineas = enRenglones(texto ?? '')
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
  const items: string[] = [];
  for (const linea of lineas) {
    let intro = '';
    for (const [parte] of linea.matchAll(/¿[^?]*\??|[^¿]+/g)) {
      if (parte.startsWith('¿')) {
        items.push((intro + parte).trim());
        intro = '';
        continue;
      }
      // Restos sin letras (un paréntesis o un punto que cierra) van con lo anterior.
      if (!/[\p{L}\d]/u.test(parte) && items.length > 0 && !parte.includes('(')) {
        items[items.length - 1] += parte.trimEnd();
        continue;
      }
      const corte = Math.max(...['. ', '! ', '; '].map((x) => parte.lastIndexOf(x))) + 1;
      const cerrada = /[.!;]\s*$/.test(parte);
      const suelto = (cerrada ? parte : parte.slice(0, corte)).trim();
      if (suelto) items.push(suelto);
      intro = cerrada ? '' : parte.slice(corte);
    }
    if (intro.trim()) items.push(intro.trim());
  }
  return [...new Set(items)];
}
