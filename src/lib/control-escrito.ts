// Lo que la app controla de un escrito antes de que el abogado lo firme. Son
// reglas fijas sobre el texto: avisan qué mirar y no cambian nada. Que no haya
// avisos no quiere decir que el escrito esté bien.
import { CANASTA_MAS_ALTA, comidaDeMas } from './canasta';
import { feriaJudicial } from './plazos/calendario';
import { pendientesDelTexto } from './escritos/completar';
import { leerNumero, pesos, type Liquidacion } from './liquidacion';
import type { DatosDelEscrito } from './escritos/completar';
import type { Problema } from './tipos';
import { esTitulo } from '../../supabase/functions/_shared/dialogo';

const llano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MES_CON_ANIO = /\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)( del?)? (\d{4})\b/g;
const FECHA = /\b\d{1,2}\/(\d{1,2})\/(\d{4})\b/g;

/** Los meses que nombra un texto («marzo de 2019», «4/3/2019»), como aaaa-mm. */
function mesesNombrados(t: string): string[] {
  const conNombre = [...t.matchAll(MES_CON_ANIO)].map((m) => `${m[3]}-${String(MESES.indexOf(m[1]) + 1).padStart(2, '0')}`);
  const conNumero = [...t.matchAll(FECHA)].map((m) => `${m[2]}-${m[1].padStart(2, '0')}`);
  return [...conNombre, ...conNumero];
}

/** Desde cuándo están derogadas las multas (Ley 27.742, arts. 99 y 100). */
const SIN_MULTAS = '2024-07-09';

const ES_NORMA = /^(las? )?normas?\b|^articulos?\b|^cita\b/;
const EXPLICA_QUE_NO_VA = /derog|no se reclama|sin reclamar/;
const LEYES_DEROGADAS = /\b25\.?323\b|\b25\.?345\b|agravamiento|\bmultas?\b/;
const LEY_DE_EMPLEO = /\b24\.?013\b/;
const ARTICULOS_DEROGADOS = /\bart(iculo)?s?\.? ?(8|9|10|15)\b/;
const ES_SUELDO = /salario|sueldo|remuneracion|haberes|diferencia|horas (extra|suplementaria)/;
const SE_RECLAMA = /reclam|adeud|se deb|impag|rubro|liquid/;
const ORDINARIO = /(proceso|juicio|tramite|via) (laboral )?ordinari/;
const TRASLADO = /traslado (de la demanda )?por (el (termino|plazo) (legal )?de )?(diez|quince|10|15)\b/;

type Caso = {
  problema: Pick<Problema, 'materia'>;
  tipo: string;
  hoy: string;
  egreso?: string;
  liquidacion?: Liquidacion | null;
  /** Lo cargado en la ficha, para ver que el escrito diga lo mismo. */
  cliente?: Pick<DatosDelEscrito, 'cliente' | 'documento'> | null;
};

// --- Datos que se contradicen adentro del mismo escrito ----------------------------

const EN_LETRAS = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte'];
const UNA_FECHA = String.raw`(?:el )?(?:dia )?((?:\d{1,2}[°º]? de )?(?:${MESES.join('|')})(?: del?)? \d{4}|\d{1,2}\/\d{1,2}\/\d{4})`;
const DURACION = new RegExp(String.raw`(.{0,30})\b(\d{1,2}|${EN_LETRAS.slice(1).map(llano).join('|')}) anos\b[^.\n]{0,40}?\b(?:desde|entre|del?) ${UNA_FECHA} (?:hasta|y|al?) ${UNA_FECHA}`, 'g');

/** Una fecha escrita, en años con decimales: alcanza para comparar duraciones. */
function enAnios(t: string): number {
  const n = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (n) return Number(n[3]) + (Number(n[2]) - 1) / 12 + Number(n[1]) / 365;
  const dia = Number(/^\d{1,2}/.exec(t)?.[0] ?? 1);
  return Number(/\d{4}$/.exec(t)![0]) + MESES.findIndex((m) => t.includes(m)) / 12 + dia / 365;
}

const DESDE_NOMAS = new RegExp(String.raw`(.{0,30})\b(\d{1,2}|${EN_LETRAS.slice(1).map(llano).join('|')}) anos, (?:desde|a partir de) ${UNA_FECHA}(?! (?:hasta|y|al?) )`, 'g');
const CESE = new RegExp(String.raw`\b(?:separ\w+|ces[oe])\b[^.\n]{0,50}?${UNA_FECHA}`);

type Duracion = { lugar: number; dicha: string; desde: string; hasta: string; son: number };

/** Las duraciones que no coinciden con las fechas que tienen al lado. */
function duracionesQueNoCierran(texto: string): Duracion[] {
  const todo = llano(texto);
  // «Convivimos nueve años, desde…»: hasta cuándo lo dice la separación, en otra frase.
  const cese = CESE.exec(todo)?.[1];
  const sinFin = cese ? [...todo.matchAll(DESDE_NOMAS)].filter((m) => /\bconviv/.test(m[1])).map((m) => Object.assign(m, { 4: cese })) : [];
  return [...todo.matchAll(DURACION), ...sinFin].flatMap((m) => {
    const [, antes, dicha, desde, hasta] = m;
    // «mi hijo de 7 años, desde…» es una edad.
    if (/\b(hij[oa]s?|nin[oa]s?|edad|menor|nacid[oa])\b/.test(antes)) return [];
    const dichos = /\d/.test(dicha) ? Number(dicha) : EN_LETRAS.map(llano).indexOf(dicha);
    const son = enAnios(hasta) - enAnios(desde);
    return Math.abs(son - dichos) < 1 ? [] : [{ lugar: m.index + antes.length, dicha, desde, hasta, son }];
  });
}

