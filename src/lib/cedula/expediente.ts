// Qué expediente corresponde a una cédula leída y qué se propone si no está
// cargado. No usa la IA: ordena lo que ya se leyó. El abogado confirma todo.
import { normalizar } from '../tesauro';
import { normaDelPlazo } from '../ficha-expediente';
import type { Parte, RolParte, TipoCliente, TipoExpediente, Vencimiento } from '../tipos';
import { procesoDeLaRegla, ubicarRegla, type Proceso } from './flujo';
import type { LecturaCedula } from './lectura';

/** Los grupos de cifras de un número: «Nº 00123/26» → «123», «2026». */
function cifras(v: string): string[] {
  return (v.replace(/(\d)\.(?=\d{3})/g, '$1').match(/\d+/g) ?? []).map((n, i) =>
    i > 0 && n.length === 2 ? `20${n}` : String(Number(n)),
  );
}

/** true solo si coinciden el número y el año. Sin año en alguno de los dos no alcanza. */
export function mismoNumero(a: string, b: string | null): boolean {
  const [n1, a1] = cifras(a);
  const [n2, a2] = cifras(b ?? '');
  return !!n1 && !!a1 && n1 === n2 && a1 === a2;
}

/**
 * El expediente de la cédula: el mismo número y año. Si a alguno le falta el año
 * (los juzgados del trabajo de Tierra del Fuego no lo ponen), el mismo número y
 * las mismas partes.
 */
export function mismoExpediente(leido: { numero: string; caratula: string }, e: { numero: string | null; caratula: string }): boolean {
  if (mismoNumero(leido.numero, e.numero)) return true;
  const [n1, a1] = cifras(leido.numero);
  const [n2, a2] = cifras(e.numero ?? '');
  if (!n1 || n1 !== n2 || (a1 && a2)) return false;
  const x = leerCaratula(leido.caratula).partes;
  const y = leerCaratula(e.caratula).partes;
  return x.length === 2 && y.length === 2 && x.every((p, i) => mismoNombre(p.nombre, y[i].nombre));
}

export type PartesDeCaratula = { partes: { nombre: string; rol: RolParte | null }[]; objeto: string | null };

