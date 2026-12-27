// Filtros y orden de la lista de la Biblioteca: por jurisdicción, tipo de
// fuente y materia, agrupada por clase y lugar. Sin acceso a la base, para
// poder probarla.

import type { ItemBiblioteca } from './biblioteca';
import { grupoDe, NOMBRE_CORTO, NOMBRE_GRUPO, PROVINCIAS, type Grupo, type Lugar } from './gruposNormas';

export type Seccion = Grupo | 'fallos' | 'dictamenes' | 'plenarias' | 'doctrina' | 'citadas';

/** En el orden de la pantalla. */
export const SECCIONES: { id: Seccion; nombre: string }[] = [
  ...(['constituciones', 'codigos', 'leyes', 'decretos', 'resoluciones'] as const).map((id) => ({ id, nombre: NOMBRE_GRUPO[id] })),
  { id: 'fallos', nombre: 'Fallos' },
  { id: 'dictamenes', nombre: 'Dictámenes' },
  { id: 'plenarias', nombre: 'Resoluciones plenarias' },
  { id: 'doctrina', nombre: 'Doctrina' },
  { id: 'otras', nombre: NOMBRE_GRUPO.otras },
  { id: 'citadas', nombre: 'Normas citadas, sin texto completo' },
];

export const LUGARES_EN_ORDEN: Lugar[] = ['nacion', ...PROVINCIAS, 'internacional'];

/** El Código Civil y Comercial tiene su propia pantalla, artículo por artículo. */
export const ID_CCYC = 'ccyc';

/** Lo que regula, porque sus voces están en los artículos y no en el código. */
const MATERIAS_CCYC = [
  'Parte general civil',
  'Obligaciones',
  'Contratos',
  'Responsabilidad civil y daños',
  'Consumo',
  'Derechos reales',
  'Familia',
  'Sucesiones',
];

export type Fuente = ItemBiblioteca & { seccion: Seccion; materias: string[] };

export function seccionDe(i: Pick<ItemBiblioteca, 'id' | 'tipo' | 'titulo' | 'categoria'>): Seccion {
  if (i.tipo === 'fallo') return 'fallos';
  if (i.tipo === 'dictamen') return 'dictamenes';
  if (i.tipo === 'plenaria') return 'plenarias';
  if (i.tipo === 'doctrina') return 'doctrina';
  // Las normas citadas en otras fuentes tienen resumen o enlace, no el articulado.
  return i.id.startsWith('r-') ? 'citadas' : grupoDe({ tipo: i.categoria, titulo: i.titulo });
}

export function ordenar(items: ItemBiblioteca[], materiaDeVoz: Map<number, string>): Fuente[] {
  return items.map((i) => ({
    ...i,
    seccion: seccionDe(i),
    materias:
      i.id === ID_CCYC ? MATERIAS_CCYC : [...new Set(i.voces.flatMap((v) => materiaDeVoz.get(v.id) ?? []))],
  }));
}

export type Filtros = {
  lugar: Lugar | null;
  /** Con una provincia elegida, sumar lo nacional, que también rige ahí. */
  conNacional: boolean;
  seccion: Seccion | null;
  materia: string | null;
};

const enLugar = (f: Fuente, { lugar, conNacional }: Filtros) => {
  if (!lugar || f.lugar === lugar) return true;
  if (lugar === 'nacion' || !conNacional) return false;
  // Un fallo sin lugar es de una provincia que no está cargada; lo demás no dice de dónde es.
  return f.lugar === 'nacion' || f.lugar === 'internacional' || (!f.lugar && f.seccion !== 'fallos');
};
const enSeccion = (f: Fuente, { seccion }: Filtros) => !seccion || f.seccion === seccion;
const enMateria = (f: Fuente, { materia }: Filtros) => !materia || f.materias.includes(materia);

export type Conteo<T> = { total: number; de: Map<T, number> };

function contar<T>(fuentes: Fuente[], claves: (f: Fuente) => T[]): Conteo<T> {
  const de = new Map<T, number>();
  for (const f of fuentes) for (const k of claves(f)) de.set(k, (de.get(k) ?? 0) + 1);
  return { total: fuentes.length, de };
}

/** La lista filtrada y cuánto queda en cada opción si se cambia solo ese filtro. */
export function filtrar(base: Fuente[], filtros: Filtros) {
  const lugares = base.filter((f) => enSeccion(f, filtros) && enMateria(f, filtros));
  const secciones = base.filter((f) => enLugar(f, filtros) && enMateria(f, filtros));
  const materias = base.filter((f) => enLugar(f, filtros) && enSeccion(f, filtros));
  return {
    lista: materias.filter((f) => enMateria(f, filtros)),
    porLugar: contar(lugares, (f) => (f.lugar ? [f.lugar] : [])),
    porSeccion: contar(secciones, (f) => [f.seccion]),
    porMateria: contar(materias, (f) => f.materias),
    /** Normas que el filtro de materia deja afuera porque nadie les asignó una. */
    sinMateria: filtros.materia ? materias.filter((f) => f.id.startsWith('n-') && f.materias.length === 0) : [],
  };
}

export type GrupoDeLugar = { clave: string; lugar: Lugar | null; nombre: string | null; fuentes: Fuente[] };
export type GrupoDeSeccion = { id: Seccion; nombre: string; total: number; lugares: GrupoDeLugar[] };

/** Un acceso a otra pantalla, que se muestra en su lugar aunque no haya fuentes en la lista. */
export type Acceso = { seccion: Seccion; lugar: Lugar };

export function agrupar(lista: Fuente[], accesos: Acceso[] = []): GrupoDeSeccion[] {
  return SECCIONES.flatMap(({ id, nombre }) => {
    const deSeccion = lista.filter((f) => f.seccion === id);
    const lugares = [...LUGARES_EN_ORDEN, null].flatMap((lugar): GrupoDeLugar[] => {
      const fuentes = deSeccion.filter((f) => f.lugar === lugar);
      if (fuentes.length === 0 && !accesos.some((a) => a.seccion === id && a.lugar === lugar)) return [];
      return [{ clave: `${id}-${lugar ?? 'sin'}`, lugar, nombre: nombreDeLugar(id, lugar), fuentes }];
    });
    return lugares.length ? [{ id, nombre, total: deSeccion.length, lugares }] : [];
  });
}

function nombreDeLugar(seccion: Seccion, lugar: Lugar | null): string | null {
  if (lugar === 'nacion') return seccion === 'fallos' ? 'Federales y nacionales' : 'Nación';
  if (lugar) return NOMBRE_CORTO[lugar];
  return seccion === 'fallos' ? 'Otras provincias' : null;
}

/** Las fuentes que comparten más voces con esta. */
export function delMismoTema(fuente: Pick<ItemBiblioteca, 'id' | 'voces'>, todas: ItemBiblioteca[], limite = 5): ItemBiblioteca[] {
  const voces = new Set(fuente.voces.map((v) => v.id));
  if (voces.size === 0) return [];
  return todas
    .filter((f) => f.id !== fuente.id)
    .map((f) => ({ f, n: f.voces.filter((v) => voces.has(v.id)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, limite)
    .map((x) => x.f);
}