const cuantos = (n: number, que: string, varios: string) => `${n} ${n === 1 ? que : varios}`;

function avisoDeDuracion({ dicha, desde, hasta, son }: Duracion): string {
  if (son < 0) return `El período del ${desde} al ${hasta} termina antes de empezar: revisá las fechas.`;
  const meses = Math.floor((son % 1) * 12 + 0.01);
  const hay = [Math.floor(son) > 0 && cuantos(Math.floor(son), 'año', 'años'), meses > 0 && cuantos(meses, 'mes', 'meses')].filter(Boolean).join(' y ');
  return `Dice ${dicha} años, pero del ${desde} al ${hasta} hay ${hay || 'menos de un mes'}. Corregí la fecha o la duración, lo que esté mal.`;
}

/** El texto con los años que dan las fechas, para corregirlo de un toque. Null si no hay nada que corregir. */
export function conDuracionContada(texto: string): { texto: string; anios: string } | null {
  // Sin la misma cantidad de letras, el lugar encontrado no sirve para el texto original.
  const d = llano(texto).length === texto.length ? duracionesQueNoCierran(texto).find((x) => x.son >= 2) : undefined;
  if (!d) return null;
  const n = Math.floor(d.son);
  const anios = /\d/.test(d.dicha) ? String(n) : (EN_LETRAS[n] ?? String(n));
  return { texto: texto.slice(0, d.lugar) + anios + texto.slice(d.lugar + d.dicha.length), anios: `${anios} años` };
}

const CON_DNI = /\bD\.?N\.?I\.?(?: N\.?[º°])? ?(\d{7,8}|\d{1,2}\.\d{3}\.\d{3})\b/g;
const NOMBRE = /[A-ZÁÉÍÓÚÑÜ][A-Za-zÁÉÍÓÚÑÜáéíóúñü]+(?: (?:de |del |la )*[A-ZÁÉÍÓÚÑÜ][A-Za-zÁÉÍÓÚÑÜáéíóúñü]+)+/g;

function dniRepetidos(texto: string): string[] {
  const de = new Map<string, string>();
  const avisos = new Set<string>();
  for (const m of texto.matchAll(CON_DNI)) {
    const antes = texto.slice(Math.max(0, m.index - 90), m.index).split('\n').pop()!;
    const nombre = antes.match(NOMBRE)?.pop();
    if (!nombre) continue;
    const dni = m[1].replace(/\D/g, '');
    const otro = de.get(dni);
    if (!otro) {
      de.set(dni, nombre);
      continue;
    }
    const a = llano(otro).split(' ');
    const b = llano(nombre).split(' ');
    if (!a.every((x) => b.includes(x)) && !b.every((x) => a.includes(x))) avisos.add(`${otro} y ${nombre} figuran con el mismo DNI (${m[1]}): corregí el que esté mal.`);
  }
  return [...avisos];
}

/** El escrito usa otros datos que los de la ficha del cliente. */
function distintoDeLaFicha(texto: string, cliente: Caso['cliente']): string[] {
  const avisos: string[] = [];
  const dni = cliente?.documento?.replace(/\D/g, '') ?? '';
  const nombrados = [...texto.matchAll(CON_DNI)].map((m) => m[1].replace(/\D/g, ''));
  if (/^\d{7,8}$/.test(dni) && nombrados.length > 0 && !nombrados.includes(dni) && !pendientesDelTexto(texto).some((x) => /\bDNI\b/i.test(x))) {
    avisos.push(`El DNI que tenés en la ficha del cliente (${cliente!.documento!.trim()}) no está en el escrito: fijate cuál es el correcto.`);
  }
  const nombre = cliente?.cliente?.trim() ?? '';
  const palabras = new Set(llano(texto).split(/[^a-z0-9]+/));
  const suyas = llano(nombre).split(/[^a-z0-9]+/).filter((x) => x.length > 2);
  // Si no aparece nada, el escrito lo nombra por su rol.
  if (suyas.some((x) => palabras.has(x)) && !suyas.every((x) => palabras.has(x))) {
    avisos.push(`En la ficha el cliente figura como «${nombre}» y el escrito no lo nombra igual: unificá el nombre.`);
  }
  return avisos;
}

const MONTO = String.raw`\$? ?(\d[\d.]{3,}\d(?:,\d{1,2})?)`;
const COMPENSACION = new RegExp(String.raw`compensacion economica de ${MONTO}`);
const CUOTA = new RegExp(String.raw`cuota alimentaria(?! provisoria)[^.\n]{0,60}? de ${MONTO}`);
const GASTO = new RegExp(String.raw`(?:costo|gastos?) mensual(?:es)?(?:(?!ingreso)[^.\n]){0,80}?\$ ?(\d[\d.]{3,}\d)`);
const SIN_FORMATO = /\b(?:compensacion|cuota|suma|monto|importe|indemnizacion)\b[^.\n]{0,60}? de (\d{5,})\b/g;

const PROVISORIOS = new RegExp(String.raw`(?:alimentos|cuota)(?: alimentaria)? provisori[oa]s?[^.\n]{0,40}? (?:por|en|de) ${MONTO}`);
const GASTO_DEL_MES = /\bgast(?:o|os|an|amos)\b(?:(?!ingreso)[^.\n$]){0,80}?\$ ?(\d[\d.]{3,}\d)(?: por mes| mensuales| al mes)/;
const REEMBOLSO = new RegExp(String.raw`reembols[^.\n]{0,160}?\$ ?(\d[\d.]{3,}\d)`);

