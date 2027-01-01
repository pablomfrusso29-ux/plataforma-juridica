// Lee una planilla (Excel .xlsx o CSV) en el dispositivo: no pasa por el
// servidor ni por la IA, y no se guarda. Devuelve cada hoja como texto; qué es
// cada columna lo decide columnas.ts. Sin React Native, para probarlo con node.
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

/** `n` es el número de fila en la planilla, para que el abogado la encuentre. */
export type Fila = { n: number; celdas: string[]; /** La planilla la trajo mal separada. */ aviso?: string; corrida?: boolean; /** Los hipervínculos, por columna: la celda puede decir «Abrir». */ enlaces?: Record<number, string>; /** Las celdas con renglones, sin juntarlos. */ saltos?: Record<number, string> };
export type Hoja = { nombre: string; filas: Fila[] };

export const MAX_BYTES_PLANILLA = 10 * 1024 * 1024;
const MAX_BYTES_ABIERTA = 80 * 1024 * 1024;

export class PlanillaIlegible extends Error {}

export function leerPlanilla(datos: Uint8Array, nombre: string): Hoja[] {
  if (datos.length > MAX_BYTES_PLANILLA) throw new PlanillaIlegible('La planilla pesa más de 10 MB. Dejá solo las hojas que vas a importar.');
  if (datos.length === 0) throw new PlanillaIlegible('El archivo está vacío.');
  // Se mira el contenido: el nombre puede mentir.
  if (datos[0] === 0x50 && datos[1] === 0x4b) return conFilas(leerXlsx(datos));
  if (datos[0] === 0xd0 && datos[1] === 0xcf) {
    throw new PlanillaIlegible('Es un Excel de los de antes (.xls) o tiene contraseña. Abrilo en Excel, elegí «Guardar como» y guardalo como «Libro de Excel (.xlsx)», sin contraseña.');
  }
  if (datos[0] === 0x25 && datos[1] === 0x50) throw new PlanillaIlegible('Es un PDF. Hace falta la planilla en Excel (.xlsx) o CSV.');
  const texto = leerTexto(datos);
  if (/^\s*(<\?xml|<!doctype|<html|<table)/i.test(texto) || texto.includes('\0')) {
    throw new PlanillaIlegible('No es una planilla que la app pueda leer. Abrila en Excel y guardala como «Libro de Excel (.xlsx)».');
  }
  return conFilas([{ nombre: nombre.replace(/\.[^.]*$/, ''), filas: leerCsv(texto) }]);
}

function conFilas(hojas: Hoja[]): Hoja[] {
  const conAlgo = hojas.map((h) => ({ ...h, filas: h.filas.filter((f) => f.celdas.some(Boolean)) })).filter((h) => h.filas.length > 0);
  if (conAlgo.length === 0) throw new PlanillaIlegible('La planilla no tiene nada escrito.');
  return conAlgo;
}

/** Los saltos de línea dentro de una celda pasan a ser espacios. */
const limpia = (t: string) => t.replace(/[\s\u00a0]+/g, ' ').trim();
/** Un historial escrito en una sola celda se separa por renglones. */
function conSaltos(crudas: string[]): Pick<Fila, 'saltos'> {
  const s = crudas.flatMap((t, k) => (t && /\S\s*\n\s*\S/.test(t) ? [[k, t] as const] : []));
  return s.length ? { saltos: Object.fromEntries(s) } : {};
}

// --- CSV ------------------------------------------------------------------------

/** Lo que Windows pone donde Latin-1 no tiene letras: comillas, guiones y el euro. */
const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';

