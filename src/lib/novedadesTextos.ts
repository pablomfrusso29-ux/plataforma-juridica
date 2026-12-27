// Cómo se agrupan y se cuentan las novedades. Sin acceso a datos, para probarlo
// solo (npm run test:novedades).

export type Clase = 'ley_tdf' | 'estado_tdf' | 'ley_nacional' | 'cambio_nacional' | 'opc' | 'fallo';
export type Estado = 'nueva' | 'por_cargar' | 'agregada' | 'descartada';

export type Novedad = {
  id: number;
  clase: Clase;
  titulo: string;
  detalle: string | null;
  fecha: string | null;
  url: string;
  norma_id: string | null;
  estado: Estado;
  resultado: string | null;
};

export type FuenteRevisada = { fuente: string; revisada_el: string | null; resultado: string | null; error: string | null };

/** Los sitios que se revisan solos, en el orden en que se recorren. */
export const FUENTES: { fuente: string; nombre: string }[] = [
  { fuente: 'saij', nombre: 'Leyes de Tierra del Fuego' },
  { fuente: 'infoleg_cambios', nombre: 'Cambios en las normas nacionales que ya tenés' },
  { fuente: 'infoleg_leyes', nombre: 'Leyes nacionales nuevas' },
  { fuente: 'opc', nombre: 'Contrataciones de la Provincia (O.P.C.)' },
  { fuente: 'fallos_caba', nombre: 'Fallos del Tribunal Superior de CABA' },
];

/** Los que bloquean o prohíben la revisión automática, o todavía no la tienen. */
export const A_MANO: { fuente: string; nombre: string; porque: string; url: string }[] = [
  {
    fuente: 'juris_tdf',
    nombre: 'Fallos de Tierra del Fuego (Juris)',
    porque: 'El sitio bloquea la revisión automática.',
    url: 'https://juris.justierradelfuego.gov.ar/',
  },
  {
    fuente: 'csjn',
    nombre: 'Fallos de la Corte Suprema',
    porque: 'El sitio bloquea la revisión automática.',
    url: 'https://sjconsulta.csjn.gov.ar/sjconsulta/fallos/consulta.html',
  },
  {
    fuente: 'cordoba',
    nombre: 'Fallos de Córdoba (Jurisemia)',
    porque: 'Sus condiciones no permiten la descarga masiva sin autorización.',
    url: 'https://www.justiciacordoba.gob.ar/Jurisemia/',
  },
  {
    fuente: 'legislatura_tdf',
    nombre: 'Últimas sanciones de la Legislatura fueguina',
    porque: 'SAIJ suma las leyes una vez por mes: acá se ven las más recientes.',
    url: 'https://www.legistdf.gob.ar/',
  },
];

const GRUPOS: { clases: Clase[]; titulo: string }[] = [
  { clases: ['estado_tdf', 'cambio_nacional'], titulo: 'Cambios en normas que ya tenés' },
  { clases: ['ley_tdf'], titulo: 'Leyes nuevas de Tierra del Fuego' },
  { clases: ['ley_nacional'], titulo: 'Leyes nacionales nuevas' },
  { clases: ['opc'], titulo: 'Contrataciones de la Provincia' },
  { clases: ['fallo'], titulo: 'Fallos nuevos' },
];

/** Primero lo que puede dejar desactualizado algo que ya se usa. */
export function agrupar(novedades: Novedad[]): { titulo: string; clases: Clase[]; filas: Novedad[] }[] {
  return GRUPOS.map((g) => ({ ...g, filas: novedades.filter((n) => g.clases.includes(n.clase)) })).filter((g) => g.filas.length > 0);
}

/** Qué dice el botón que acepta cada novedad. */
export function accionDe(clase: Clase): string {
  if (clase === 'cambio_nacional') return 'Marcar para actualizar';
  if (clase === 'estado_tdf') return 'Actualizar';
  if (clase === 'fallo') return 'Anotar para cargar';
  return 'Agregar';
}

/** «hoy», «ayer», «hace 3 días». */
export function haceCuanto(dias: number): string {
  if (dias <= 0) return 'hoy';
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
}

/** La búsqueda es tan vieja como la fuente que hace más que no se revisa; null si falta alguna. */
export function ultimaBusqueda(fuentes: FuenteRevisada[]): string | null {
  const fechas = FUENTES.map((f) => fuentes.find((x) => x.fuente === f.fuente)?.revisada_el ?? null);
  if (fechas.some((f) => !f)) return null;
  return (fechas as string[]).reduce((a, b) => (Date.parse(a) < Date.parse(b) ? a : b));
}

/** La frase de estado, igual en la tarjeta del panel y en la pantalla. */
export function fraseEstado(nuevas: number, diasDesdeBusqueda: number | null): string {
  const cuantas = nuevas === 0 ? 'Nada para revisar' : nuevas === 1 ? '1 novedad para revisar' : `${nuevas} novedades para revisar`;
  if (diasDesdeBusqueda === null) return nuevas === 0 ? 'Todavía no se buscó en todos los sitios' : cuantas;
  return `${cuantas} · última búsqueda: ${haceCuanto(diasDesdeBusqueda)}`;
}
