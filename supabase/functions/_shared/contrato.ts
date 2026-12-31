// La revisión de un contrato: lo que mandó el cliente, el semáforo de cada
// cláusula y el texto con los cambios. El contrato se parte en tramos numerados,
// así se sabe qué parte no revisó la IA y qué texto reemplaza cada propuesta. Lo
// usan la app y el servidor.
import { normasNombradas } from './normas-nombradas.ts';

export type Pide = 'revisar_contrato' | 'hacer_contrato' | 'caso' | 'cedula' | 'no_se_sabe';
export const PIDE: Pide[] = ['revisar_contrato', 'hacer_contrato', 'caso', 'cedula', 'no_se_sabe'];

export type Parte = { rol: string; nombre: string };

/** Lo que la app entendió de lo que mandó el cliente. */
export type Lectura = {
  pide: Pide;
  resumen: string;
  documentos: { id: string; que_es: string; es_contrato: boolean }[];
  tipo: string;
  /** Un tipo de contrato que la ley regula; si no, el abogado mira con más cuidado. */
  usual: boolean;
  partes: Parte[];
  /** Posición en `partes`; null si no surge de lo que mandó. */
  representa: number | null;
  por_que_representa: string;
  preocupa: string;
  /** Lo que no se pudo leer o escuchar. */
  avisos: string[];
};

/** Lo que confirmó el abogado antes de revisar. */
export type DatosDelContrato = { documentos: string[]; tipo: string; representa: string; otra_parte: string; preocupa: string };

export type Color = 'riesgosa' | 'negociar' | 'falta' | 'correcta';
export const COLORES: Color[] = ['riesgosa', 'negociar', 'falta', 'correcta'];

export type Clausula = {
  /** «C1», «C2»…: no cambia aunque se reordene. */
  id: string;
  color: Color;
  titulo: string;
  /** Posiciones en `tramos`. Vacío si es algo que falta. */
  tramos: number[];
  dice: string;
  por_que: string;
  /** Ids de `fuentes`. */
  normas: string[];
  revisar: string;
  /** El texto que reemplaza a esos tramos; vacío si queda como está. */
  propuesta: string;
  para_cliente: string;
  /** Si es algo que falta, después de qué tramo va. */
  despues_de: number | null;
  /** Nombra un artículo o una ley que no está entre las fuentes ni en el contrato. */
  norma_sin_fuente: boolean;
};

export type TramoDeContrato = { pagina: number | null; texto: string };
export type FuenteDelContrato = { id: string; cita: string; texto: string; url: string | null; vigencia: string };

export type Revision = {
  conclusion: string;
  clausulas: Clausula[];
  tramos: TramoDeContrato[];
  /** Tramos que no quedaron en ninguna cláusula: se avisa. */
  sueltos: number[];
  fuentes: FuenteDelContrato[];
  avisos: string[];
};

export type CambiosDelContrato = Record<string, { decision?: 'acepta' | 'deja'; texto?: string }>;

const una = (x: unknown) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');
/** Conserva los renglones de la redacción. */
const limpio = (x: unknown) =>
  typeof x === 'string'
    ? x
        .split('\n')
        .map(una)
        .filter(Boolean)
        .join('\n')
    : '';

// --- El contrato en tramos ----------------------------------------------------------

const ORDINAL =
  '(?:D[ÉE]CIM[OA]|VIG[ÉE]SIM[OA]|TRIG[ÉE]SIM[OA])?\\s?-?(?:PRIMER[OA]?|SEGUND[OA]|TERCER[OA]?|CUART[OA]|QUINT[OA]|SEXT[OA]|S[ÉE]PTIM[OA]|OCTAV[OA]|NOVEN[OA]|D[ÉE]CIM[OA]|UND[ÉE]CIM[OA]|DUOD[ÉE]CIM[OA]|VIG[ÉE]SIM[OA]|TRIG[ÉE]SIM[OA])';