/** UTF-8, UTF-16 o el de Windows, que es el que usa Excel al guardar un CSV. */
export function leerTexto(b: Uint8Array): string {
  const de = (n: number, sumar: (i: number) => number, paso: number) => {
    const partes: string[] = [];
    for (let i = n; i + paso <= b.length; i += paso) partes.push(String.fromCharCode(sumar(i)));
    return partes.join('');
  };
  if (b[0] === 0xff && b[1] === 0xfe) return de(2, (i) => b[i] | (b[i + 1] << 8), 2);
  if (b[0] === 0xfe && b[1] === 0xff) return de(2, (i) => (b[i] << 8) | b[i + 1], 2);
  try {
    const utf8 = strFromU8(b).replace(/^\ufeff/, '');
    if (!utf8.includes('\ufffd')) return utf8;
  } catch {
    // Sin TextDecoder, fflate avisa así que no es UTF-8.
  }
  return de(0, (i) => (b[i] >= 0x80 && b[i] < 0xa0 ? CP1252.charCodeAt(b[i] - 0x80) : b[i]), 1);
}

type Cruda = { n: number; celdas: string[] };

/** Respeta las comillas: una coma o un salto de línea entre comillas son parte del dato. */
function separar(texto: string, sep: string): Cruda[] {
  const filas: Cruda[] = [];
  let celdas: string[] = [];
  let celda = '';
  let entre = false;
  let linea = 1;
  let empieza = 1;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (c === '\n') linea++;
    if (entre) {
      if (c !== '"') celda += c;
      else if (texto[i + 1] === '"') celda += texto[++i];
      else entre = false;
    } else if (c === '"' && celda.trim() === '') {
      entre = true;
      celda = '';
    } else if (c === sep) {
      celdas.push(celda);
      celda = '';
    } else if (c === '\n') {
      filas.push({ n: empieza, celdas: [...celdas, celda.replace(/\r$/, '')] });
      celdas = [];
      celda = '';
      empieza = linea;
    } else celda += c;
  }
  if (celda || celdas.length) filas.push({ n: empieza, celdas: [...celdas, celda] });
  return filas;
}

export function leerCsv(texto: string): Fila[] {
  const declarado = /^sep=(.)\r?\n/i.exec(texto);
  const cuerpo = texto.replace(/\r\n?/g, '\n');
  // El separador es el que parte igual más filas del principio.
  const puntaje = (sep: string) => {
    const filas = separar(cuerpo.slice(0, 20_000), sep).filter((f) => f.celdas.some((c) => c.trim())).slice(0, 30);
    const cuantas = new Map<number, number>();
    for (const f of filas) if (f.celdas.length > 1) cuantas.set(f.celdas.length, (cuantas.get(f.celdas.length) ?? 0) + 1);
    return Math.max(0, ...cuantas.values());
  };
  // Si empatan, el primero: con «;» o tabulador, una coma suelta es parte de la carátula.
  const sep = declarado?.[1] ?? [';', '\t', ','].reduce((a, b) => (puntaje(b) > puntaje(a) ? b : a));
  const filas = separar(cuerpo, sep).filter((f) => !(declarado && f.n === 1) && f.celdas.some((c) => c.trim()));

  // Una línea de título («Causas 2026») tiene menos columnas que el encabezado.
  const cuantos = filas.slice(0, 15).map((f) => f.celdas.length);
  const ancho = cuantos.find((n, i) => n > 1 && cuantos.slice(i).filter((x) => x === n).length * 2 >= cuantos.length - i) ?? Math.max(...cuantos, 1);
  return filas.map((f) => {
    if (f.celdas.length === ancho || f.celdas.length === 1) return { n: f.n, celdas: f.celdas.map(limpia), ...conSaltos(f.celdas) };
    // Sin comillas, «GOMEZ, MARTIN c/ …» queda partida en dos y corre las columnas.
    const unidas: string[] = [];
    for (const c of f.celdas) {
      if (unidas.length && /^ \S/.test(c)) unidas[unidas.length - 1] += `${sep}${c}`;
      else unidas.push(c);
    }
    if (f.celdas.length > ancho && unidas.length === ancho) {
      return { n: f.n, celdas: unidas.map(limpia), aviso: 'Tenía una coma sin comillas: la app volvió a unir el texto partido.' };
    }
    // Con menos columnas y «;», al final faltan celdas vacías; con «,» no se sabe.
    if (f.celdas.length < ancho && sep !== ',') return { n: f.n, celdas: f.celdas.map(limpia), ...conSaltos(f.celdas) };
    return { n: f.n, celdas: f.celdas.map(limpia), corrida: true };
  });
}

