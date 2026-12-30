// El recorrido del caso: entrevista, problemas, reunir, evaluar y actuar. Dice
// qué pasos se pueden abrir, cuáles están hechos y en cuál conviene retomar. El
// análisis se habilita recién con los problemas validados por el abogado.
import type { Consulta, Problema } from './tipos';

export type PasoRecorrido = 1 | 2 | 3 | 4 | 5;

export const PASOS_RECORRIDO: { n: PasoRecorrido; titulo: string; bajada: string; pregunta: string; ayuda: string }[] = [
  {
    n: 1,
    titulo: 'Entrevista',
    bajada: 'Preguntar y anotar',
    pregunta: '¿Qué te contó el cliente?',
    ayuda: 'Grabalo, subí un audio o escribilo. La IA saca los datos y te deja solo lo que falta preguntar.',
  },
  {
    n: 2,
    titulo: 'Problemas',
    bajada: 'Validarlos',
    pregunta: 'Estos son los problemas que surgen',
    ayuda: 'Corregí o sacá lo que no corresponda. Lo que valides es lo que se analiza.',
  },
  {
    n: 3,
    titulo: 'Reunir',
    bajada: 'Documentos',
    pregunta: '¿Qué hay que reunir?',
    ayuda: 'Marcá lo que ya tenés y pedile el resto al cliente en un solo mensaje.',
  },
  {
    n: 4,
    titulo: 'Evaluar',
    bajada: 'Qué conviene hacer',
    pregunta: '¿Qué conviene hacer?',
    ayuda: 'La IA busca en la Biblioteca y te propone el camino. La decisión es tuya.',
  },
  {
    n: 5,
    titulo: 'Actuar',
    bajada: 'El escrito',
    pregunta: 'El escrito',
    ayuda: 'Lo redacta la IA con lo que validaste. Revisalo, completá lo que falta y bajalo.',
  },
];

type ProblemaDelRecorrido = Pick<Problema, 'id' | 'estado' | 'tablero_estado'>;

export type SituacionRecorrido = {
  /** Hay relato, un audio transcripto o un documento. */
  hayMaterial: boolean;
  /** El servidor está sacando los datos del relato. */
  analizando: boolean;
  /** Problemas sin descartar. */
  problemas: ProblemaDelRecorrido[];
  /** El que se está mirando. */
  problema: ProblemaDelRecorrido | null;
  /** La IA está analizando ese problema. */
  armando: boolean;
  /** Documentos y datos pendientes de ese problema. */
  faltan: number;
  /** Escritos de ese problema y si alguno ya se presentó. */
  escritos: number;
  presentado: boolean;
};

/** Validado por el abogado. Los que ya se habían analizado antes de este recorrido también cuentan. */
export function estaConfirmado(p: Pick<Problema, 'estado' | 'tablero_estado'> | null): boolean {
  return !!p && p.estado !== 'descartado' && (p.estado === 'aceptado' || !!p.tablero_estado);
}

export function sePuedeAbrir(n: PasoRecorrido, s: SituacionRecorrido): boolean {
  if (n === 1) return true;
  if (n === 2) return s.problemas.length > 0;
  if (n === 5) return estaConfirmado(s.problema) && (s.escritos > 0 || s.problema!.tablero_estado === 'listo');
  return estaConfirmado(s.problema);
}

/** Dónde retomar: el paso más avanzado que tiene algo para hacer. */
export function pasoParaRetomar(s: SituacionRecorrido): PasoRecorrido {
  if (s.analizando || s.problemas.length === 0) return 1;
  if (!estaConfirmado(s.problema)) return 2;
  if (s.escritos > 0) return 5;
  return s.problema!.tablero_estado ? 4 : 3;
}

/** El paso que pide la dirección. Los enlaces de antes piden un apartado del tablero. */
export function pasoPedido(paso: string | undefined, apartado: string | undefined): PasoRecorrido | null {
  const n = Number(paso);
  if (PASOS_RECORRIDO.some((x) => x.n === n)) return n as PasoRecorrido;
  if (!apartado) return null;
  return apartado === 'saber' ? 3 : 4;
}

/** Si ese paso ya está hecho: en la barra queda en verde. */
export function pasoHecho(n: PasoRecorrido, s: SituacionRecorrido): boolean {
  if (n === 1) return s.problemas.length > 0 && !s.analizando;
  if (n === 2) return s.problemas.length > 0 && s.problemas.every(estaConfirmado);
  if (!estaConfirmado(s.problema)) return false;
  // Con el análisis pedido se siguió con lo que había: lo pendiente se ve al costado.
  if (n === 3) return s.faltan === 0 || !!s.problema!.tablero_estado;
  if (n === 4) return s.problema!.tablero_estado === 'listo' && !s.armando;
  return s.presentado;
}

export const cuantoFalta = (n: number) => (n === 1 ? 'Falta 1' : `Faltan ${n}`);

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
  const antes = limpio(t.slice(0, pedir.index).replace(/^[^:.]{0,30}\b(?:tienen?|tener)\b[^:.]{0,20}:\s*/i, ''));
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

/**
 * Quién lo consigue: lo que sale de una oficina o de un expediente lo pide el
 * abogado; el resto lo trae el cliente. Es solo para ordenar la lista.
 */
export function loConsigueElAbogado(documento: string): boolean {
  return /\b(?:vista (?:del|de)|expediente|oficio|informes? (?:de|del|a)\b|legajo|sumario administrativo|registro (?:de|del) |dominio|normativa|reglamento|convenio colectivo)/i.test(documento);
}
