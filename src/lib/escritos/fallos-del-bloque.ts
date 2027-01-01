// Los fallos que se pueden citar en cada bloque. Se ofrecen por las voces del
// tesauro que le tocan al bloque; que compartan la voz no dice que sirvan, así
// que al escrito entra solo el que marca el abogado, con la cita de la base.
import { comillasRectas } from '../comillas';
import { textoPlano, type Armado, type Renglon, type Valores } from './bloques';

const CUIDADO = ['Cuidado personal', 'Plan de parentalidad', 'Responsabilidad parental'];
const COMUNICACION = ['Régimen de comunicación', 'Plan de parentalidad'];
const BIENES = ['Régimen patrimonial del matrimonio', 'Liquidación de la comunidad'];

/** `antes` pone primero, dentro de cada lugar, los que hablan de lo del bloque. */
type Busqueda = { voces: string[]; antes?: RegExp };

export const VOCES_POR_BLOQUE: Record<string, Record<string, Busqueda>> = {
  'alim-demanda-bloques': {
    obl: { voces: ['Alimentos', 'Responsabilidad parental'] },
    may: { voces: ['Alimentos a hijos mayores'] },
    est: { voces: ['Alimentos a hijos mayores'], antes: /estudi|capacita/i },
    nec: { voces: ['Alimentos'], antes: /necesidad|gasto|cuantía|monto/i },
    pos: { voces: ['Alimentos'], antes: /ingreso|capacidad|posibilidad|caudal|monto/i },
    cui: { voces: ['Alimentos', 'Cuidado personal'], antes: /cuidado|tareas/i },
    pro: { voces: ['Alimentos'], antes: /provisori/i },
    int: { voces: ['Alimentos', 'Incumplimiento alimentario'], antes: /desde cuándo|retroactiv|atrasad|intereses/i },
  },
  'alim-aumento-bloques': {
    cre: { voces: ['Alimentos'], antes: /aumento|elevación|edad|modificación/i },
    inf: { voces: ['Alimentos'], antes: /aumento|elevación|inflaci|actualiza|índice/i },
    ing: { voces: ['Alimentos'], antes: /aumento|elevación|ingreso|capacidad/i },
    tie: { voces: ['Alimentos', 'Cuidado personal'], antes: /cuidado|aumento/i },
    pro: { voces: ['Alimentos'], antes: /provisori/i },
  },
  'alim-impagas-bloques': {
    emb: { voces: ['Incumplimiento alimentario', 'Alimentos'], antes: /embargo|liquidación|atrasad/i },
    des: { voces: ['Incumplimiento alimentario', 'Alimentos'], antes: /retención|descuento|empleador|embargo/i },
    reg: { voces: ['Incumplimiento alimentario', 'Alimentos'], antes: /registro|deudor/i },
    med: { voces: ['Incumplimiento alimentario', 'Alimentos'], antes: /incumpl|sanci|astreintes|razonable/i },
  },
  'divorcio-demanda-bloques': {
    sep: { voces: ['Divorcio', 'Liquidación de la comunidad'], antes: /separación/i },
    viv: { voces: ['Atribución de la vivienda familiar'] },
    cui: { voces: [...CUIDADO, 'Régimen de comunicación'] },
    ali: { voces: ['Alimentos'] },
    bie: { voces: BIENES },
    com: { voces: ['Compensación económica'] },
  },
  'divorcio-conjunto-bloques': {
    sep: { voces: ['Divorcio', 'Liquidación de la comunidad'], antes: /separación/i },
    viv: { voces: ['Atribución de la vivienda familiar', 'Convenio regulador'] },
    cui: { voces: [...CUIDADO, 'Régimen de comunicación'] },
    ali: { voces: ['Alimentos', 'Convenio regulador'], antes: /convenio|acuerdo/i },
    bie: { voces: [...BIENES, 'Convenio regulador'] },
    com: { voces: ['Compensación económica', 'Convenio regulador'] },
  },
  'cuidado-demanda-bloques': {
    com: { voces: CUIDADO, antes: /compartid|indistint/i },
    alt: { voces: CUIDADO, antes: /alternad|compartid/i },
    uni: { voces: CUIDADO, antes: /unipersonal|unilateral/i },
    reg: { voces: COMUNICACION, antes: /comunicaci/i },
    aco: { voces: [...COMUNICACION, 'Interés superior del niño'], antes: /supervis|asistid|acompañ/i },
    inc: { voces: COMUNICACION, antes: /incumpl|impedi/i },
    pro: { voces: [...COMUNICACION, 'Cuidado personal'], antes: /provisori|cautelar/i },
  },
  'viaje-pedido-bloques': {
    con: { voces: COMUNICACION },
    amp: { voces: ['Responsabilidad parental', 'Interés superior del niño'], antes: /viaj|salir del país/i },
    urg: { voces: ['Responsabilidad parental', 'Interés superior del niño'], antes: /viaj|salir del país/i },
  },
};

