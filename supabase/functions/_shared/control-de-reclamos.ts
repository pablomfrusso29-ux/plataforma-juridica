// El control final del análisis: que cada reclamo tenga una norma, un fallo a
// favor, uno en contra y su plazo. Lo hace el programa, sin IA. Lo que falta se
// busca una vez más con otras palabras y, si sigue faltando, se avisa. Lo usan
// analizar-consulta y la app, que muestra cada aviso en el recuadro de su reclamo.

export type Falta = 'norma' | 'a_favor' | 'en_contra' | 'plazo';

/** Una fuente elegida. Sin `reclamos` no se sabe para cuál es (la había aceptado el abogado): vale para todos. */
export type Cubierta = { clase: string; posicion: string; reclamos?: string[]; /** De un fallo: si es de un tribunal de la jurisdicción del caso. */ local?: boolean };

const COMO_SE_DICE: Record<Falta, string> = {
  norma: 'una norma que lo funde',
  a_favor: 'un fallo a favor',
  en_contra: 'un fallo en contra',
  plazo: 'un plazo para reclamarlo',
};

const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** «Alimentos» y «Alimentos del hijo» son el mismo reclamo: el análisis le puede cambiar apenas el nombre. */
export const mismoReclamo = (a: string, b: string): boolean => {
  const [x, y] = [sinTildes(a), sinTildes(b)];
  return !!x && !!y && (x.includes(y) || y.includes(x));
};

const esDe = (c: Cubierta, reclamo: string) => !c.reclamos || c.reclamos.includes(reclamo);

/** Qué le falta a cada reclamo, mirando las fuentes elegidas. El plazo se mira aparte, al final. */
export function loQueFalta(reclamos: string[], cubiertas: Cubierta[]): { reclamo: string; falta: Exclude<Falta, 'plazo'> }[] {
  return reclamos.flatMap((reclamo) => {
    const suyas = cubiertas.filter((c) => esDe(c, reclamo));
    const fallo = (lado: string) => suyas.some((c) => c.clase === 'Fallos' && c.posicion === lado);
    return (['norma', 'a_favor', 'en_contra'] as const)
      .filter((x) => (x === 'norma' ? !suyas.some((c) => c.clase === 'Normativa') : !fallo(x)))
      .map((falta) => ({ reclamo, falta }));
  });
}

const enLista = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ni ${xs.at(-1)}`);

/**
 * Un renglón por aviso, con el nombre del reclamo adelante. `conPlazo` son los
 * que tienen uno. `provincia` es la del caso: si todos los fallos de un reclamo
 * son de afuera, se dice.
 */
export function avisosDelControl(d: { reclamos: string[]; cubiertas: Cubierta[]; conPlazo: string[]; provincia?: string }): string[] {
  const faltan = loQueFalta(d.reclamos, d.cubiertas);
  return d.reclamos.flatMap((reclamo) => {
    const suyas: Falta[] = faltan.filter((x) => x.reclamo === reclamo).map((x) => x.falta);
    if (!d.conPlazo.includes(reclamo)) suyas.push('plazo');
    const fallos = d.cubiertas.filter((c) => c.clase === 'Fallos' && esDe(c, reclamo));
    return [
      ...(suyas.length ? [`${reclamo}: no encontré ${enLista(suyas.map((x) => COMO_SE_DICE[x]))} en la Biblioteca.${suyas.includes('plazo') ? ' Confirmá si le corre alguno.' : ''}`] : []),
      ...(d.provincia && fallos.length && !fallos.some((c) => c.local !== false) ? [`${reclamo}: no encontré fallos de ${d.provincia} que decidan ese punto. Los que ves son de la Nación o de otras provincias.`] : []),
    ];
  });
}

const AVISO = /^([^:]{1,60}): (no encontré .+)$/;

export const esAvisoDelControl = (renglon: string): boolean => AVISO.test(renglon);

/** Los avisos de un reclamo, sin su nombre, de los renglones guardados en el análisis. */
export function avisosDelReclamo(renglones: string[], reclamo: string): string[] {
  return renglones.flatMap((r) => {
    const [, nombre, aviso] = AVISO.exec(r) ?? [];
    return nombre && mismoReclamo(nombre, reclamo) ? [aviso.charAt(0).toLocaleUpperCase('es') + aviso.slice(1)] : [];
  });
}
