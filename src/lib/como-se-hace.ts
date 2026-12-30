// «Lo voy a hacer así»: lo que se confirma antes de redactar. Casi todo ya está
// en el caso; lo que se elige acá viaja en las indicaciones del pedido, y de ahí
// se vuelve a leer cuando el escrito se pide de nuevo.
import type { FuenteProblema } from './tipos';

export type Eleccion = {
  breve: boolean;
  /** Si el escrito cita los fallos que encontró el análisis. */
  fallos: boolean;
  /** Lo que el abogado quiere sumar o cuidar. */
  algoMas: string;
};

export const COMO_SIEMPRE: Eleccion = { breve: false, fallos: true, algoMas: '' };

const PEDIDO = 'El abogado pidió: ';
const BREVE = 'Extensión: breve, unas 1.500 palabras, sin dejar afuera rubros, defensas ni prueba.';
const SIN_FALLOS = 'No cites ni nombres fallos; las normas sí.';
/** Lo que entra sin sacarle lugar a las pautas del estudio (ver LARGO_INDICACIONES). */
export const LARGO_PEDIDO = 550;

/** Los que ya son cortos: no se pregunta la extensión. */
const SIEMPRE_CORTOS = ['carta-documento', 'nota', 'pronto-despacho', 'providencia'];
export const llevaExtension = (tipo: string) => !SIEMPRE_CORTOS.includes(tipo);

const corto = (t: string, n: number) => {
  const x = t.trim().replace(/\s+/g, ' ');
  return x.length > n ? `${x.slice(0, n).replace(/\s\S*$/, '')}…` : x;
};

export function lineasDeEleccion(e: Eleccion, tipo: string): string[] {
  return [
    ...(e.algoMas.trim() ? [`${PEDIDO}${corto(e.algoMas, LARGO_PEDIDO)}`] : []),
    ...(e.breve && llevaExtension(tipo) ? [BREVE] : []),
    ...(e.fallos ? [] : [SIN_FALLOS]),
  ];
}

/** Lo que se había elegido para un escrito, según las indicaciones que quedaron guardadas. */
export function eleccionGuardada(indicaciones: string | null | undefined): Eleccion {
  const lineas = (indicaciones ?? '').split('\n');
  return {
    breve: lineas.includes(BREVE),
    fallos: !lineas.includes(SIN_FALLOS),
    algoMas: lineas.find((l) => l.startsWith(PEDIDO))?.slice(PEDIDO.length) ?? '',
  };
}

/** Un cambio pedido sobre un escrito hecho: lo nuevo va primero, y lo que se había pedido antes sigue valiendo. */
export function conPedidoNuevo(antes: Eleccion, nuevo: string): Eleccion {
  return { ...antes, algoMas: [nuevo.trim(), antes.algoMas.trim()].filter(Boolean).join(' Además, como antes: ') };
}

// Cómo se reconoce de qué provincia es una norma por su identificador.
const PROVINCIA_EN_ID: Record<string, string> = { tdf: 'tdf', mza: 'mendoza', cba: 'cordoba', pba: 'pba', caba: 'caba' };

/**
 * Las normas del análisis que son de otra provincia que la del caso: pasa si se
 * cambió la provincia después de analizar. Con esas no se puede redactar.
 */
export function normasDeOtraProvincia<F extends Pick<FuenteProblema, 'norma_id' | 'decision'>>(fuentes: F[], jurisdiccion: string): F[] {
  return fuentes.filter((f) => {
    if (f.decision === 'descartada') return false;
    const de = PROVINCIA_EN_ID[/^[a-z]+-(tdf|mza|cba|pba|caba)(?:-|$)/.exec(f.norma_id ?? '')?.[1] ?? ''];
    return !!de && de !== jurisdiccion;
  });
}
