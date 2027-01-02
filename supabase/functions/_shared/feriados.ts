// Los feriados y las ferias que la app tiene cargados, para la IA. Sin esto los
// pone de memoria y se equivoca con los que se trasladan: el 20/11/2026 cae
// viernes y el feriado es el lunes 23.

import { ANIO_INICIAL, calendarioAnual, feriasDelAnio, type JurisdiccionConPlazos } from './calendario.ts';
import { esFinDeSemana, fechaLarga, sumar } from './calendario-fechas.ts';
import { LUGARES } from './jurisdiccion.ts';

const corta = (f: string) => f.split('-').reverse().map(Number).join('/');
/** «lunes 23/11/2026» */
const conDia = (f: string) => `${fechaLarga(f).split(' ')[0]} ${corta(f)}`;

/** Un año para atrás, que es lo que suele contar un caso, y seis meses para adelante. */
export function bloqueDeFeriados(jurisdiccion: string, hoy: string): string {
  const conocida = Object.hasOwn(LUGARES, jurisdiccion);
  const j = (conocida ? jurisdiccion : 'nacion') as JurisdiccionConPlazos;
  const inicio = `${ANIO_INICIAL}-01-01`;
  const desde = sumar(hoy, -365) < inicio ? inicio : sumar(hoy, -365);
  const hasta = sumar(hoy, 183);
  const anios: number[] = [];
  for (let a = Number(desde.slice(0, 4)); a <= Number(hasta.slice(0, 4)); a++) anios.push(a);

  const enElTramo = (f: string) => f >= desde && f <= hasta;
  const dias = anios
    .flatMap((a) => calendarioAnual(a, j).dias)
    .filter((d) => enElTramo(d.fecha) && !esFinDeSemana(d.fecha) && (conocida || d.alcance === 'nacional'))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const renglon = (d: (typeof dias)[number]) =>
    `- ${conDia(d.fecha)}: ${d.nombre}${d.trasladado_de ? `, trasladado del ${conDia(d.trasladado_de)}` : ''}${d.alcance === 'judicial' ? ' (solo para la justicia)' : d.alcance === 'provincial' ? ' (provincial)' : ''}`;
  const feriados = dias.filter((d) => d.tipo === 'feriado').map(renglon);
  const esFeriado = new Set(dias.filter((d) => d.tipo === 'feriado').map((d) => d.fecha));
  const noLaborables = dias.filter((d) => d.tipo === 'no_laborable' && !esFeriado.has(d.fecha)).map(renglon);
  const sinTuristicos = anios.filter((a) => !calendarioAnual(a, j).turisticosDefinidos);
  const ferias = conocida
    ? [...new Map(anios.flatMap((a) => feriasDelAnio(a, j)).map((x) => [x.desde, x])).values()].filter((x) => x.desde <= hasta && x.hasta >= desde).map((x) => `- ${x.nombre}: del ${corta(x.desde)} al ${corta(x.hasta)}`)
    : [];
  const pendientes = anios
    .flatMap((a) => calendarioAnual(a, j).trasladosPendientes)
    .filter((t) => t.candidatos.some(enElTramo))
    .map((t) => `- ${t.nombre}: cae ${conDia(t.original)} y puede pasar al ${t.candidatos.map(conDia).join(' o al ')}`);

  return [
    `<feriados desde="${corta(desde)}" hasta="${corta(hasta)}">`,
    'Feriados que caen de lunes a viernes, ya con sus traslados:',
    ...feriados,
    ...(noLaborables.length ? ['No laborables: se cuentan como hábiles, pero conviene avisarlo:', ...noLaborables] : []),
    ...(sinTuristicos.length ? [`Los no laborables con fines turísticos de ${sinTuristicos.join(' y ')} todavía no están cargados.`] : []),
    ...(pendientes.length ? ['Traslados sin decidir:', ...pendientes] : []),
    ...(ferias.length ? ['Ferias judiciales cargadas, solo para los plazos judiciales:', ...ferias] : []),
    `Para decir si un día es feriado o contar días hábiles, usá esta lista y no tu memoria. Un día de semana de ese período que no está no es feriado, salvo que lo diga un papel del caso; si un feriado se trasladó, su fecha original es un día hábil. Fuera del período, o si falta una feria, decí que hay que confirmarlo.${conocida ? '' : ' Los feriados y las ferias de esta provincia no están cargados: hay que confirmarlos.'}`,
    '</feriados>',
  ].join('\n');
}