/** El reembolso es la parte del otro en lo gastado desde el cese: no puede pasar el gasto entero de esos meses. */
function reembolsoDeMas(todo: string, gasto: number | null, hoy: string): string[] {
  const reembolso = leerNumero(REEMBOLSO.exec(todo)?.[1] ?? '');
  const cese = CESE.exec(todo)?.[1];
  if (!reembolso || !gasto || !cese) return [];
  const meses = Math.ceil((enAnios(hoy.split('-').reverse().map(Number).join('/')) - enAnios(cese)) * 12);
  if (meses < 1 || reembolso <= gasto * meses) return [];
  return [`El reembolso que pide (${pesos(reembolso)}) supera todo el gasto desde la separación: ${cuantos(meses, 'mes', 'meses')} a ${pesos(gasto)} son ${pesos(gasto * meses)}, y de ahí va solo la parte del otro, sin lo que ya pagó.`];
}

const HAY_CUENTA = /\bcalcul|\bla cuenta\b|\bmultiplic|a razon de|equivale|\bsurge de (?:sumar|aplicar|la diferencia)|\bresulta de (?:sumar|aplicar|la diferencia)|\bcanasta|salarios? minimo|\bpor cada\b|\bsueldos? de\b/;

function compensacionSinCuenta(texto: string, compensacion: number | null): string[] {
  const capitulo = capitulosDe(texto, /\bcompensacion\b/);
  if (!compensacion || !capitulo || HAY_CUENTA.test(llano(capitulo))) return [];
  return [`Pide ${pesos(compensacion)} de compensación económica y no explica de dónde sale: mostrá la cuenta o las pautas que usaste (CCyC, art. 525 entre convivientes, art. 442 entre cónyuges).`];
}

/** Lo que no cierra entre los importes que se piden. Lo usan el control del escrito y el estimado. */
export function avisosDeImportes({ cuota, provisorios, compensacion, gasto }: Record<'cuota' | 'provisorios' | 'compensacion' | 'gasto', number | null>): string[] {
  const avisos: string[] = [];
  if (cuota && cuota === compensacion) avisos.push(`La compensación económica y la cuota alimentaria tienen el mismo importe (${pesos(cuota)}): confirmá que no sea un error de carga.`);
  if (cuota && gasto && cuota > gasto) avisos.push(`La cuota que pide (${pesos(cuota)}) supera el gasto mensual que denuncia (${pesos(gasto)}): explicá la diferencia o ajustá el importe.`);
  if (cuota && provisorios && provisorios > cuota) avisos.push(`Los alimentos provisorios (${pesos(provisorios)}) superan la cuota definitiva que pide (${pesos(cuota)}): explicá por qué o ajustá el importe.`);
  return avisos;
}

function importesParaRevisar(texto: string, todo: string, hoy: string): string[] {
  const monto = (r: RegExp) => leerNumero(r.exec(todo)?.[1] ?? '') || null;
  const [compensacion, cuota, provisorios] = [monto(COMPENSACION), monto(CUOTA), monto(PROVISORIOS)];
  // El más alto: si el gasto va por rubro, el primer importe es solo la comida.
  const gasto = Math.max(0, ...[GASTO, GASTO_DEL_MES].flatMap((r) => [...todo.matchAll(new RegExp(r, 'g'))].map((m) => leerNumero(m[1]) ?? 0))) || null;
  const avisos = [...avisosDeImportes({ cuota, provisorios, compensacion, gasto }), ...reembolsoDeMas(todo, gasto, hoy), ...compensacionSinCuenta(texto, compensacion)];
  const crudos = [...new Set([...todo.matchAll(SIN_FORMATO)].map((m) => m[1]))];
  if (crudos.length) avisos.push(`Hay importes sin el signo ni los puntos: ${crudos.map((x) => `${x} va como ${pesos(Number(x))}`).join('; ')}.`);
  return avisos;
}

/** «Señor/a Juez/a de Familia de … Juez de Familia:» */
const JUEZ_REPETIDO = /^sr?[^\n]*\bjuez\S* de (\w+)[^\n]*\bjuez\S* de \1\b/m;

/** «[completar: confirmar…]» queda al lado de algo ya afirmado: si se borra la marca, el hecho queda sin respaldo. */
const SIN_CONFIRMAR = /([^.\n[\]]*)[ \t]*\[completar: *(?:confirm|verific|acredit|comprob|chequear|si es cierto)[^\]]*\]/gi;

function afirmadoSinConfirmar(texto: string): string[] {
  const frases = [...texto.matchAll(SIN_CONFIRMAR)].map((m) => {
    // «…; b) [completar: confirmar…]»: el inciso no afirma nada.
    const palabras = m[1].replace(/^.*?[;:]?\s*\b[a-z]\)\s*$/, '').trim().replace(/[,;:(]+$/, '').split(/\s+/).filter(Boolean);
    return palabras.length > 14 ? `…${palabras.slice(-14).join(' ')}` : palabras.join(' ');
  });
  return [...new Set(frases.filter((x) => x.length > 3))];
}

// --- Lo que se pide, igual en el objeto y en el petitorio ----------------------------

const esCapitulo = (l: string) => /^\s*[IVXLC]+[.)°-]+\s/.test(l) || (esTitulo(l.trim()) && l === l.toUpperCase());

/** El texto de un capítulo, sin su título. */
function capituloDe(texto: string, nombre: RegExp): string | null {
  const lineas = texto.split('\n');
  // El primer renglón puede ser la suma, que nombra todo.
  const i = lineas.findIndex((l, n) => n > 0 && esCapitulo(l) && nombre.test(llano(l)));
  if (i < 0) return null;
  const fin = lineas.findIndex((l, n) => n > i && esCapitulo(l));
  return lineas.slice(i + 1, fin < 0 ? undefined : fin).join('\n');
}

