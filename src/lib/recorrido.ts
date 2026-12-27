// El recorrido de la consulta: entrevista, problema, lo que falta, análisis y
// estrategia. Dice qué pasos se pueden abrir, cómo está cada uno y en cuál
// conviene retomar. El análisis se habilita recién con el problema confirmado.
import type { Apartado } from './tablero';
import type { Consulta, Problema } from './tipos';

export type PasoRecorrido = 1 | 2 | 3 | 4 | 5;

export const PASOS_RECORRIDO: { n: PasoRecorrido; titulo: string; pregunta: string; ayuda: string }[] = [
  {
    n: 1,
    titulo: 'Entrevista',
    pregunta: '¿Qué te contó el cliente?',
    ayuda: 'Subí un audio o escribí. Todo lo que sigue sale de acá, así que leelo antes de avanzar.',
  },
  {
    n: 2,
    titulo: 'Problema',
    pregunta: '¿Cuál es el problema jurídico?',
    ayuda: 'Confirmalo o corregilo: de acá sale qué falta pedir y qué se analiza.',
  },
  {
    n: 3,
    titulo: 'Lo que falta',
    pregunta: '¿Qué falta pedirle?',
    ayuda: 'Los documentos y datos que hacen falta para este problema. Marcá lo que ya tenés y pedile el resto todo junto.',
  },
  {
    n: 4,
    titulo: 'Análisis',
    pregunta: '¿Qué dice el derecho?',
    ayuda: 'Normas y fallos que aplican, tus argumentos y lo que va a contestar la otra parte. Cotejá las citas antes de usarlas.',
  },
  {
    n: 5,
    titulo: 'Estrategia',
    pregunta: '¿Qué estrategia elegís?',
    ayuda: 'Vos decidís el camino. Con eso quedan los pasos a seguir, y podés sumar los que quieras.',
  },
];

export type SituacionRecorrido = {
  /** Hay relato, un audio transcripto o un documento. */
  hayMaterial: boolean;
  /** El servidor está separando los problemas. */
  analizando: boolean;
  /** Problemas sin descartar. */
  problemas: Pick<Problema, 'id' | 'estado' | 'tablero_estado' | 'decisiones'>[];
  /** El que se está mirando. */
  problema: Pick<Problema, 'id' | 'estado' | 'tablero_estado' | 'decisiones'> | null;
  /** La IA está analizando ese problema. */
  armando: boolean;
  /** Documentos y datos pendientes de ese problema. */
  faltan: number;
};

/** Confirmado por el abogado. Los que ya se habían analizado antes de este recorrido también cuentan. */
export function estaConfirmado(p: Pick<Problema, 'estado' | 'tablero_estado'> | null): boolean {
  return !!p && p.estado !== 'descartado' && (p.estado === 'aceptado' || !!p.tablero_estado);
}

export function sePuedeAbrir(n: PasoRecorrido, s: SituacionRecorrido): boolean {
  if (n === 1) return true;
  if (n === 2) return s.hayMaterial || s.analizando || s.problemas.length > 0;
  return estaConfirmado(s.problema);
}

/** Dónde retomar: el paso más avanzado que tiene algo para hacer. */
export function pasoParaRetomar(s: SituacionRecorrido): PasoRecorrido {
  if (!estaConfirmado(s.problema)) return s.analizando || s.problemas.length > 0 ? 2 : 1;
  if (s.problema!.tablero_estado === 'listo') return 5;
  if (s.problema!.tablero_estado) return 4;
  return s.faltan > 0 ? 3 : 4;
}

/** El paso que pide la dirección. Los enlaces de antes piden un apartado del tablero. */
export function pasoPedido(paso: string | undefined, apartado: string | undefined): PasoRecorrido | null {
  const n = Number(paso);
  if (PASOS_RECORRIDO.some((x) => x.n === n)) return n as PasoRecorrido;
  if (!apartado) return null;
  return apartado === 'saber' ? 3 : apartado === 'hacer' ? 5 : 4;
}

/** Los apartados del tablero que quedan en el paso «Análisis»; los demás tienen su propio paso. */
export const APARTADOS_DEL_ANALISIS: { id: Apartado; titulo: string }[] = [
  { id: 'fuentes', titulo: 'Fuentes' },
  { id: 'argumentos', titulo: 'Argumentos' },
  { id: 'contra', titulo: 'En contra' },
  { id: 'plazos', titulo: 'Plazos' },
  { id: 'falta', titulo: 'Puntos sin fuente' },
];

export const cuantoFalta = (n: number) => (n === 1 ? 'Falta 1' : `Faltan ${n}`);