// --- Excel ------------------------------------------------------------------------

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const texto = (xml: string) =>
  xml
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (todo, e: string) => {
      if (e[0] !== '#') return ENTIDADES[e] ?? todo;
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    // Así escribe Excel los caracteres de control.
    .replace(/_x([\da-f]{4})_/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16)));

const atributo = (attrs: string, nombre: string) => {
  const m = new RegExp(`(?:^|\\s)${nombre}=(?:"([^"]*)"|'([^']*)')`).exec(attrs);
  return m ? texto(m[1] ?? m[2]) : null;
};
/** Cada `<nombre …>…</nombre>`, con o sin prefijo. */
function* etiquetas(xml: string, nombre: string): Generator<{ attrs: string; dentro: string }> {
  const re = new RegExp(`<(?:\\w+:)?${nombre}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${nombre}>)`, 'g');
  for (const m of xml.matchAll(re)) yield { attrs: m[1] ?? '', dentro: m[2] ?? '' };
}
/** El texto de una celda puede venir en tramos con distinto formato; la guía fonética no va. */
const juntar = (xml: string) => [...etiquetas(xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't')].map((t) => texto(t.dentro)).join('');

/** «AB» → 27. */
const columna = (ref: string) => [...ref.replace(/[^A-Z]/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function esFormatoDeFecha(id: number, propios: Map<number, string>): boolean {
  const codigo = propios.get(id);
  if (codigo === undefined) return (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58);
  // Sin lo que va entre comillas, corchetes o escapado.
  return /[dy]/i.test(codigo.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''));
}

const dosCifras = (n: number) => String(n).padStart(2, '0');
function fechaDeExcel(serie: number, desde1904: boolean): string {
  const d = new Date((Math.floor(serie) - (desde1904 ? 24107 : 25569)) * 86_400_000);
  return `${dosCifras(d.getUTCDate())}/${dosCifras(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

function numero(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return Number.isInteger(n) ? n.toLocaleString('en-US', { useGrouping: false }) : String(Number(n.toPrecision(15))).replace('.', ',');
}

/** «fila:columna» → a dónde lleva. Excel guarda el destino aparte de la celda. */
function hipervinculos(xml: string, relaciones: string): Map<string, string> {
  const destinos = new Map([...etiquetas(relaciones, 'Relationship')].map((r) => [atributo(r.attrs, 'Id'), atributo(r.attrs, 'Target') ?? '']));
  const lista = new Map<string, string>();
  for (const h of etiquetas(xml, 'hyperlink')) {
    const id = atributo(h.attrs, '(?:\\w+:)?id');
    const base = (id && destinos.get(id)) || '';
    // Sin destino es un salto a otra celda del mismo libro.
    if (!base) continue;
    const ancla = atributo(h.attrs, 'location');
    const url = ancla && !base.includes('#') ? `${base}#${ancla}` : base;
    const [desde, hasta = desde] = (atributo(h.attrs, 'ref') ?? '').split(':');
    const [f1, f2] = [desde, hasta].map((x) => Number(x.replace(/\D/g, '')));
    const [c1, c2] = [desde, hasta].map(columna);
    if ((f2 - f1 + 1) * (c2 - c1 + 1) > 20_000) continue;
    for (let f = f1; f <= f2; f++) for (let c = c1; c <= c2; c++) lista.set(`${f}:${c}`, url);
  }
  return lista;
}