/** Lo mismo, si hay más de uno: el monto de la compensación suele ir en su propio capítulo. */
function capitulosDe(texto: string, nombre: RegExp): string | null {
  const lineas = texto.split('\n');
  const van: string[] = [];
  let adentro = false;
  lineas.forEach((l, n) => {
    if (n > 0 && esCapitulo(l)) adentro = nombre.test(llano(l));
    else if (adentro) van.push(l);
  });
  return van.length ? van.join('\n') : null;
}

const PEDIDOS: [string, RegExp][] = [
  ['El pedido de litisexpensas', /litis ?expensas|expensas del pleito/],
  ['El pedido de alimentos provisorios', /(alimentos|cuota)( alimentaria)? provi(sori|sional)/],
  ['El reclamo de compensación económica', /compensacion economica/],
  ['El uso de la vivienda', /\b(uso|atribu\w+)\b[^.;\n]{0,60}\b(vivienda|casa|hogar)\b/],
  ['El pedido de que no se venda el inmueble', /\benajen|prohibicion de (innovar|vender)/],
  // Se la puede llamar por su nombre propio: un embargo o una prohibición de innovar también son cautelares.
  ['El pedido de la medida cautelar', /\bcautelar|embargo preventivo|prohibicion de (innovar|contratar)|anot\w+ (de )?(la )?litis/],
  ['La habilitación de la feria', /habilit\w+[^.;\n]{0,40}\bferia/],
  ['El reembolso de gastos', /\breembols/],
];

/** Cada pretensión tiene que estar en el objeto y en el petitorio. También mira la suma y los capítulos que la fundan. */
function pedidosSueltos(texto: string): string[] {
  // Lo que se nombra solo para decir que va en otra demanda no se pide acá.
  const [objeto, petitorio] = [loQuePide(texto), llano(capituloDe(texto, /\bpetitorio\b|\bpetitum\b/) ?? '')];
  if (!objeto || !petitorio) return [];
  const primero = texto.trimStart().split('\n')[0];
  const suma = primero === primero.toUpperCase() ? llano(primero) : '';
  const titulos = texto.split('\n').slice(1).filter(esCapitulo).map(llano);
  // «Haga lugar a la demanda en todas sus partes» alcanza a todo el objeto.
  const todoElObjeto = /en todas sus partes|todo lo pedido|(conforme|segun) (al|lo pedido en el) objeto/.test(petitorio);
  return PEDIDOS.flatMap(([que, r]) => {
    const enObjeto = r.test(objeto);
    const enPetitorio = r.test(petitorio);
    const esta = [r.test(suma) && 'en la suma', titulos.some((x) => r.test(x)) && 'en un capítulo propio', enObjeto && 'en el objeto', enPetitorio && 'en el petitorio'].filter((x) => !!x) as string[];
    const falta = [!enObjeto && 'en el objeto', !enPetitorio && !(todoElObjeto && enObjeto) && 'en el petitorio'].filter((x) => !!x) as string[];
    return esta.length && falta.length ? [`${que} está ${enLista(esta)}, y falta ${enLista(falta)}: sumalo ahí, o sacalo de todo el escrito.`] : [];
  });
}

const enLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0]);

// --- Aportes de quien trabajó en la Provincia o en un municipio fueguino ---------------

const ORGANISMO = /\bpoder (ejecutivo|legislativo|judicial) (provincial|de la provincia|de tierra del fuego)|\bgobierno (provincial|de la provincia|de tierra del fuego)|\bministerio [^.;\n]{0,60}\b(provincial|de la provincia|tierra del fuego)|\blegislatura (provincial|de la provincia)|\bmunicipalidad de (ushuaia|rio grande|tolhuin)/;
const DE_TRABAJO = /\btrabaj(e|o|aba|ando)\b|\bemplead[oa]\b|\bempleo\b|\bantiguedad\b|\bremuneracion|\baportes\b/;

const EN_TIERRA_DEL_FUEGO = /\bushuaia\b|\brio grande\b|\btolhuin\b|tierra del fuego/;

/** Ley provincial 561, arts. 1 y 2: el personal de los tres poderes y de las municipalidades está en la Caja provincial. */
function aportesProvinciales(todo: string): string[] {
  if (!/\banses\b/.test(todo) || /caja de prevision social/.test(todo) || !EN_TIERRA_DEL_FUEGO.test(todo)) return [];
  const suyo = todo.split(/[.;\n]/).some((x) => ORGANISMO.test(x) && DE_TRABAJO.test(x));
  return suyo
    ? ['Pide informes a ANSES por un empleo provincial o municipal. Ese personal aporta a la Caja de Previsión Social de la Provincia (Ley provincial 561, arts. 1 y 2): sumala al pedido. La policía y el servicio penitenciario tienen otro régimen.']
    : [];
}

// --- Tasa de justicia, si se junta la compensación económica con reclamos exentos ------

/** Ley provincial 162: el art. 13, inc. i, exime lo de familia que no es patrimonial, y la compensación lo es. */
function tasaDeLaCompensacion(texto: string, todo: string): string[] {
  if (!EN_TIERRA_DEL_FUEGO.test(todo) || !/compensacion economica/.test(loQuePide(texto))) return [];
  if (/beneficio de litigar sin gastos/.test(todo)) return [];
  const frases = todo.split(/[.;\n](?=\s|$)/).filter((x) => /\btasa\b/.test(x));
  // Ya separa lo que paga de lo que no.
  if (frases.some((x) => /compensacion/.test(x) && !/\bexen|no (paga|tributa|abona)|eximid/.test(x))) return [];
  const pide = leerNumero(COMPENSACION.exec(todo)?.[1] ?? '');
  const cuenta = pide ? `: serían ${pesos(Math.round(pide * 0.03))}, la mitad al iniciar` : ', la mitad al iniciar';
  return [`La exención de tasa es para los alimentos y lo de familia sin carácter patrimonial (Ley 162, art. 13, inc. i). La compensación económica pagaría el 3%${cuenta} (arts. 2, 4 y 9). Aclaralo en el escrito, o pedí el beneficio de litigar sin gastos (Ley 147, art. 88).`];
}