/** Un renglón que abre una cláusula, un inciso o la firma. */
const ABRE = new RegExp(
  `^(?:CL[ÁA]USULA\\b|${ORDINAL}\\s*[:.)\\-–—]|ART[ÍI]CULO\\s+\\d|ANEXO\\b|\\d{1,2}(?:\\.\\d{1,2})*\\s*[.)°º\\-–]\\s*\\S|[a-zñ]\\)\\s|[IVX]{1,5}\\s*[.)\\-–]\\s|[-•·]\\s)`,
  'i',
);
/** Una cláusula que arranca en el medio de un renglón: «… del mes. SEGUNDA: El plazo…». */
const ABRE_ADENTRO = new RegExp(`(?<=[.;:]\\s*[\\-–—]*\\s*)(?=(?:CL[ÁA]USULA\\s+)?${ORDINAL}\\s*[:.\\-–—])`, 'g');
const NUMERO_DE_HOJA = /^(?:p[áa]g(?:ina|\.)?\s*)?\d{1,3}(?:\s*(?:de|\/)\s*\d{1,3})?$/i;

const LARGO_MAXIMO = 2500;
const esTitulo = (t: string) => t.length < 90 && t === t.toLocaleUpperCase('es') && /\p{L}{4}/u.test(t) && !/[.,;]$/.test(t);

/** El contrato en párrafos, con su página. Une los renglones que cortó el PDF. */
export function partirContrato(texto: string): TramoDeContrato[] {
  const partes = texto.split(/^\[Página (\d+)[^\]]*\]$/m);
  const paginas = [{ pagina: null as number | null, texto: partes[0] }];
  for (let i = 1; i < partes.length; i += 2) paginas.push({ pagina: Number(partes[i]), texto: partes[i + 1] });
  const tramos: TramoDeContrato[] = [];
  /** Si lo que viene puede seguir al último tramo. */
  let abierto = false;
  for (const p of paginas) {
    const renglones = p.texto.split('\n').map(una).filter((x) => !NUMERO_DE_HOJA.test(x));
    // Un renglón en blanco corta el párrafo, salvo en los bordes de la hoja: la oración puede seguir en la otra.
    const ultimoEscrito = renglones.findLastIndex((x) => !!x);
    for (const [n, renglon] of renglones.entries()) {
      if (!renglon) {
        if (n < ultimoEscrito && tramos.at(-1)?.pagina === p.pagina) abierto = false;
        continue;
      }
      for (const [i, trozo] of renglon.split(ABRE_ADENTRO).map(una).filter(Boolean).entries()) {
        const ultimo = tramos.at(-1);
        // Un título va solo: ni se pega a lo de arriba ni se le pega lo que sigue.
        const cortaTitulo = !!ultimo && esTitulo(trozo) !== esTitulo(ultimo.texto) && (esTitulo(ultimo.texto) || /[.:]$/.test(ultimo.texto));
        if (abierto && ultimo && i === 0 && !ABRE.test(trozo) && !cortaTitulo && ultimo.texto.length < LARGO_MAXIMO) {
          ultimo.texto = `${ultimo.texto} ${trozo}`;
        } else tramos.push({ pagina: p.pagina, texto: trozo });
        abierto = true;
      }
    }
  }
  return tramos;
}

export const contratoNumerado = (tramos: TramoDeContrato[]) => tramos.map((t, i) => `[T${i + 1}] ${t.texto}`).join('\n');

// --- La salida de la IA -------------------------------------------------------------

export type SalidaDeRevision = {
  clausulas: { titulo: string; tramos: number[]; color: string; dice: string; por_que: string; normas: string[]; revisar: string; propuesta: string; para_cliente: string }[];
  faltan: { titulo: string; despues_de: number; por_que: string; normas: string[]; revisar: string; propuesta: string; para_cliente: string }[];
  conclusion: string;
};

/**
 * Deja la salida lista para guardar: tramos y normas que existen, un tramo en una
 * sola cláusula, y a la vista lo que nadie revisó. Una cláusula para cambiar sin
 * texto propuesto no pasa por correcta: queda para que la redacte el abogado.
 */
