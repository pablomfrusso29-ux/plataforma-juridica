// Matriz de argumentos del tablero y cotejo de citas: qué le falta a cada
// argumento, cuántas citas se cotejaron y qué trae el análisis para empezar.
import { agruparPorClase } from './tablero';
import { nombreConFecha } from './citas';
import { MARCA_FALTA } from './redaccion';
import {
  CLASES_FUENTE,
  type Argumento,
  type ArgumentosDelEscrito,
  type FuenteProblema,
  type PapelFuente,
  type PedidoArgumentos,
  type Problema,
} from './tipos';

export type EstadoArgumento = { texto: string; listo: boolean };

/** De qué lado entra una fuente en un argumento, según su posición. El abogado lo puede cambiar. */
export function papelSugerido(f: Pick<FuenteProblema, 'posicion'>): PapelFuente {
  return f.posicion === 'en_contra' ? 'objecion' : 'fundamento';
}

/** Las fuentes de un argumento con su papel, sin las que ya no están o se descartaron. */
export function fuentesDeArgumento(a: Pick<Argumento, 'argumento_fuentes'>, fuentes: FuenteProblema[], papel: PapelFuente): FuenteProblema[] {
  return a.argumento_fuentes
    .filter((x) => x.papel === papel)
    .map((x) => fuentes.find((f) => f.id === x.fuente_id))
    .filter((f): f is FuenteProblema => !!f && f.decision !== 'descartada');
}

export function citas(n: number): string {
  return n === 1 ? '1 cita' : `${n} citas`;
}

/** Lo primero que falta para poder usar el argumento en un escrito. */
export function estadoDelArgumento(a: Argumento, fuentes: FuenteProblema[]): EstadoArgumento {
  const fundamento = fuentesDeArgumento(a, fuentes, 'fundamento');
  const objecion = fuentesDeArgumento(a, fuentes, 'objecion');
  const falta = (texto: string) => ({ texto, listo: false });
  if (!a.titulo.trim()) return falta('Falta escribir el argumento');
  if (fundamento.length === 0) return falta('Falta una fuente que lo sostenga');
  if (!a.objecion.trim() && objecion.length === 0) return falta('Falta prever la objeción');
  if (!a.respuesta.trim()) return falta('Falta la respuesta');
  if (a.sugeridos.length > 0) return falta('Falta revisar lo sugerido');
  const sinCotejar = [...fundamento, ...objecion].filter((f) => !f.cotejada_el).length;
  if (sinCotejar > 0) return falta(`${citas(sinCotejar)} sin cotejar`);
  return { texto: 'Listo', listo: true };
}

export function recorte(t: string): string {
  const limpio = t.trim().replace(/\s+/g, ' ').replace(/\.$/, '');
  return limpio.length > 110 ? `${limpio.slice(0, 110).replace(/\s\S*$/, '')}…` : limpio;
}

/** Cómo se nombra en una lista: sin título, por la objeción que contesta, para no confundirlo con otro. */
export function nombreDeArgumento(a: Argumento, n: number): string {
  if (a.titulo.trim()) return a.titulo.trim();
  return `Argumento ${n} (sin título)${a.objecion.trim() ? `. Contesta: «${recorte(a.objecion)}»` : ''}`;
}

/** Le falta título o fundamento, y hay algo cargado de donde proponerlos. */
export function sePuedeProponer(a: Argumento, fuentes: FuenteProblema[]): boolean {
  const [titulo, fundamento] = [a.titulo.trim(), a.fundamento.trim()];
  if (titulo && fundamento) return false;
  return !!(titulo || fundamento || a.objecion.trim() || a.respuesta.trim() || fuentesDeArgumento(a, fuentes, 'fundamento').length);
}

/** Citas a la vista en el tablero (sin descartadas ni las que no tienen respaldo) y cuántas se cotejaron. */
export function cuentaDeCotejo(fuentes: FuenteProblema[]): { total: number; cotejadas: number } {
  const grupos = agruparPorClase(fuentes);
  const visibles = CLASES_FUENTE.flatMap((c) => grupos[c].visibles);
  return { total: visibles.length, cotejadas: visibles.filter((f) => !!f.cotejada_el).length };
}

/**
 * Los contraargumentos del análisis que todavía no están en la matriz. Al
 * traerlos, el contraargumento va como objeción, con su respuesta; el argumento
 * propio lo escribe el abogado.
 */
export function contraargumentosPorTraer(
  p: Pick<Problema, 'contraargumentos'>,
  argumentos: Pick<Argumento, 'objecion'>[],
): { objecion: string; respuesta: string }[] {
  const ya = new Set(argumentos.map((a) => a.objecion.trim()));
  return p.contraargumentos
    .map((c) => ({ objecion: c.argumento.trim(), respuesta: (c.respuesta ?? '').trim() }))
    .filter((c) => c.objecion && !ya.has(c.objecion));
}

// --- Redactar con los argumentos ----------------------------------------------------