// --- Los puntos por los que se ataca una demanda de familia ------------------------------

const TODO_EL_GASTO = /\b(totalidad|100 ?%|cien por ciento|integramente|por completo)\b/;
const DEL_OTRO = /\b(padre|madre|progenitor[a]?|demandad[oa]|alimentante)\b/;
const POR_SU_CUENTA = /\b(taller|comercio|negocio|empresa|local|estudio|consultorio)\b|por su cuenta|cuentapropista|independiente|monotribut/;
const FACTURA_O_GANA = /facturacion o ganancia|\b(ganancia|ingresos?|utilidad|resultado|importe|suma)s? (net[oa]s?|brut[oa]s?|limpi[oa]s?)|descontados los (gastos|costos)|de ganancia|le quedan?|de facturacion|factura (unos|alrededor|cerca|mas|\$)/;
const CON_INDICE = /\bindice\b|\bipc\b|\bripte\b|salario minimo|canasta de crianza/;
const EN_PORCENTAJE = /\d ?%\)? de (todos )?(los |sus |el |su )?(ingresos|haberes|sueldo|remuneracion)/;
const COMO_EMPEZO = /(punto de partida|al (inicio|comienzo|empezar|iniciar)|cuando (empez|comenz|inici)|antes de (la union|la convivencia|convivir|casar|mudar))/;
const SITUACION_PROPIA = /\b(mi|mis|me|yo|tenia|trabajaba|ganaba|cobraba|contaba con)\b/;

/** Lo que pide el objeto, sin lo que dice que va por separado. */
const loQuePide = (texto: string) =>
  llano(capituloDe(texto, /\bobjeto\b/) ?? '').split(/(?<=[.;])\s|\n/).filter((x) => !/por separado|en otra demanda|otro escrito|demanda aparte|no se acumula/.test(x)).join('\n');