/** Cómo está cada paso, en pocas palabras, para la barra de arriba. */
export function estadoDelPaso(n: PasoRecorrido, s: SituacionRecorrido): { texto: string; hecho: boolean } {
  const listo = s.problema?.tablero_estado === 'listo';
  const confirmado = estaConfirmado(s.problema);
  if (n === 1) return s.hayMaterial ? { texto: 'Relato cargado', hecho: true } : { texto: 'Para cargar', hecho: false };
  if (n === 2) {
    if (s.analizando) return { texto: 'Buscando…', hecho: false };
    if (confirmado) return { texto: 'Confirmado', hecho: true };
    if (s.problemas.length > 0) return { texto: 'Para confirmar', hecho: false };
    return { texto: s.hayMaterial ? 'Para definir' : 'Todavía no', hecho: false };
  }
  if (!confirmado) return { texto: 'Todavía no', hecho: false };
  if (n === 3) return s.faltan ? { texto: cuantoFalta(s.faltan), hecho: false } : { texto: 'Completo', hecho: true };
  if (n === 4) {
    if (s.armando) return { texto: 'Analizando…', hecho: false };
    return listo ? { texto: 'Hecho', hecho: true } : { texto: s.problema?.tablero_estado === 'error' ? 'Se cortó' : 'Para hacer', hecho: false };
  }
  if (!listo) return { texto: 'Después del análisis', hecho: false };
  return Object.keys(s.problema?.decisiones ?? {}).length > 0 ? { texto: 'Elegida', hecho: true } : { texto: 'Para revisar', hecho: false };
}

/** Si el relato cambió después de separar los problemas o de analizar. Falso sin la migración. */
export function relatoMasNuevo(c: Pick<Consulta, 'relato_at'>, hecho: string | null): boolean {
  return !!c.relato_at && !!hecho && Date.parse(c.relato_at) > Date.parse(hecho);
}

// --- Documentos -----------------------------------------------------------------

export type DocumentosDelProblema = {
  /** Los que el cliente dice tener, como los contó el análisis. */
  tiene: string | null;
  /** Los que hay que pedirle, uno por renglón. */
  aPedir: string[];
  /** Aclaraciones que no son un documento. */
  nota: string | null;
};

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const limpio = (t: string) => t.trim().replace(/^(?:y|e)\s+/i, '').replace(/[.;,\s]+$/, '').trim();

/** Corta por «;», y si no hay, por renglones o por comas; nunca adentro de un paréntesis. */
function separar(texto: string): string[] {
  const corte = texto.includes(';') ? ';' : texto.includes('\n') ? '\n' : ',';
  const partes: string[] = [];
  let hondo = 0;
  let actual = '';
  for (const letra of texto) {
    if (letra === '(') hondo++;
    if (letra === ')') hondo = Math.max(0, hondo - 1);
    if (letra === corte && hondo === 0) {
      partes.push(actual);
      actual = '';
    } else actual += letra;
  }
  partes.push(actual);
  return partes.map((x) => limpio(x.replace(/^\s*[-•*]\s*/, ''))).filter(Boolean).map(mayuscula);
}

/**
 * El análisis escribe los documentos en un párrafo: «Tiene: … Hay que pedirle:
 * a; b; c. Conviene…». Si no se reconoce la lista de lo que hay que pedir, todo
 * queda como nota y no se inventa ningún renglón.
 */
export function documentosDelProblema(texto: string | null): DocumentosDelProblema {
  const t = texto?.trim();
  if (!t) return { tiene: null, aPedir: [], nota: null };
  const pedir = /(?:hay que pedir(?:le|les)?|(?:a|para) pedir(?:le|les)?|pedir(?:le|les)?|faltan?)(?:\s+(?:al cliente|a la clienta))?\s*:/i.exec(t);
  if (!pedir) return { tiene: null, aPedir: [], nota: t };
  const antes = limpio(t.slice(0, pedir.index).replace(/^[^:.]{0,30}\btiene[^:.]{0,20}:\s*/i, ''));
  const resto = t.slice(pedir.index + pedir[0].length);
  // La lista termina en el primer punto seguido de una oración nueva.
  const fin = /\.\s+(?=\p{Lu})/u.exec(resto);
  const lista = fin ? resto.slice(0, fin.index) : resto;
  const cola = fin ? resto.slice(fin.index + 1).trim() : '';
  return { tiene: antes ? mayuscula(antes) : null, aPedir: [...new Set(separar(lista))], nota: cola || null };
}

/** Los que siguen sin llegar. */
export function documentosPendientes(p: Pick<Problema, 'documentos' | 'documentos_recibidos'>): string[] {
  const ya = new Set(p.documentos_recibidos ?? []);
  return documentosDelProblema(p.documentos).aPedir.filter((d) => !ya.has(d));
}