export type FalloDelBloque = {
  id: string;
  cita: string;
  jurisdiccion: string;
  fecha: string;
  tema: string | null;
  voces_oficiales: string | null;
  resumen_oficial: string | null;
  /** Las voces del bloque que tiene. */
  voces: string[];
};

const PROPIA = 'Tierra del Fuego';
/** La Corte Suprema y los tribunales nacionales no son de otra provincia. */
export const deOtraProvincia = (jurisdiccion: string) => jurisdiccion !== PROPIA && jurisdiccion !== 'Nación';

/** Primero los de Tierra del Fuego, después los nacionales y al final los de otras provincias. */
export function ordenarFallos(fallos: FalloDelBloque[], { antes }: Busqueda): FalloDelBloque[] {
  const lugar = (f: FalloDelBloque) => (f.jurisdiccion === PROPIA ? 0 : deOtraProvincia(f.jurisdiccion) ? 2 : 1);
  const habla = (f: FalloDelBloque) => (antes?.test([f.tema, f.voces_oficiales, f.resumen_oficial, f.cita].join(' ')) ? 0 : 1);
  return [...fallos].sort((a, b) => lugar(a) - lugar(b) || habla(a) - habla(b) || b.voces.length - a.voces.length || b.fecha.localeCompare(a.fecha));
}

// --- Los que el abogado marcó, guardados con el escrito ---------------------------------

export type Cita = { bloque: string; id: string; cita: string; dice: string };

export function leerCitas(v: Valores): Cita[] {
  try {
    const c: unknown = JSON.parse(v.citas || '[]');
    return Array.isArray(c) ? c.filter((x): x is Cita => !!x && ['bloque', 'id', 'cita', 'dice'].every((k) => typeof x[k] === 'string')) : [];
  } catch {
    return [];
  }
}

export const guardarCitas = (v: Valores, citas: Cita[]): Valores => ({ ...v, citas: citas.length ? JSON.stringify(citas) : '' });

const sinPunto = (t: string) => t.trim().replace(/[\s.]+$/, '');

export function textoDeLaCita({ cita, dice }: Pick<Cita, 'cita' | 'dice'>): string {
  const d = sinPunto(dice);
  return d ? `${d.charAt(0).toUpperCase()}${d.slice(1)} (${sinPunto(cita)}).` : `Sobre este punto se cita: ${sinPunto(cita)}.`;
}

/** Pone cada cita al final de su bloque (si el bloque no va, tampoco la cita) y deja las comillas rectas. */
export function conCitas(armado: Armado, citas: Cita[]): Armado {
  const renglones: Renglon[] = [];
  armado.renglones.forEach((r, i) => {
    renglones.push(r);
    if (!r.bloque || armado.renglones.slice(i + 1).some((x) => x.bloque === r.bloque)) return;
    for (const c of citas) if (c.bloque === r.bloque) renglones.push({ clase: 'parrafo', bloque: r.bloque, partes: [{ tipo: 'dato', texto: textoDeLaCita(c) }] });
  });
  const rectos = renglones.map((r) => ({ ...r, partes: r.partes.map((p) => ({ ...p, texto: comillasRectas(p.texto) })) }));
  return { ...armado, sumilla: comillasRectas(armado.sumilla), renglones: rectos, cuerpo: textoPlano(rectos) };
}