function puntosFlojosDeFamilia(texto: string): string[] {
  const objeto = loQuePide(texto);
  const alimentos = /cuota alimentaria|\balimentos\b/.test(objeto);
  const compensacion = /compensacion economica/.test(objeto);
  const vivienda = /\b(uso|atribu\w+)\b[^.;\n]{0,60}\b(vivienda|casa|hogar)\b/.test(objeto);
  // Sin la prueba: ahí «taller» o «factura» son lo que se pide informar.
  const prueba = llano(capituloDe(texto, /\bprueba\b/) ?? '');
  const todo = prueba ? llano(texto).replace(prueba, '') : llano(texto);
  const frases = todo.split(/[.;](?=\s|$)|\n/);
  const avisos: string[] = [];

  if (alimentos && (compensacion || vivienda)) avisos.push('Junta los alimentos con otros reclamos, y el art. 543 del CCyC dice que no se acumulan a otra pretensión. Conviene presentarlos en una demanda aparte: al redactar de nuevo desde «Evaluar», la app arma las dos.');
  if (compensacion) {
    const capitulo = llano(capitulosDe(texto, /\bcompensacion\b/) ?? '');
    const propia = capitulo.split(/[.;](?=\s|$)|\n/).some((x) => COMO_EMPEZO.test(x) && SITUACION_PROPIA.test(x) && !/demandad|del otro|\bsu situacion/.test(x));
    if (capitulo && !propia) avisos.push('En la compensación económica, contá primero cómo estaba tu cliente al empezar la unión (trabajo, ingreso, bienes) y cómo quedó. Que la otra parte tenga más no alcanza: hay que mostrar el empeoramiento propio.');
  }
  if (alimentos) {
    if (frases.some((x) => TODO_EL_GASTO.test(x) && /\bgastos?\b|erogacion|necesidades/.test(x) && DEL_OTRO.test(x) && !/reembols/.test(x))) {
      avisos.push('Dice que al otro progenitor le toca todo el gasto del hijo. El cuidado vale como aporte (CCyC, art. 660), pero esa norma no fija el 100%: pedí una proporción y justificala con los ingresos de cada uno y quién lo cuida.');
    }
    // La cuota y el gasto, con el primer importe de la frase que los nombra.
    const importe = (r: RegExp) => leerNumero(frases.map((x) => r.exec(x)?.[1]).find(Boolean) ?? '') || null;
    const cuota = importe(/cuota (?:alimentaria|definitiva)[^$]{0,260}\$ ?(\d[\d.]{3,}\d)/);
    const gasto = importe(/(?<!re)\bgast(?:o|os)\b[^$]{0,80}\$ ?(\d[\d.]{3,}\d)/);
    if (cuota && gasto && cuota < gasto && !/diferencia entre|la diferencia (la|lo|queda|es|corresponde)|el resto (del gasto|lo|queda)|lo restante|queda a mi cargo|(cubro|afronto|aporto) (yo )?(el resto|lo demas|la diferencia)/.test(todo)) {
      avisos.push(`Pide ${pesos(cuota)} de cuota y denuncia un gasto de ${pesos(gasto)}: explicá quién cubre la diferencia.`);
    }
    const casaDelOtro = frases.some((x) => /\b(casa|vivienda|inmueble)\b/.test(x) && /(a su (exclusivo )?nombre|a nombre (exclusivo |solo )?del? (demandad|otro|padre|progenitor)|su titular es|es titular|titularidad (exclusiva )?del)/.test(x) && /viv(o|imos|e|en)\b|permanec|habit|hogar|familiar/.test(x));
    if (casaDelOtro && gasto && !frases.some((x) => /\b(vivienda|habitacion|casa|alquiler)\b/.test(x) && /(inclu(ye|yen|ido|ida)|sin contar|aparte|no comprende|comprende|en especie)/.test(x))) {
      avisos.push('El hijo vive en una casa de la otra parte, que puede decir que ya aporta la vivienda. Aclará si el gasto que denunciás la incluye, y que la cuota en dinero es para lo demás.');
    }
    if (casaDelOtro && !/\bsi\b[^.\n]{0,60}\b(dej|mud|desocup|abandon|perd|irse|irnos)/.test(todo)) avisos.push('El hijo vive en una casa de la otra parte y no dice qué pasa con la cuota si tiene que dejarla: pedí que en ese caso se ajuste para cubrir la vivienda.');
    const denuncia = frases.some((x) => /\bingresos?\b/.test(x) && /\$ ?\d[\d.]{5,}/.test(x) && !/\bmis? ingresos\b/.test(x));
    if (denuncia && POR_SU_CUENTA.test(todo) && !FACTURA_O_GANA.test(todo)) avisos.push('Aclará si los ingresos que le atribuís a la otra parte son lo que factura o lo que le queda. Si trabaja por su cuenta, es lo primero que va a discutir.');
    const deLaCuota = frases.filter((x) => /cuota|alimentos|actuali[zc]/.test(x));
    if (/\bcuota\b/.test(todo) && !deLaCuota.some((x) => (CON_INDICE.test(x) && /actuali[zc]|ajust|(%|porcentaje|por ciento)[^.]*canasta de crianza/.test(x)) || (EN_PORCENTAJE.test(x) && !/represent|equivale a/.test(x)))) {
      avisos.push(`${/actuali[zc]/.test(todo) ? 'Pide que la cuota se actualice, pero no dice cómo' : 'No pide cómo se actualiza la cuota'}: proponé un porcentaje del sueldo o de la canasta de crianza, o un índice y cada cuánto.${EN_TIERRA_DEL_FUEGO.test(todo) ? ' La Cámara de Apelaciones de Tierra del Fuego usó el índice de precios al consumidor del INDEC (14/11/2024, fallo 111356, y 26/03/2025, fallo 111131, del buscador Juris).' : ''}`);
    }
    if ((compensacion || vivienda) && /litis ?expensas/.test(todo)) {
      const parrafos = todo.split('\n').filter((x) => /litis ?expensas/.test(x) && /pericia|gastos/.test(x));
      if (parrafos.length && !parrafos.some((x) => /(solo|unicamente|exclusivamente|parte)[^.\n]{0,80}aliment|aliment[^.\n]{0,80}(solo|unicamente|exclusivamente)/.test(x))) {
        avisos.push('Las litisexpensas se piden por los alimentos del hijo: separá los gastos y pericias que son para los otros reclamos. Para esos está el beneficio de litigar sin gastos.');
      }
    }
  }
  if (vivienda) {
    const soloSuya = frases.some((x) => /\b(casa|vivienda|inmueble)\b/.test(x) && /a nombre (exclusivo |solo )?del? (demandad|otro)|(solo|solamente|unicamente|exclusivamente) a (su )?nombre/.test(x));
    const laPide = /desaloj|cerradura|(dejar|dejemos|dejaramos|desocup\w+|abandon\w+) (la casa|la vivienda|el inmueble)/.test(todo);
    const enElJuicio = /anotacion de(l)? litis|prohibicion de contratar/.test(todo) || frases.some((x) => /enajen|vend(a|er)\b|dispon(ga|er) de|grav(e|ar)\b/.test(x) && /hasta (la|que se dicte) sentencia|mientras (dure|tramite)|durante (el|la tramitacion del) (juicio|proceso)/.test(x));
    if (soloSuya && laPide && !enElJuicio) avisos.push('La casa está a nombre de la otra parte y no se pide que no la venda mientras dura el juicio. Lo que se pida para el plazo de la atribución recién vale desde la sentencia: evaluá sumar la prohibición de contratar y la anotación de litis.');
    if (!/renta (compensatoria|por el uso)|canon/.test(todo)) avisos.push('La otra parte puede pedir una renta por el uso de la vivienda (CCyC, art. 526 entre convivientes, art. 444 entre cónyuges): anticipá por qué no corresponde.');
    const capitulo = llano(capituloDe(texto, /\b(vivienda|hogar)\b/) ?? '');
    const delPlazo = capitulo.split('\n').filter((x) => /\bplazo\b|\banos\b/.test(x));
    if (capitulo && !delPlazo.some((x) => /ese (plazo|tiempo|maximo|lapso)[^.\n]{0,80}(porque|necesari|permit|hace falta|se justifica)|(plazo|tiempo|anos|maximo)[^.\n]{0,80}\b(porque|se justifica|es necesario|hace falta|para que|hasta que)\b/.test(x))) {
      avisos.push('Explicá por qué hace falta el plazo que pedís para la vivienda: la edad y la escuela del hijo, los ingresos de tu cliente, lo que tardaría en conseguir otra.');
    }
  }
  return avisos;
}

// --- Testigos en los alimentos de Tierra del Fuego ----------------------------------

const LEY_147 = /\bley( provincial)?( n\S{0,3})? ?147\b/;
const CON_ALIMENTOS = /\bcuota alimentaria\b|\balimentos (provisorios|provisionales|para|a favor|del? hij)/;
const OTRO_RECLAMO = /\bcompensacion economica\b|\b(atribu\w+|uso)( del uso)? (de la|del) (vivienda|hogar|casa|inmueble)|\bcuidado personal\b|\bregimen de comunicacion\b|\bdivorcio\b/;

