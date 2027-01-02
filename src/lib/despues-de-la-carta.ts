// Después de mandar un telegrama o una carta documento: cuándo salió, cuándo lo
// recibieron, hasta cuándo pueden contestar y qué contestaron. Se guarda como una
// respuesta más del problema, en una frase que lee el abogado y también la IA al
// redactar la demanda. El plazo es el que puso el abogado en el texto, no el de
// una norma: por eso se lee de ahí y se puede corregir.
import { formatoCorto, leerFecha, sumarDias } from './fechas';
import { pesos } from './liquidacion';
import { proximoDiaHabil, tienePlazos } from './plazos';
import { loQueSigue, ordenarQueHacer, pasosEnOrden } from './que-hacer';
import { buscarRedaccion } from './redaccion';
import type { Problema, RespuestaProblema } from './tipos';

export const PREGUNTA_CARTA = 'Qué pasó con el telegrama o la carta documento';
export const ETAPAS_CARTA = ['Redactar', 'Mandar', 'Esperar', 'Decidir'] as const;

export type Plazo = { cantidad: number; unidad: 'dias_habiles' | 'dias' | 'horas' };
export type Contestacion = 'nada' | 'rechazo' | 'pago' | 'oferta';
export type SeguimientoCarta = {
  mandado: string;
  constancia: boolean;
  recibido: string | null;
  /** Null si el texto no da ninguno. */
  plazo: Plazo | null;
  limite: string | null;
  contestacion: Contestacion | null;
  monto: number | null;
  dijeron: string | null;
};

export const esCarta = (e: { tipo: string }) => e.tipo === 'carta-documento';

/** Cómo nombrarla: «el telegrama» o «la carta documento». */
export function nombreDeLaCarta(titulo: string): { nombre: string; conArticulo: string; a: 'a' | 'o' } {
  return /telegrama/i.test(titulo) && !/carta documento o telegrama/i.test(titulo) ? { nombre: 'telegrama', conArticulo: 'el telegrama', a: 'o' } : { nombre: 'carta documento', conArticulo: 'la carta documento', a: 'a' };
}

const NUMEROS: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20, veinticuatro: 24, treinta: 30, 'cuarenta y ocho': 48, sesenta: 60, 'setenta y dos': 72 };
const CANTIDAD = `\\d{1,3}|${Object.keys(NUMEROS).sort((a, b) => b.length - a.length).join('|')}`;
const PLAZO = new RegExp(`\\b(?:plazo|termino|dentro|intim\\w+|emplaz\\w+)\\b[^.;\\n]{0,90}?\\b(${CANTIDAD})\\s*(?:\\(\\s*[\\w ]+\\s*\\)\\s*)?(horas|hs|dias?)\\b(\\s+habiles)?`, 'g');

/** Los plazos que da el texto, sin repetir y en el orden en que aparecen. */
export function plazosDelTexto(texto: string): Plazo[] {
  const t = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const plazos: Plazo[] = [];
  for (const m of t.matchAll(PLAZO)) {
    const cantidad = Number(m[1]) || NUMEROS[m[1]];
    const horas = m[2].startsWith('h');
    // «8 horas» es una jornada, no un plazo.
    if (!cantidad || (horas && cantidad % 24 !== 0)) continue;
    const x: Plazo = m[3] ? { cantidad: horas ? Math.ceil(cantidad / 24) : cantidad, unidad: 'dias_habiles' } : { cantidad, unidad: horas ? 'horas' : 'dias' };
    if (!plazos.some((y) => y.cantidad === x.cantidad && y.unidad === x.unidad)) plazos.push(x);
  }
  return plazos;
}

export function comoDecirPlazo({ cantidad, unidad }: Plazo): string {
  const uno = cantidad === 1;
  return `${cantidad} ${unidad === 'horas' ? (uno ? 'hora' : 'horas') : `${uno ? 'día' : 'días'} ${unidad === 'dias_habiles' ? (uno ? 'hábil' : 'hábiles') : uno ? 'corrido' : 'corridos'}`}`;
}

/** El último día para contestar. El día en que se recibió no se cuenta. */
export function limiteParaContestar(recibido: string, plazo: Plazo, provincia: string): string {
  if (plazo.unidad !== 'dias_habiles') return sumarDias(recibido, plazo.unidad === 'horas' ? Math.ceil(plazo.cantidad / 24) : plazo.cantidad);
  let f = recibido;
  // No es un plazo judicial: la feria no lo frena.
  for (let i = 0; i < plazo.cantidad; i++) f = proximoDiaHabil(f, 'habiles_administrativos', tienePlazos(provincia) ? provincia : 'tdf');
  return f;
}

const CONTESTARON: Record<Contestacion, string> = { nada: 'No contestaron dentro del plazo', rechazo: 'Contestaron y rechazaron el reclamo', pago: 'Pagaron', oferta: 'Ofrecieron un arreglo' };