export function armarRevision(s: SalidaDeRevision, tramos: TramoDeContrato[], fuentes: FuenteDelContrato[], avisos: string[] = []): Revision {
  const conocidas = new Set(normasNombradas([...tramos.map((t) => t.texto), ...fuentes.flatMap((f) => [f.cita, f.texto, f.vigencia])].join(' . ')));
  const ids = new Set(fuentes.map((f) => f.id));
  const normas = (xs: string[]) => [...new Set(xs.map((x) => /N\d+/.exec(x)?.[0] ?? '').filter((x) => ids.has(x)))];
  const ajenas = (...t: string[]) => normasNombradas(t.join(' . ')).some((n) => !conocidas.has(n));
  // En los textos va el artículo por su nombre: la marca «N3» no le dice nada al abogado.
  const nombradas = new Map(fuentes.map((f) => [f.id, f.cita.replace(/ \([^)]*\)$/, '').replace(/^(.*), (art\. .*)$/, '$2 ($1)')]));
  const sinMarcas = (t: string) => t.replace(/\bN\d+\b/g, (m) => nombradas.get(m) ?? m);
  const usados = new Set<number>();
  const deTexto = s.clausulas.flatMap((c): Omit<Clausula, 'id'>[] => {
    const suyos = [...new Set(c.tramos.map((n) => n - 1))].filter((n) => Number.isInteger(n) && n >= 0 && n < tramos.length && !usados.has(n)).sort((a, b) => a - b);
    if (!una(c.titulo) || !suyos.length) return [];
    suyos.forEach((n) => usados.add(n));
    const color: Color = c.color === 'riesgosa' || c.color === 'negociar' ? c.color : 'correcta';
    return [
      {
        color,
        titulo: una(c.titulo),
        tramos: suyos,
        dice: una(c.dice),
        por_que: sinMarcas(una(c.por_que)),
        normas: normas(c.normas),
        revisar: sinMarcas(una(c.revisar)),
        propuesta: color === 'correcta' ? '' : limpio(c.propuesta),
        para_cliente: color === 'correcta' ? '' : una(c.para_cliente),
        despues_de: null,
        norma_sin_fuente: ajenas(c.por_que, c.revisar, c.propuesta, c.para_cliente),
      },
    ];
  });
  const faltan = s.faltan
    .filter((f) => una(f.titulo) && limpio(f.propuesta))
    .map(
      (f): Omit<Clausula, 'id'> => ({
        color: 'falta',
        titulo: una(f.titulo),
        tramos: [],
        dice: '',
        por_que: sinMarcas(una(f.por_que)),
        normas: normas(f.normas),
        revisar: sinMarcas(una(f.revisar)),
        propuesta: limpio(f.propuesta),
        para_cliente: una(f.para_cliente),
        despues_de: Number.isInteger(f.despues_de) && f.despues_de >= 1 && f.despues_de <= tramos.length ? f.despues_de - 1 : null,
        norma_sin_fuente: ajenas(f.por_que, f.revisar, f.propuesta, f.para_cliente),
      }),
    );
  const clausulas = [...deTexto, ...faltan].sort((a, b) => COLORES.indexOf(a.color) - COLORES.indexOf(b.color)).map((c, i) => ({ id: `C${i + 1}`, ...c }));
  return {
    conclusion: sinMarcas(una(s.conclusion)),
    clausulas,
    tramos,
    sueltos: tramos.flatMap((t, i) => (usados.has(i) || !/\p{L}{3}/u.test(t.texto) ? [] : [i])),
    fuentes: fuentes.filter((f) => clausulas.some((c) => c.normas.includes(f.id))),
    avisos,
  };
}

// --- Después de lo que decidió el abogado ---------------------------------------------

export type ClausulaDecidida = Clausula & { decision: 'acepta' | 'deja' | null; texto: string; corregida: boolean };

export function clausulasDecididas(r: Revision, cambios: CambiosDelContrato | null | undefined): ClausulaDecidida[] {
  return r.clausulas.map((c) => {
    const suyo = cambios?.[c.id];
    const texto = limpio(suyo?.texto) || c.propuesta;
    // Sin un texto nuevo no hay cambio que aceptar.
    const decision = suyo?.decision === 'acepta' && !texto ? null : (suyo?.decision ?? null);
    return { ...c, texto, corregida: texto !== c.propuesta, decision };
  });
}

/** Lo que todavía tiene que decidir el abogado. */
export const pendientes = (cs: ClausulaDecidida[]) => cs.filter((c) => c.color !== 'correcta' && !c.decision);

export type Trozo = { tipo: 'igual' | 'sale' | 'entra'; texto: string };