/** «Pérez c/ Empresa SA s/ despido» → las dos partes y el objeto. */
export function leerCaratula(caratula: string): PartesDeCaratula {
  const limpia = caratula.replace(/["“”«»]/g, '').replace(/\s+/g, ' ').trim();
  const [antes, ...resto] = limpia.split(/\s+(?:s\/|sobre\s)\s*/i);
  const objeto = resto.join(' s/ ').trim() || null;
  const [actora, ...otras] = antes.split(/\s+(?:c\/|contra\s)\s*/i).map((t) => t.trim());
  const demandada = otras.join(' c/ ').trim();
  if (actora && demandada) {
    return { partes: [{ nombre: actora, rol: 'actora' }, { nombre: demandada, rol: 'demandada' }], objeto };
  }
  // Sin «c/» no se sabe qué papel tiene quien figura.
  return { partes: objeto && actora ? [{ nombre: actora, rol: null }] : [], objeto };
}

const palabras = (t: string) => normalizar(t).split(/[^a-z0-9ñ]+/).filter((p) => p.length > 1);

/** «PÉREZ, Juan Alberto» y «Juan Pérez» son la misma persona a los fines de proponer. */
export function mismoNombre(a: string, b: string): boolean {
  const x = palabras(a);
  const y = palabras(b);
  const [corto, largo] = x.length <= y.length ? [x, y] : [y, x];
  if (corto.length === 0) return false;
  if (corto.length === 1) return largo.length === 1 && corto[0] === largo[0];
  return corto.every((p) => largo.includes(p));
}

export type ParteDeCaratula = Pick<Parte, 'nombre' | 'rol' | 'es_cliente'>;

/**
 * La actora y la demandada que dice la carátula, para mostrarlas sin cargarlas.
 * No se repite la que ya se agregó a mano, que puede traer más datos.
 */
export function partesDeLaCaratula(
  e: { caratula: string; rol_cliente: RolParte | null },
  cliente: string | null,
  cargadas: Pick<Parte, 'nombre'>[],
): ParteDeCaratula[] {
  return leerCaratula(e.caratula).partes.flatMap(({ nombre, rol }) =>
    !rol || cargadas.some((p) => mismoNombre(p.nombre, nombre))
      ? []
      : [{ nombre, rol, es_cliente: e.rol_cliente ? rol === e.rol_cliente : !!cliente && mismoNombre(cliente, nombre) }],
  );
}

/** Un organismo no es una persona: se carga como empresa, que admite persona de contacto. */
const ORGANISMO = /^(?:el |la )?(?:tribunal|ministerio|municipalidad|municipio|gobierno|secretaria|direccion|instituto|provincia|universidad|obra social|consorcio|sindicato|colegio|camara)\s/;

export function tipoDeCliente(nombre: string): TipoCliente {
  return ORGANISMO.test(normalizar(nombre)) || /(^|\s)(s\.?\s?a\.?|s\.?\s?r\.?\s?l\.?|s\.?\s?a\.?\s?s\.?|sociedad|cooperativa|asociaci[oó]n|fundaci[oó]n)(\s|$)/i.test(nombre)
    ? 'empresa'
    : 'persona';
}

export type ExpedienteLeido = { caratula: string; numero: string; organismo: string; tipo: TipoExpediente; destinatario: string };

export function expedienteDeLectura(l: LecturaCedula): ExpedienteLeido {
  const judicial = l.fuero ? l.fuero !== 'administrativo' : /\sc\/|\scontra\s/i.test(l.expediente.caratula);
  return { ...l.expediente, tipo: judicial ? 'judicial' : 'administrativo', destinatario: l.destinatario };
}

/** El fuero que dicen la carátula, el juzgado o el plazo leído. Null si nada lo dice: no se supone. */
export function procesoDeLectura(l: Pick<LecturaCedula, 'expediente' | 'regla'>): Proceso | null {
  const objeto = leerCaratula(l.expediente.caratula).objeto ?? '';
  const donde = l.expediente.organismo;
  const dichos: Proceso[] = [
    ...(/contencios/i.test(`${objeto} ${donde}`) ? ['contencioso' as const] : []),
    ...((/trabajo|laboral/i.test(donde) && !/civil/i.test(donde)) || /despido|laboral|accidente de trabajo|diferencias salariales/i.test(objeto) ? ['laboral' as const] : []),
    ...(/\bejecutiv[oa]\b|\bapremio\b/i.test(objeto) ? ['ejecutivo' as const] : []),
  ];
  const { regla } = l;
  if (!regla) return dichos[0] ?? null;
  return dichos.find((p) => ubicarRegla(p, regla.id)) ?? procesoDeLaRegla(regla);
}

/** La cédula acompaña una demanda: se sugiere «Traslado de una demanda» y el abogado lo confirma. */
export const acompanaDemanda = (l: Pick<LecturaCedula, 'queSeNotifica' | 'fragmentos'>): boolean =>
  /(promueve|interpone|inicia|entabla)n? (una )?demanda|(traslado|copias?) (de |del escrito de )?(la )?demanda|contest(ar|aci[oó]n)( de)?( la)? demanda|demanda y documental/i.test(
    [l.queSeNotifica, ...l.fragmentos].join('\n'),
  );

export function tituloDeCaso(caratula: string): string {
  const t = leerCaratula(caratula).objeto ?? caratula.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Cómo queda la notificación en el historial del expediente. */
export function movimientoDeCedula(l: LecturaCedula): { titulo: string; descripcion: string | null } {
  // El historial ya antepone «Cédula».
  const titulo = l.queSeNotifica.replace(/\.$/, '');
  if (!titulo) return { titulo: 'Notificación', descripcion: null };
  return titulo.length <= 90
    ? { titulo, descripcion: null }
    : { titulo: `${titulo.slice(0, 89).replace(/\s+\S*$/, '')}…`, descripcion: l.queSeNotifica };
}

type Anotado = Pick<Vencimiento, 'titulo' | 'fecha' | 'plazo_dias' | 'norma'>;

/**
 * El vencimiento pendiente de ese expediente que ya cubre lo que se va a agendar:
 * el mismo título, o los mismos días con la misma norma. Puede tener otra fecha,
 * si se cargó con otra notificación.
 */
export function yaAgendado<T extends Anotado & Pick<Vencimiento, 'expediente_id' | 'cumplido'>>(
  nuevo: Anotado,
  delCaso: T[],
  expedienteId: string,
): T | null {
  const norma = normaDelPlazo(nuevo.norma);
  const iguales = delCaso.filter(
    (v) =>
      !v.cumplido &&
      (!v.expediente_id || v.expediente_id === expedienteId) &&
      (normalizar(v.titulo) === normalizar(nuevo.titulo) || (!!norma && v.plazo_dias === nuevo.plazo_dias && normaDelPlazo(v.norma) === norma)),
  );
  return iguales.find((v) => v.expediente_id) ?? iguales[0] ?? null;
}