export function guardarCarta(s: SeguimientoCarta): string {
  return [
    `Se mandó el ${formatoCorto(s.mandado)}.`,
    s.constancia ? 'Está la constancia del envío.' : '',
    s.recibido ? `Lo recibieron el ${formatoCorto(s.recibido)}.` : '',
    s.plazo ? `Plazo que se les dio: ${comoDecirPlazo(s.plazo)}.` : '',
    s.limite ? `Tenían para contestar hasta el ${formatoCorto(s.limite)}.` : '',
    s.contestacion ? `${CONTESTARON[s.contestacion]}${s.monto !== null ? `: ${pesos(s.monto)}` : ''}.` : '',
    s.dijeron?.trim() ? `Lo que dijeron: ${s.dijeron.trim()}` : '',
  ].filter(Boolean).join(' ').slice(0, 5000);
}

/** Lo guardado. Null si es de otro envío: la fecha que vale es la que quedó en el escrito. */
export function leerCarta(texto: string | null | undefined, mandado: string): SeguimientoCarta | null {
  const [datos, ...dicho] = (texto ?? '').split(' Lo que dijeron: ');
  const fecha = (antes: string) => leerFecha(datos.match(new RegExp(`${antes} el (\\d{2}/\\d{2}/\\d{4})`))?.[1] ?? '');
  if (fecha('Se mandó') !== mandado) return null;
  const p = datos.match(/Plazo que se les dio: (\d+) (horas?|días?)( hábil)?/);
  const contestacion = (Object.keys(CONTESTARON) as Contestacion[]).find((c) => datos.includes(CONTESTARON[c])) ?? null;
  const monto = datos.match(/(?:Pagaron|arreglo): \$\s*([\d.]+)(?:,(\d+))?/);
  return {
    mandado,
    constancia: datos.includes('Está la constancia'),
    recibido: fecha('Lo recibieron'),
    plazo: p ? { cantidad: Number(p[1]), unidad: p[2].startsWith('hora') ? 'horas' : p[3] ? 'dias_habiles' : 'dias' } : null,
    limite: fecha('contestar hasta'),
    contestacion,
    monto: monto ? Number(`${monto[1].replace(/\./g, '')}.${monto[2] ?? 0}`) : null,
    dijeron: dicho.join(' Lo que dijeron: ') || null,
  };
}

/** Lo guardado de este envío o, si no hay nada, uno vacío. */
export const seguimientoDe = (respuestas: Pick<RespuestaProblema, 'pregunta' | 'respuesta'>[], mandado: string): SeguimientoCarta =>
  leerCarta(respuestas.find((r) => r.pregunta === PREGUNTA_CARTA)?.respuesta, mandado) ?? { mandado, constancia: false, recibido: null, plazo: null, limite: null, contestacion: null, monto: null, dijeron: null };

export type PasoDeLaCarta = 'listo' | 'mandaste' | 'recibieron' | 'sin_aviso' | 'esperar' | 'contestaron' | 'resultado';

/** Dónde se retoma al abrir el caso. */
export const pasoDeLaCarta = (s: SeguimientoCarta | null): PasoDeLaCarta => (!s ? 'listo' : s.contestacion ? 'resultado' : s.recibido ? 'esperar' : 'recibieron');

/** La etapa de arriba y cuántos pasos de «Cómo sigue» ya están hechos. */
export const etapaDeLaCarta = (p: PasoDeLaCarta): number => ({ listo: 0, mandaste: 1, recibieron: 1, sin_aviso: 1, esperar: 2, contestaron: 3, resultado: 3 })[p];
export const hechosDeLaCarta = (p: PasoDeLaCarta): number => ({ listo: 0, mandaste: 0, recibieron: 1, sin_aviso: 1, esperar: 2, contestaron: 3, resultado: 3 })[p];

/**
 * El escrito que va después de la carta: el que ya puso el análisis o, si no puso
 * ninguno, la demanda del que reclama. Null si hay que mirarlo en el análisis.
 */
export function escritoTrasLaCarta(p: Pick<Problema, 'estrategia' | 'decisiones' | 'plazo_sugerido' | 'lado' | 'camino'>, hoy: string): { escrito: string; paso: string } | null {
  for (const { paso: x } of pasosEnOrden(ordenarQueHacer(p, hoy))) {
    if (x.opciones.length > 0 && !x.elegida) continue;
    const { escrito, paso } = loQueSigue(x);
    if (escrito && !escrito.startsWith('carta-documento') && buscarRedaccion(escrito)) return { escrito, paso };
  }
  return p.lado === 'administracion' || p.camino === 'contestacion_demanda' ? null : { escrito: 'demanda', paso: 'Presentar la demanda' };
}

/** La conciliación o la mediación que el análisis pide antes del juicio. */
export const antesDeDemandar = (p: Pick<Problema, 'estrategia' | 'decisiones' | 'plazo_sugerido'>, hoy: string): string | null =>
  pasosEnOrden(ordenarQueHacer(p, hoy)).map(({ paso }) => loQueSigue(paso).paso).find((t) => /concilia|mediaci/i.test(t)) ?? null;