/** Qué argumentos van en el escrito, en qué orden y cuáles contestan su objeción. */
export type Seleccion = { orden: string[]; elegidos: string[]; contestan: string[]; otrasFuentes: boolean };

/** Para contestar la objeción hacen falta la objeción y la respuesta. */
export function puedeContestar(a: Pick<Argumento, 'objecion' | 'respuesta'>): boolean {
  return !!a.objecion.trim() && !!a.respuesta.trim();
}

/** De entrada van los que tienen título y una fuente que los sostenga; o lo mismo que en el pedido anterior. */
export function seleccionInicial(argumentos: Argumento[], fuentes: FuenteProblema[], anterior?: PedidoArgumentos | null): Seleccion {
  const ids = argumentos.map((a) => a.id);
  const contestables = argumentos.filter(puedeContestar).map((a) => a.id);
  if (anterior) {
    const elegidos = anterior.lista.map((x) => x.id).filter((id) => ids.includes(id));
    const callados = anterior.lista.filter((x) => !x.contesta).map((x) => x.id);
    return {
      orden: [...elegidos, ...ids.filter((id) => !elegidos.includes(id))],
      elegidos,
      contestan: contestables.filter((id) => !callados.includes(id)),
      otrasFuentes: anterior.otras_fuentes,
    };
  }
  return {
    orden: ids,
    elegidos: argumentos.filter((a) => a.titulo.trim() && fuentesDeArgumento(a, fuentes, 'fundamento').length > 0).map((a) => a.id),
    contestan: contestables,
    otrasFuentes: true,
  };
}

/** Sube (-1) o baja (1) un argumento entre los elegidos; los que no van quedan donde estaban. */
export function moverArgumento(s: Seleccion, id: string, paso: -1 | 1): Seleccion {
  const enOrden = s.orden.filter((x) => s.elegidos.includes(x));
  const otro = enOrden[enOrden.indexOf(id) + paso];
  if (!enOrden.includes(id) || !otro) return s;
  return { ...s, orden: s.orden.map((x) => (x === id ? otro : x === otro ? id : x)) };
}

/** Los que tienen algo escrito y no van en el escrito: si discuten el fondo, conviene sumarlos. */
export function argumentosAfuera(s: Seleccion, argumentos: Argumento[]): Argumento[] {
  return argumentos.filter((a) => !s.elegidos.includes(a.id) && [a.titulo, a.fundamento, a.respuesta].some((t) => t.trim()));
}

/** Lo que se le manda al servidor; null si no se eligió ninguno. */
export function pedidoDeArgumentos(s: Seleccion, argumentos: Argumento[]): PedidoArgumentos | null {
  const lista = s.orden.flatMap((id) => {
    const a = argumentos.find((x) => x.id === id);
    return a && s.elegidos.includes(id) ? [{ id, contesta: s.contestan.includes(id) && puedeContestar(a) }] : [];
  });
  return lista.length ? { otras_fuentes: s.otrasFuentes, lista } : null;
}

/**
 * Las fuentes que puede citar el escrito. Las que solo sostienen una objeción
 * que no se contesta no van. Es la regla de `fuentesDelEscrito` del servidor.
 */
export function fuentesDelPedido<F extends { id: string }>(
  fuentes: F[],
  argumentos: Pick<Argumento, 'id' | 'argumento_fuentes'>[],
  pedido: PedidoArgumentos | null,
): F[] {
  if (!pedido) return fuentes;
  const van = new Set<string>();
  const calladas = new Set<string>();
  for (const { id, contesta } of pedido.lista) {
    for (const x of argumentos.find((a) => a.id === id)?.argumento_fuentes ?? []) {
      (x.papel === 'fundamento' || contesta ? van : calladas).add(x.fuente_id);
    }
  }
  return fuentes.filter((f) => van.has(f.id) || (pedido.otras_fuentes && !calladas.has(f.id)));
}

// --- Leer el escrito ------------------------------------------------------------------

export type TrozoDeEscrito = { texto: string; fuente?: FuenteProblema; falta?: boolean };
export type ParrafoDeEscrito = {
  trozos: TrozoDeEscrito[];
  titulo: boolean;
  /** De qué argumento sale. Null en lo demás y en lo que el abogado reescribió. */
  origen: { argumento: number; papel: 'argumento' | 'objecion' } | null;
  /** Primer párrafo de esa parte: ahí se muestra de dónde sale. */
  empieza: boolean;
};