/** Las palabras que cambian entre dos textos; lo que queda igual no se marca. */
export function compararTextos(antes: string, despues: string): Trozo[] {
  const a = antes.match(/\s+|[^\s]+/g) ?? [];
  const b = despues.match(/\s+|[^\s]+/g) ?? [];
  // Tabla de la subsecuencia común más larga.
  const t = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const iguales = (a.filter((x) => x.trim()).length + b.filter((x) => x.trim()).length) / 2;
  // Si casi todo cambia, palabra por palabra no se entiende: sale entero y entra entero.
  if (!iguales || t[0][0] / (2 * iguales) < 0.35) return [...(antes ? [{ tipo: 'sale' as const, texto: antes }] : []), ...(despues ? [{ tipo: 'entra' as const, texto: despues }] : [])];
  const trozos: Trozo[] = [];
  let sale = '';
  let entra = '';
  const cerrar = () => {
    if (sale) trozos.push({ tipo: 'sale', texto: sale });
    if (entra) trozos.push({ tipo: 'entra', texto: entra });
    sale = entra = '';
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      // Un espacio suelto entre dos cambios va con ellos, para no cortar la frase.
      if (!a[i].trim() && (sale || entra) && a[i + 1] !== b[j + 1]) {
        sale += a[i];
        entra += b[j];
      } else {
        cerrar();
        const ultimo = trozos.at(-1);
        if (ultimo?.tipo === 'igual') ultimo.texto += a[i];
        else trozos.push({ tipo: 'igual', texto: a[i] });
      }
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && t[i + 1][j] >= t[i][j + 1])) sale += a[i++];
    else entra += b[j++];
  }
  cerrar();
  return trozos;
}

/** El contrato entero, párrafo por párrafo, con los cambios aceptados marcados. */
export function contratoConCambios(r: Revision, cambios: CambiosDelContrato | null | undefined): Trozo[][] {
  const aceptadas = clausulasDecididas(r, cambios).filter((c) => c.decision === 'acepta');
  const salida: Trozo[][] = [];
  const nuevas = (despues: number | null) => {
    for (const c of aceptadas) if (c.color === 'falta' && c.despues_de === despues) for (const p of c.texto.split('\n')) salida.push([{ tipo: 'entra', texto: p }]);
  };
  r.tramos.forEach((t, i) => {
    const c = aceptadas.find((x) => x.tramos.includes(i));
    if (!c) salida.push([{ tipo: 'igual', texto: t.texto }]);
    else {
      const nuevos = c.texto.split('\n');
      const orden = c.tramos.indexOf(i);
      const ultimo = orden === c.tramos.length - 1;
      // Con la misma cantidad de párrafos se comparan de a pares; si no, el último junta lo que sobra.
      const suyo = ultimo ? nuevos.slice(orden) : nuevos.slice(orden, orden + 1);
      salida.push(compararTextos(t.texto, suyo[0] ?? ''));
      for (const p of suyo.slice(1)) salida.push([{ tipo: 'entra', texto: p }]);
    }
    nuevas(i);
  });
  nuevas(null);
  return salida;
}

/** El mensaje para el cliente, con lo que decidió el abogado. Él lo corrige y lo manda. */
export function mensajeParaElCliente(tipo: string, cs: ClausulaDecidida[]): string {
  const cambian = cs.filter((c) => c.decision === 'acepta' && c.para_cliente);
  const tipoCorto = tipo.trim() ? tipo.trim().charAt(0).toLocaleLowerCase('es') + tipo.trim().slice(1) : 'contrato';
  const que = /^contrato/.test(tipoCorto) ? tipoCorto : `contrato de ${tipoCorto}`;
  if (!cambian.length) return `Hola. Ya revisé el ${que}. No le propongo cambios. Si te parece bien, avisame y seguimos.`;
  return [
    `Hola. Ya revisé el ${que}. ${cambian.length === 1 ? 'Conviene pedir este cambio' : `Conviene pedir estos ${cambian.length} cambios`} antes de firmar:`,
    ...cambian.map((c, i) => `${i + 1}. ${c.titulo}: ${c.para_cliente}`),
    'Si estás de acuerdo, se lo mando a la otra parte. No firmes nada hasta que lo cerremos.',
  ].join('\n\n');
}
