// Las defensas de una contestación, en capas: la principal, las que van en
// subsidio si esa no prospera y las que no dependen de ninguna. Se acumulan, y
// el abogado saca las que no quiere. Lo usan la app y el servidor.

export type RolDeDefensa = 'principal' | 'subsidiaria' | 'aparte';

export type Defensa = {
  titulo: string;
  rol: RolDeDefensa;
  /** Qué se sostiene, con su norma. */
  sostiene: string;
  /** Lo que hay que tener para probarla. */
  requiere: string;
  en_contra: string;
};

export type DefensaDelCaso = Defensa & { sacada: boolean };

const cadena = (x: unknown) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');

/** Dónde se guarda, entre las decisiones del problema, que el abogado sacó una defensa. */
export const claveDeDefensa = (titulo: string) => `Defensa: ${cadena(titulo).toLocaleLowerCase('es')}`;
export const SACADA = 'sacada';

/** Una sola principal, primero; después las subsidiarias en su orden, y al final las que van aparte. */
function enOrden<T extends { rol: RolDeDefensa }>(defensas: T[]): T[] {
  const aparte = defensas.filter((x) => x.rol === 'aparte');
  const cadenaDeDefensas = defensas.filter((x) => x.rol !== 'aparte');
  const primera = Math.max(0, cadenaDeDefensas.findIndex((x) => x.rol === 'principal'));
  const orden = [...cadenaDeDefensas.slice(primera, primera + 1), ...cadenaDeDefensas.filter((_, i) => i !== primera)];
  return [...orden.map((x, i) => ({ ...x, rol: i === 0 ? ('principal' as const) : ('subsidiaria' as const) })), ...aparte];
}

/** Deja las defensas como las leen la app y quien redacta. Los análisis viejos no las traen. */
export function ordenarDefensas(x: unknown): Defensa[] {
  if (!Array.isArray(x)) return [];
  const vistas = new Set<string>();
  const limpias = x.flatMap((y): Defensa[] => {
    const titulo = cadena(y?.titulo);
    if (!titulo || vistas.has(claveDeDefensa(titulo))) return [];
    vistas.add(claveDeDefensa(titulo));
    const rol: RolDeDefensa = y.rol === 'principal' || y.rol === 'aparte' ? y.rol : 'subsidiaria';
    return [{ titulo, rol, sostiene: cadena(y.sostiene), requiere: cadena(y.requiere), en_contra: cadena(y.en_contra) }];
  });
  return enOrden(limpias);
}

/** Las que siguen en pie, con el lugar que les toca ahora, y al final las que sacó el abogado. */
export function defensasDelCaso(estrategia: unknown, decisiones: Record<string, string> | null | undefined): DefensaDelCaso[] {
  const pasos = (Array.isArray(estrategia) ? estrategia : []) as { defensas?: unknown }[];
  const todas = ordenarDefensas(pasos.flatMap((p) => (Array.isArray(p?.defensas) ? p.defensas : [])));
  const fuera = (d: Defensa) => decisiones?.[claveDeDefensa(d.titulo)] === SACADA;
  return [...enOrden(todas.filter((d) => !fuera(d))).map((d) => ({ ...d, sacada: false })), ...todas.filter(fuera).map((d) => ({ ...d, sacada: true }))];
}

/** Si las defensas van en este tipo de escrito: el del paso que las trae, y siempre la contestación de demanda. */
export function llevaDefensas(estrategia: unknown, tipo: string): boolean {
  const pasos = (Array.isArray(estrategia) ? estrategia : []) as { defensas?: unknown; escrito?: string | null }[];
  return pasos.some((p) => Array.isArray(p?.defensas) && p.defensas.length > 0 && (tipo === 'contestacion-demanda' || p.escrito === tipo));
}

/** Las decisiones del problema con una defensa sacada o vuelta a poner. */
export function conDefensa(decisiones: Record<string, string> | null | undefined, titulo: string, sacada: boolean): Record<string, string> {
  const { [claveDeDefensa(titulo)]: _, ...resto } = decisiones ?? {};
  return sacada ? { ...resto, [claveDeDefensa(titulo)]: SACADA } : resto;
}

const NOMBRE: Record<RolDeDefensa, string> = { principal: 'Principal', subsidiaria: 'En subsidio', aparte: 'Aparte' };

export function bloqueDeDefensas(estrategia: unknown, decisiones: Record<string, string> | null | undefined): string {
  const todas = defensasDelCaso(estrategia, decisiones);
  if (todas.length === 0) return '';
  const van = todas.filter((d) => !d.sacada);
  const fuera = todas.filter((d) => d.sacada);
  return [
    '<defensas>',
    ...van.map((d, i) => `${i + 1}. ${NOMBRE[d.rol]}: ${d.titulo}. ${d.sostiene}${d.requiere ? ` Requiere: ${d.requiere}` : ''}${d.en_contra ? ` En contra: ${d.en_contra}` : ''}`),
    ...(fuera.length ? [`El abogado sacó estas: no las plantees, ni siquiera en subsidio: ${fuera.map((d) => `«${d.titulo}»`).join('; ')}. Si sacarla deja un rubro o un hecho sin contestar, avisalo en faltantes con «Confirmá: ».`] : []),
    'Van todas en el escrito, en este orden y cada una en su punto: se acumulan, no se elige una. La principal se afirma. Cada subsidiaria empieza aclarando para qué caso va (si no se hiciera lugar a la anterior) y que no reconoce lo que se negó antes. Las que van aparte no dependen de las demás.',
    'Los hechos se cuentan una sola vez y son los mismos en todas: una subsidiaria discute las consecuencias, no cuenta otra historia. No afirmes en una lo que se niega en otra. Si dos chocan en un hecho, dejá la que respaldan los documentos y avisá en faltantes con «Confirmá: ». Si a una le falta la prueba que requiere, escribila con [completar: …] y no des el hecho por cierto.',
    '«En contra» es para vos: no lo escribas en el escrito como una debilidad del cliente.',
    '</defensas>',
  ].join('\n');
}