/** La parte de la prueba que ofrece los testigos, hasta el medio de prueba que sigue. */
function losTestigos(todo: string): string | null {
  const desde = /(?:^|\n)[^\n]{0,12}(?:prueba )?testimonial\b|(?:^|\n)[^\n]{0,12}testigos\b/.exec(todo);
  if (!desde) return null;
  const resto = todo.slice(desde.index + 1);
  const fin = /\n(?:\d{1,2}[.)]|[a-z][.)]|[ivx]+[.)-])? ?(?:confesional|informativa|pericial|documental|instrumental|reconocimiento|inspeccion|derecho|petitorio|reserva|costas|autoriza)/.exec(resto);
  return resto.slice(0, fin?.index ?? 1500);
}

function testigosDeMas(texto: string, todo: string): string[] {
  if (!LEY_147.test(todo) || !CON_ALIMENTOS.test(todo)) return [];
  const testigos = losTestigos(todo);
  if (testigos === null) return [];
  // La demanda por lo demás puede contar que los alimentos van en otra.
  if (capituloDe(texto, /\bobjeto\b/) && !/aliment/.test(loQuePide(texto))) return [];
  // Con el nombre y el DNI en marcas aparte, el testigo se cuenta una vez.
  const marcas = new Set([...testigos.matchAll(/\[completar: (nombre[^\]]*testigo[^\]]*)\]/g)].map((m) => m[1]));
  const cuantosSon = Math.max(marcas.size, [...testigos.matchAll(/\bd\.?n\.?i\.? ?(?:n\.?[º°] ?)?\d/g)].length);
  // «Cuidado personal» también lo nombran los artículos de los alimentos: manda lo que pide el objeto.
  const suma = OTRO_RECLAMO.test(loQuePide(texto) || todo);
  if (!suma && cuantosSon <= 3) return [];
  const ofrece = cuantosSon > 3 ? ` y el escrito ofrece ${cuantosSon}` : '';
  const que = suma ? 'Como acá se suman otros reclamos, aclará en la prueba para cuál va cada testigo, y fijate si los otros necesitan más.' : 'Elegí los tres que más sirven.';
  return [`El juicio de alimentos admite hasta tres testigos (Ley 147, art. 587.1)${ofrece}. ${que}`];
}

// --- Medidas urgentes en feria, montos abiertos y pasos previos ------------------------

const URGENTE = /\bcautelar|medidas? (provisional|urgente)|prohibicion de (innovar|contratar)|(alimentos|cuota)( alimentaria)? provi(sori|sional)|uso provisorio/;
const HABILITA_FERIA = /habilit\w+[^.;\n]{0,40}\bferia|\bferia\b[^.;\n]{0,40}habilit/;

/** Pide algo que no puede esperar, hoy es feria y no pide que se habilite. */
function sinHabilitarFeria(texto: string, todo: string, hoy: string): string[] {
  const esFeria = EN_TIERRA_DEL_FUEGO.test(todo) ? !!feriaJudicial(hoy) : hoy.slice(5, 7) === '01';
  const objeto = llano(capituloDe(texto, /\bobjeto\b/) ?? '');
  if (!esFeria || !URGENTE.test(objeto) || HABILITA_FERIA.test(todo)) return [];
  return ['Hoy es feria judicial y el escrito pide medidas urgentes sin pedir que se habilite la feria. Si lo vas a presentar ahora, sumalo al objeto y al petitorio, con lo que se pierde si se espera.'];
}

/** La comida sola pasa la canasta de crianza más alta. Con varios hijos no se sabe cuánto va a cada uno. */
function comidaQueNoCierra(todo: string): string[] {
  if (!/\baliment/.test(todo) || /\b(mis|nuestros|sus|los|dos|tres) hij[oa]s\b/.test(todo)) return [];
  const n = /\bcomida:? (?:de )?\$ ?(\d[\d.]{3,}\d)/.exec(todo)?.[1] ?? /\$ ?(\d[\d.]{3,}\d) (?:en|de|para) comida\b/.exec(todo)?.[1];
  return [comidaDeMas(leerNumero(n ?? '') || 0, CANASTA_MAS_ALTA) ?? []].flat();
}

const ES_IGUAL = /\b(supuesto|caso|situacion|hechos)\b[^.\n]{0,40}\b(es|son|resulta|resultan) (analog|similar|identic|igual|equivalente)\w*/;

/** Dice que el caso de un fallo es igual y no en qué se diferencia. */
function fallosIguales(todo: string): string[] {
  return ES_IGUAL.test(todo) ? ['Dice que el caso de un fallo es análogo o igual al tuyo. Abrilo y fijate en qué se diferencia (edad de los hijos, vínculo, norma, plazo): si no lo decís vos, lo dice la otra parte.'] : [];
}

const SEGUN_LA_PRUEBA = /\ben mas o( en)? menos\b|\blo que (en definitiva )?resulte de la prueba/;

/** Con la fórmula en un solo lugar, el importe del petitorio puede leerse como un tope. */
function montoSinAbrir(texto: string): string[] {
  const lugares: [string, string | null][] = [['en el objeto', capituloDe(texto, /\bobjeto\b/)], ['en el petitorio', capituloDe(texto, /\bpetitorio\b|\bpetitum\b/)]];
  if (!SEGUN_LA_PRUEBA.test(llano(texto))) return [];
  const faltan = lugares.flatMap(([donde, t]) => (t && /\$ ?\d/.test(t) && !SEGUN_LA_PRUEBA.test(llano(t)) ? [donde] : []));
  return faltan.length ? [`Pide el monto «o lo que en más o en menos resulte de la prueba», pero no lo dice ${faltan.join(' ni ')}: sumalo donde está el importe, para que no se lea como un tope.`] : [];
}

const PASO_POR_HECHO = /\b(fue presentad|se presento|presente|concluyo|se cerro|finalizo|fracaso|fue intimad|se intimo|intime)\w*[^.\n[\]]{0,60}\[completar: [^\]]*\b(mediacion|formulario|intimacion|carta documento|reclamo administrativo)\b/;

