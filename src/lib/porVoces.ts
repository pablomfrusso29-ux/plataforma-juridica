// Lógica de «Buscar por voces»: ordena lo que trae la base y lee qué eligió el
// abogado. Sin React ni Supabase, para poder probarla.

import { CLASES_FUENTE, type ClaseFuente, type FuentePorVoces, type FuenteProblema, type MarcaDeFuente } from './tipos';

/** Cuántas se muestran de entrada en cada clase. */
export const POR_TANDA = 10;

export const TITULO_CLASE: Record<ClaseFuente, string> = {
  Normativa: 'Normas',
  Precedentes: 'Dictámenes',
  Fallos: 'Fallos',
  Doctrina: 'Doctrina',
};

export type GrupoPorVoces = {
  clase: ClaseFuente;
  /** Coinciden con alguna voz, de más a menos. */
  coinciden: FuentePorVoces[];
  /** El resto de la guía de la materia (solo normas). */
  deLaMateria: FuentePorVoces[];
};

/** Separa por clase, en el orden en que llegan. Las clases sin nada no salen. */
export function agruparPorVoces(resultados: FuentePorVoces[]): GrupoPorVoces[] {
  return CLASES_FUENTE.map((clase) => {
    const de = resultados.filter((r) => r.clase === clase);
    return { clase, coinciden: de.filter((r) => r.coincidencias > 0), deLaMateria: de.filter((r) => r.coincidencias === 0) };
  }).filter((g) => g.coinciden.length + g.deLaMateria.length > 0);
}

export function claveDe(r: Pick<FuentePorVoces, 'fuente_tipo' | 'fuente_id'>): string {
  return `${r.fuente_tipo}:${r.fuente_id}`;
}

/** Lo que el abogado ya marcó en este caso, por clave de fuente. */
export function marcasDe(fuentes: Pick<FuenteProblema, 'clave' | 'decision' | 'posicion'>[]): Map<string, MarcaDeFuente> {
  const marcas = new Map<string, MarcaDeFuente>();
  for (const f of fuentes) {
    if (f.decision === 'descartada') marcas.set(f.clave, 'descartada');
    else if (f.decision === 'aceptada' && f.posicion !== 'neutra') marcas.set(f.clave, f.posicion);
  }
  return marcas;
}

/** Las que va a leer la IA con «Analizar con IA». */
export function cuantasElegidas(fuentes: Pick<FuenteProblema, 'decision'>[]): number {
  return fuentes.filter((f) => f.decision === 'aceptada').length;
}

/** El problema se trabaja con fuentes elegidas por voces: al reanalizar, la IA sigue leyendo solo esas. */
export function trabajaPorVoces(fuentes: Pick<FuenteProblema, 'decision' | 'por_voces'>[]): boolean {
  return fuentes.some((f) => f.por_voces && f.decision === 'aceptada');
}

/** «Coinciden 2 voces: Motivación y Plazos administrativos.» */
export function textoCoincidencia(r: Pick<FuentePorVoces, 'voces' | 'en_texto'>): string | null {
  const n = r.voces.length;
  if (n === 0) return null;
  const lista = n === 1 ? r.voces[0] : `${r.voces.slice(0, -1).join(', ')} y ${r.voces[n - 1]}`;
  if (r.en_texto) return `El texto nombra ${lista}.`;
  return `${n === 1 ? 'Coincide 1 voz' : `Coinciden ${n} voces`}: ${lista}.`;
}

/** Materias para elegir al definir un problema a mano; la base las lleva a las ramas del tesauro. */
export const MATERIAS = [
  'Administrativo',
  'Laboral',
  'Civil',
  'Comercial',
  'Consumo',
  'Familia',
  'Sucesiones',
  'Previsional',
  'Tributario',
  'Constitucional',
  'Penal',
] as const;
