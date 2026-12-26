// Catálogo de escritos que el tablero puede sugerir: los previos al juicio
// (previos.ts) y los modelos del expediente (modelos.ts).

import type { CaminoJuridico } from '../tipos';

import { CAMPOS_COMUNES, MODELOS, type Modelo } from './modelos';
import { completarEscrito, ESCRITOS_PREVIOS, type Escrito as Previo } from './previos';
import { rellenar } from './rellenar';

export type DatosDelProblema = {
  fecha: string;
  contraparte: string | null;
  hechos: string | null;
  pretension: string | null;
  fundamentos: string;
  citas: string;
};

export type Escrito = {
  id: string;
  titulo: string;
  camino: CaminoJuridico | null;
  /** Arma el texto con los datos del problema. Lo que falta queda marcado. */
  armar: (d: DatosDelProblema) => string;
};

function dePrevio(e: Previo): Escrito {
  return {
    id: e.id,
    titulo: e.titulo,
    camino: e.camino,
    armar: (d) => completarEscrito(e, { ...d, cliente: null }),
  };
}

function deModelo(m: Modelo): Escrito {
  return {
    id: m.id,
    titulo: m.titulo,
    camino: null,
    armar: (d) => {
      const valores: Record<string, string> = {};
      const conOrigen = m.campos.some((c) => c.desde);
      for (const c of m.campos) {
        if (c.desde) valores[c.clave] = d[c.desde] ?? '';
        // Si el modelo no dice qué va en cada campo, los largos reciben los hechos y las citas.
        else if (c.largo && !conOrigen) valores[c.clave] = [d.hechos, d.fundamentos].filter(Boolean).join('\n\n');
      }
      const etiquetas = Object.fromEntries([...CAMPOS_COMUNES, ...m.campos].map((c) => [c.clave, c.etiqueta]));
      const r = rellenar(m, valores, etiquetas);
      return `${r.sumilla}\n\n${r.cuerpo}`;
    },
  };
}

export const ESCRITOS: Escrito[] = [...ESCRITOS_PREVIOS.map(dePrevio), ...MODELOS.filter((m) => !m.soloExpediente).map(deModelo)];

export function buscarEscrito(id: string | null | undefined): Escrito | undefined {
  return id ? ESCRITOS.find((e) => e.id === id) : undefined;
}

export function escritoPorCamino(camino: CaminoJuridico): Escrito | undefined {
  return ESCRITOS.find((e) => e.camino === camino);
}