/** Una celda combinada hacia abajo vale para todas sus filas; Excel la guarda solo en la primera. */
function bajarCombinadas(xml: string, filas: Fila[]) {
  const porN = new Map(filas.map((f) => [f.n, f]));
  for (const m of etiquetas(xml, 'mergeCell')) {
    const [desde, hasta = desde] = (atributo(m.attrs, 'ref') ?? '').split(':');
    const [f1, f2] = [desde, hasta].map((x) => Number(x.replace(/\D/g, '')));
    const k = columna(desde);
    const arriba = porN.get(f1);
    if (k !== columna(hasta) || !arriba?.celdas[k] || f2 - f1 > 20_000) continue;
    for (let n = f1 + 1; n <= f2; n++) {
      const f = porN.get(n);
      // Una fila sin nada más es un hueco, no un dato.
      if (!f || f.celdas[k] || !f.celdas.some(Boolean)) continue;
      while (f.celdas.length < k) f.celdas.push('');
      f.celdas[k] = arriba.celdas[k];
      if (arriba.enlaces?.[k]) f.enlaces = { ...f.enlaces, [k]: arriba.enlaces[k] };
    }
  }
}

export function leerXlsx(datos: Uint8Array): Hoja[] {
  let total = 0;
  let zip: Record<string, Uint8Array>;
  try {
    zip = unzipSync(datos, {
      filter: (f) => {
        if (!/^\/?xl\/(workbook|styles|sharedStrings|_rels\/|worksheets\/(_rels\/)?[^/]+$)/i.test(f.name)) return false;
        total += f.originalSize;
        if (total > MAX_BYTES_ABIERTA) throw new PlanillaIlegible('La planilla es demasiado grande. Dejá solo las hojas que vas a importar.');
        return true;
      },
    });
  } catch (e) {
    if (e instanceof PlanillaIlegible) throw e;
    throw new PlanillaIlegible('El archivo está dañado o no es una planilla de Excel.');
  }
  const partes = new Map(Object.entries(zip).map(([k, v]) => [k.replace(/^\//, '').toLowerCase(), v]));
  const parte = (ruta: string) => {
    const p = partes.get(ruta.toLowerCase());
    return p ? strFromU8(p) : '';
  };
  const libro = parte('xl/workbook.xml');
  if (!libro) throw new PlanillaIlegible('No es una planilla de Excel. Guardala como «Libro de Excel (.xlsx)» o como CSV.');

  const desde1904 = [...etiquetas(libro, 'workbookPr')].some((p) => /^(1|true)$/.test(atributo(p.attrs, 'date1904') ?? ''));
  const rutas = new Map([...etiquetas(parte('xl/_rels/workbook.xml.rels'), 'Relationship')].map((r) => [atributo(r.attrs, 'Id'), atributo(r.attrs, 'Target') ?? '']));
  const compartidos = [...etiquetas(parte('xl/sharedStrings.xml'), 'si')].map((s) => juntar(s.dentro));
  const estilos = parte('xl/styles.xml');
  const propios = new Map([...etiquetas(estilos, 'numFmt')].map((f) => [Number(atributo(f.attrs, 'numFmtId')), atributo(f.attrs, 'formatCode') ?? '']));
  const celdaXfs = [...etiquetas(estilos, 'cellXfs')][0]?.dentro ?? '';
  const deFecha = [...celdaXfs.matchAll(/<(?:\w+:)?xf\b([^>]*)>/g)].map((x) => esFormatoDeFecha(Number(atributo(x[1], 'numFmtId') ?? 0), propios));

  function valor(attrs: string, dentro: string): string {
    const tipo = atributo(attrs, 't');
    if (tipo === 'inlineStr') return juntar(dentro);
    const v = texto([...etiquetas(dentro, 'v')][0]?.dentro ?? '');
    if (!v || tipo === 'e') return '';
    if (tipo === 's') return compartidos[Number(v)] ?? '';
    if (tipo === 'b') return v === '1' ? 'Sí' : 'No';
    if (tipo === 'd') return v.slice(0, 10).split('-').reverse().join('/');
    if (tipo === 'str') return v;
    const serie = Number(v);
    return deFecha[Number(atributo(attrs, 's') ?? 0)] && serie >= 1 && serie < 2_958_466 ? fechaDeExcel(serie, desde1904) : numero(v);
  }

  return [...etiquetas(libro, 'sheet')].flatMap(({ attrs }) => {
    const destino = rutas.get(atributo(attrs, '(?:\\w+:)?id')) ?? '';
    const xml = parte(destino.startsWith('/') ? destino.slice(1) : `xl/${destino}`);
    if (!xml) return [];
    const enlaces = hipervinculos(xml, parte(`xl/${destino.replace(/^\/?xl\//, '')}`.replace(/([^/]+)$/, '_rels/$1.rels')));
    const filas: Fila[] = [];
    let n = 0;
    for (const f of etiquetas(xml, 'row')) {
      n = Number(atributo(f.attrs, 'r') ?? n + 1);
      const crudas: string[] = [];
      let k = -1;
      for (const c of etiquetas(f.dentro, 'c')) {
        const ref = atributo(c.attrs, 'r');
        k = ref ? columna(ref) : k + 1;
        if (k > 200) break;
        while (crudas.length < k) crudas.push('');
        crudas[k] = valor(c.attrs, c.dentro);
        // =HYPERLINK("https://…","Abrir")
        const formula = /^\s*HYPERLINK\(\s*"([^"]+)"/i.exec(texto([...etiquetas(c.dentro, 'f')][0]?.dentro ?? ''));
        if (formula) enlaces.set(`${n}:${k}`, formula[1]);
      }
      const celdas = crudas.map(limpia);
      const suyos = celdas.flatMap((_, i) => (enlaces.has(`${n}:${i}`) ? [[i, enlaces.get(`${n}:${i}`)!] as const] : []));
      filas.push({ n, celdas, ...(suyos.length ? { enlaces: Object.fromEntries(suyos) } : {}), ...conSaltos(crudas) });
    }
    bajarCombinadas(xml, filas);
    return [{ nombre: atributo(attrs, 'name') ?? 'Hoja', filas }];
  });
}

// --- Escribir (la planilla modelo) --------------------------------------------------

const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const letra = (i: number): string => (i >= 26 ? letra(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

/** Un .xlsx con todo como texto, así Excel no convierte «3/2026» en una fecha. */
export function escribirXlsx(hojas: { nombre: string; filas: string[][] }[]): Uint8Array {
  const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PAQ = 'http://schemas.openxmlformats.org/package/2006';
  const hoja = (filas: string[][]) => {
    const ancho = Math.max(...filas.map((f) => f.length));
    const celdas = filas.map(
      (f, i) =>
        `<row r="${i + 1}">${f.map((t, k) => `<c r="${letra(k)}${i + 1}" s="${i === 0 ? 2 : 1}" t="inlineStr"><is><t xml:space="preserve">${escapar(t)}</t></is></c>`).join('')}</row>`,
    );
    return (
      `${CAB}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
      `<cols><col min="1" max="${ancho}" width="26" style="1" customWidth="1"/></cols><sheetData>${celdas.join('')}</sheetData></worksheet>`
    );
  };
  const partes: Record<string, string> = {
    '[Content_Types].xml':
      `${CAB}<Types xmlns="${PAQ}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
      '</Types>',
    '_rels/.rels': `${CAB}<Relationships xmlns="${PAQ}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${CAB}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${hojas.map((h, i) => `<sheet name="${escapar(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':
      `${CAB}<Relationships xmlns="${PAQ}/relationships">` +
      hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      `<Relationship Id="rId${hojas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    // El formato 49 es «Texto».
    'xl/styles.xml':
      `${CAB}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs></styleSheet>',
  };
  hojas.forEach((h, i) => (partes[`xl/worksheets/sheet${i + 1}.xml`] = hoja(h.filas)));
  return zipSync(Object.fromEntries(Object.entries(partes).map(([k, v]) => [k, strToU8(v)])));
}