/** Da por hecha la mediación, o una intimación, con la fecha en blanco. */
function pasoPrevioSinDato(todo: string): string[] {
  return PASO_POR_HECHO.test(todo) ? ['Da por hecha la mediación o la intimación, pero le falta la fecha o el resultado. Si todavía no se hizo, cambiá la frase entera, no solo la marca.'] : [];
}

/** La ley 147 es de Tierra del Fuego: si el escrito no la cita, es de otra provincia. */
function cuotaSoloDesdeLaDemanda(todo: string): string[] {
  const pide = /\b(cuota|alimentos)\b[^.\n]{0,80}\bdesde la (interposicion de la |presentacion de la )?demanda\b/.test(todo);
  if (!pide || !/\bley (provincial )?(n\.?\s?[º°o]?\s?)?147\b/.test(todo) || /\bdesde (que se present|la presentacion|la fecha)[^.\n]{0,60}\bformulario\b/.test(todo)) return [];
  return ['Pide la cuota solo desde la demanda. En Tierra del Fuego el juez la manda pagar desde que se presenta el formulario para mediación (Ley 147, art. 592.1). Conviene pedirla «desde la presentación del formulario de mediación o desde la demanda, lo que ocurra primero». Podés pedírselo a la IA en «Hablar con la IA».'];
}

export function controlarEscrito(texto: string, { problema, tipo, hoy, egreso, liquidacion, cliente }: Caso): string[] {
  const llanoEntero = llano(texto);
  const avisos: string[] = [
    ...dniRepetidos(texto),
    ...distintoDeLaFicha(texto, cliente),
    ...duracionesQueNoCierran(texto).map(avisoDeDuracion),
    ...importesParaRevisar(texto, llanoEntero, hoy),
    ...(tipo === 'demanda' ? [...pedidosSueltos(texto), ...testigosDeMas(texto, llanoEntero), ...aportesProvinciales(llanoEntero), ...tasaDeLaCompensacion(texto, llanoEntero), ...sinHabilitarFeria(texto, llanoEntero, hoy), ...montoSinAbrir(texto), ...pasoPrevioSinDato(llanoEntero), ...cuotaSoloDesdeLaDemanda(llanoEntero), ...comidaQueNoCierra(llanoEntero), ...fallosIguales(llanoEntero), ...puntosFlojosDeFamilia(texto)] : []),
    ...(JUEZ_REPETIDO.test(llanoEntero) ? ['El encabezado nombra al juez dos veces: dejá una sola.'] : []),
  ];
  const normas = pendientesDelTexto(texto).filter((x) => ES_NORMA.test(llano(x)));
  if (normas.length > 0) {
    const cuantas = normas.length === 1 ? 'Quedó 1 norma' : `Quedaron ${normas.length} normas`;
    avisos.push(`${cuantas} sin completar: ${normas.slice(0, 4).map((x) => `«${x}»`).join('; ')}${normas.length > 4 ? ` y ${normas.length - 4} más` : ''}.`);
  }

  const dudosas = afirmadoSinConfirmar(texto);
  if (dudosas.length > 0) {
    avisos.push(
      `El escrito da por cierto algo que falta confirmar: ${dudosas.slice(0, 5).map((x) => `«${x}»`).join('; ')}${dudosas.length > 5 ? ` y ${dudosas.length - 5} más` : ''}. Si no lo podés probar, sacá la frase entera, no solo la marca.`,
    );
  }

  const materia = llano(problema.materia ?? '');
  if (!/laboral|contrato de trabajo|derecho del trabajo/.test(materia) || /public/.test(materia)) return avisos;
  const todo = llanoEntero;
  const parrafos = todo.split('\n');

  const multas = parrafos.some((x) => !EXPLICA_QUE_NO_VA.test(x) && (LEYES_DEROGADAS.test(x) || (LEY_DE_EMPLEO.test(x) && ARTICULOS_DEROGADOS.test(x))));
  if (multas && (!egreso || egreso >= SIN_MULTAS)) {
    avisos.push(
      'Nombra multas o agravamientos. Los de las leyes 24.013 (arts. 8 a 15), 25.323 y 25.345 están derogados desde el 9/7/2024 (Ley 27.742, arts. 99 y 100): revisá que no se reclamen.',
    );
  }

  const corte = `${Number(hoy.slice(0, 4)) - 2}${hoy.slice(4, 7)}`;
  const viejos = parrafos
    .filter((x) => ES_SUELDO.test(x) && SE_RECLAMA.test(x) && !x.includes('prescri'))
    .flatMap(mesesNombrados)
    .filter((x) => x < corte)
    .sort();
  if (viejos.length > 0) {
    const [a, m] = viejos[0].split('-');
    avisos.push(
      `Parece reclamar sueldos o diferencias desde ${MESES[Number(m) - 1]} de ${a}. Lo anterior a dos años está prescripto (LCT, art. 256): revisá si es un reclamo o solo cuenta la historia.`,
    );
  }

  if (tipo === 'demanda') {
    if (ORDINARIO.test(todo)) avisos.push('Pide el proceso ordinario. El juicio laboral de la Provincia tramita por el sumario (Ley 147, art. 638).');
    if (TRASLADO.test(todo)) avisos.push('Pide el traslado por un plazo. La Ley 147 prevé que la demanda laboral se conteste en la audiencia (art. 642.2), aunque hay juzgados que dan 10 días para hacerlo por escrito (art. 431.1): ajustalo al criterio del tuyo.');
    if (liquidacion && !texto.includes(pesos(liquidacion.total).slice(1))) {
      avisos.push(`El total del escrito no es el de la liquidación que calculó la app (${pesos(liquidacion.total)}): compará los montos.`);
    }
  }
  return avisos;
}