const literal = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Las citas tal como las escribe el servidor en el texto (`formasDeCita`): entera la primera vez y corta después. */
export function formasDeCita(f: Pick<FuenteProblema, 'cita' | 'titulo' | 'pagina'>): { entera: string; corta: string } {
  const base = (f.cita || f.titulo).trim();
  const pagina = f.pagina ? `, p. ${f.pagina}` : '';
  const norma = /^(?:[^,«]+,\s+)?((Ley|Decreto)\b[^\d—]*(\d[\d./]*)\s+—\s+.+?,\s+(arts?\.\s.+?))(?:\s+—\s+.+)?$/.exec(base);
  if (norma) return { entera: norma[1], corta: `${norma[2]} ${norma[3]}, ${norma[4]}` };
  const fallo = /«(.+?)(?:\s+c\/.*?)?».*?(\d{2}\/\d{2}\/\d{4})$/.exec(base);
  if (fallo) return { entera: base + pagina, corta: `«${fallo[1]}», ${fallo[2]}${pagina}` };
  const dictamen = /\bDictámenes\s+\d+:\d+/.exec(base);
  return { entera: base + pagina, corta: dictamen ? dictamen[0] + pagina : base + pagina };
}

/** Los escritos anteriores a las citas cortas las traen siempre completas y entre paréntesis. */
function citasPosibles(f: FuenteProblema): string[] {
  const { entera, corta } = formasDeCita(f);
  const anterior = `${(f.cita || f.titulo).trim()}${f.pagina ? `, p. ${f.pagina}` : ''}`;
  return [...new Set([`(${anterior})`, `(${entera})`, `(${corta})`, entera, corta])];
}

function partirEn(texto: string, citadas: FuenteProblema[]): TrozoDeEscrito[] {
  // Primero la cita más larga: una puede ser el comienzo de otra.
  const citas = citadas.flatMap((f) => citasPosibles(f).map((t) => ({ f, texto: t }))).sort((a, b) => b.texto.length - a.texto.length);
  const corte = new RegExp(`(${[MARCA_FALTA.source, ...citas.map((c) => `${literal(c.texto)}(?!\\d)`)].join('|')})`, 'gi');
  return texto
    .split(corte)
    .filter(Boolean)
    .map((t) => {
      const fuente = citas.find((c) => c.texto === t)?.f;
      if (fuente) return { texto: t, fuente };
      return new RegExp(`^${MARCA_FALTA.source}$`, 'i').test(t) ? { texto: t, falta: true } : { texto: t };
    });
}

/** El escrito por párrafos, con sus citas para tocar y el argumento del que sale cada uno. */
export function leerEscrito(texto: string, citadas: FuenteProblema[], argumentos?: ArgumentosDelEscrito | null): ParrafoDeEscrito[] {
  const partes = (argumentos?.lista ?? []).flatMap((a, i) =>
    a.parrafos.map((x) => ({
      argumento: i,
      papel: x.papel,
      // Un dato completado después no cambia de dónde sale el párrafo.
      patron: new RegExp(`^${x.texto.split(new RegExp(MARCA_FALTA.source, 'i')).map(literal).join('.+?')}$`),
    })),
  );
  let anterior: ParrafoDeEscrito['origen'] = null;
  return texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((linea) => {
      const parte = partes.find((x) => x.patron.test(linea));
      const origen = parte ? { argumento: parte.argumento, papel: parte.papel } : null;
      const empieza = !!origen && (anterior?.argumento !== origen.argumento || anterior.papel !== origen.papel);
      anterior = origen;
      return { trozos: partirEn(linea, citadas), titulo: esTitulo(linea), origen, empieza };
    });
}

/** «III. FUNDAMENTOS», «1. La multa no explica el monto»: corto, numerado o en mayúsculas, y sin punto final. */
function esTitulo(linea: string): boolean {
  if (linea.length > 160 || /[,;:]$/.test(linea) || MARCA_SOLA.test(linea)) return false;
  const enMayusculas = linea === linea.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{4}/.test(linea);
  return enMayusculas || (/^([IVXLC]+|[A-Z]|\d+(\.\d+)*)[.)°-]+\s/.test(linea) && !/\.$/.test(linea.replace(/^\S+\s/, '')));
}
const MARCA_SOLA = /^\[completar:[^\]]*\]$/i;

// --- Informe --------------------------------------------------------------------------

/** La sección «Argumentos» del informe: van todos, también los incompletos. */
export function argumentosParaInforme(argumentos: Argumento[], fuentes: FuenteProblema[]): string[] {
  return argumentos.flatMap((a, i) => {
    const nombres = (papel: PapelFuente) => fuentesDeArgumento(a, fuentes, papel).map(nombreConFecha).join('; ');
    const enContra = nombres('objecion');
    return [
      `${i + 1}. ${a.titulo.trim() || 'Argumento sin título'}`,
      a.fundamento.trim() && `- Fundamento: ${a.fundamento.trim()}`,
      `- Lo sostienen: ${nombres('fundamento') || 'ninguna fuente todavía'}.`,
      (a.objecion.trim() || enContra) && `- Objeción: ${[a.objecion.trim(), enContra && `Fuentes: ${enContra}.`].filter(Boolean).join(' ')}`,
      a.respuesta.trim() && `- Respuesta: ${a.respuesta.trim()}`,
      `- Estado: ${estadoDelArgumento(a, fuentes).texto}.`,
    ].filter((x): x is string => !!x);
  });
}
