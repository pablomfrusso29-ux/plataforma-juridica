// Lectores de las fuentes oficiales: reciben lo que publica cada sitio y
// devuelven datos. No descargan nada ni usan IA, así se prueban solos
// (npm run test:novedades).

export type Clase = 'ley_tdf' | 'estado_tdf' | 'ley_nacional' | 'cambio_nacional' | 'opc' | 'fallo';

export type Hallazgo = {
  /** Identifica la novedad para no repetirla: «saij:LPV0002136». */
  clave: string;
  clase: Clase;
  titulo: string;
  detalle: string | null;
  /** AAAA-MM-DD. */
  fecha: string | null;
  url: string;
  /** Norma de la Biblioteca a la que afecta. */
  norma_id: string | null;
  datos: Record<string, unknown>;
};

const ENTIDADES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ordm: 'º', ordf: 'ª', deg: '°', iexcl: '¡', iquest: '¿',
  laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', hellip: '…', uuml: 'ü', Uuml: 'Ü',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ',
};

/** Texto de un pedazo de HTML, sin etiquetas y con los espacios juntos. */
export function limpio(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
    .replace(/&([a-z]+);/gi, (todo, n) => ENTIDADES[n] ?? todo)
    .replace(/\u00ad/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Los títulos en mayúsculas sostenidas pasan a minúscula, con la primera en mayúscula. */
export function oracion(t: string): string {
  let s = t.replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '');
  const letras = s.match(/\p{L}/gu)?.length ?? 0;
  if ((s.match(/\p{Lu}/gu)?.length ?? 0) > 0.6 * letras) s = s.toLowerCase();
  return s.slice(0, 1).toUpperCase() + s.slice(1);
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «21-dic-2026» o «21/12/2026» a «2026-12-21». */
export function fechaISO(t: string): string | null {
  const m = /^\s*(\d{1,2})[-/](\w+)[-/](\d{4})\s*$/.exec(t);
  if (!m) return null;
  const mes = /^\d+$/.test(m[2]) ? Number(m[2]) : MESES.indexOf(m[2].toLowerCase().slice(0, 3)) + 1;
  if (mes < 1 || mes > 12) return null;
  return `${m[3]}-${String(mes).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

// --- Leyes de Tierra del Fuego (Base SAIJ de Normativa Provincial) ------------

export type FilaSaij = {
  saij_id: string;
  numero: number | null;
  tipo: string;
  territorial: boolean;
  titulo: string;
  temas: string | null;
  estado: string;
  sancion: string | null;
  publicacion: string | null;
  url: string;
};

/** Un registro de un CSV desde `i`; devuelve los campos y dónde empieza el siguiente. */
function registro(csv: string, i: number): { campos: string[]; sigue: number } {
  const campos: string[] = [];
  let campo = '';
  while (i < csv.length) {
    if (csv[i] === '"') {
      for (;;) {
        const fin = csv.indexOf('"', i + 1);
        if (fin < 0) throw new Error('El archivo de SAIJ está cortado.');
        campo += csv.slice(i + 1, fin);
        i = fin + 1;
        if (csv[i] !== '"') break;
        campo += '"';
      }
      continue;
    }
    let fin = i;
    while (fin < csv.length && csv[fin] !== ',' && csv[fin] !== '\n' && csv[fin] !== '"') fin++;
    campo += csv.slice(i, fin);
    i = fin;
    if (csv[i] === '"') continue;
    campos.push(campo.replace(/\r$/, ''));
    campo = '';
    if (csv[i] !== ',') return { campos, sigue: i + 1 };
    i++;
  }
  campos.push(campo);
  return { campos, sigue: i };
}

const COLUMNAS = [
  'provincia_nombre', 'tipo_norma', 'numero_norma', 'estado_vigencia', 'fecha', 'fecha_publicacion',
  'nombre_norma', 'titulo_resumido', 'titulo_sumario', 'informacion_digesto', 'texto_actualizado', 'provincia_id',
];

/**
 * La página de la norma en argentina.gob.ar, que arma su dirección con el
 * identificador de SAIJ al revés (igual que scripts/normas-tdf-desde-argentina.py).
 */
export function paginaProvincial(saij: string, numero: string): string {
  const d = saij.slice(3);
  const reves = (t: string) => [...t].reverse().join('');
  return `https://www.argentina.gob.ar/normativa/provincial/ley-${numero}-123456789-0abc-defg-${reves(d.slice(-3))}-${reves(d.slice(0, 4))}vvorpyel/actualizacion`;
}

/** Las normas de Tierra del Fuego del CSV nacional de SAIJ (28 MB). */
export function leerSaij(csv: string): FilaSaij[] {
  const inicio = csv.charCodeAt(0) === 0xfeff ? 1 : 0;
  const cabeza = registro(csv, inicio).campos;
  if (COLUMNAS.some((c, i) => cabeza[i] !== c)) throw new Error('SAIJ cambió las columnas de su base: hay que revisar el lector.');
  const filas: FilaSaij[] = [];
  // Cada registro empieza con la provincia: así no se recorre letra por letra
  // el resto del país.
  const marca = /\n"?Tierra del Fuego"?,/g;
  let m: RegExpExecArray | null;
  while ((m = marca.exec(csv))) {
    const { campos: c, sigue } = registro(csv, m.index + 1);
    marca.lastIndex = sigue - 1;
    if (c.length !== COLUMNAS.length || c[11] !== '94') continue;
    const saij = c[10].split('/').pop()!.trim();
    if (!/^LP[A-Z]\d{7}$/.test(saij)) continue;
    const fecha = (t: string) => (/^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null);
    filas.push({
      saij_id: saij,
      numero: Number(c[2]) || null,
      tipo: c[1],
      territorial: c[1] === 'Ley' && c[4] < '1992-01-01',
      titulo: oracion((c[7].trim() || c[8].split('.-')[0]).replace(/^poder\s+ejecutivo(\s+provincial)?\s*:\s*/i, '')),
      temas: c[8].replace(/\s+/g, ' ').trim() || null,
      estado: c[3],
      sancion: fecha(c[4]),
      publicacion: fecha(c[5]),
      url: paginaProvincial(saij, c[2]),
    });
  }
  if (filas.length < 1500) throw new Error(`La base de SAIJ trajo solo ${filas.length} normas de Tierra del Fuego: puede estar incompleta.`);
  return filas;
}

const CAMBIA = /modific|exclu|sustit|derog|incorpor|abrog|prórrog|prorrog|suspen/i;

/** Números de leyes provinciales que el título dice modificar. */
export function leyesQueCambia(titulo: string): number[] {
  if (!CAMBIA.test(titulo)) return [];
  const numeros = new Set<number>();
  for (const m of titulo.matchAll(/\bley(?:es)?\s+(nacional(?:es)?\s+)?(?:provincial(?:es)?\s+)?(?:n[°ºro.]*\s*)?(\d{1,2}\.\d{3}|\d{1,5})/gi)) {
    const n = Number(m[2].replace('.', ''));
    // Las provinciales van por el 1600; las nacionales citadas pasan de 10.000.
    if (!m[1] && n > 0 && n < 5000) numeros.add(n);
  }
  return [...numeros];
}

export type EnCatalogo = { saij_id: string; numero: number | null; territorial: boolean; estado: string; norma_id: string | null };

/** Lo que está en SAIJ y no en la app, y lo que cambió de estado. */
export function compararSaij(filas: FilaSaij[], catalogo: EnCatalogo[]): Hallazgo[] {
  const porId = new Map(catalogo.map((c) => [c.saij_id, c]));
  const cargada = new Map(catalogo.filter((c) => !c.territorial && c.norma_id && c.numero).map((c) => [c.numero, c.norma_id!]));
  const hallazgos: Hallazgo[] = [];
  for (const f of filas) {
    const c = porId.get(f.saij_id);
    const nombre = `Ley ${f.territorial ? 'territorial' : 'provincial'} ${f.numero ?? ''}`.trim();
    if (!c) {
      const afecta = leyesQueCambia(`${f.titulo} ${f.temas ?? ''}`).filter((n) => cargada.has(n) && n !== f.numero);
      hallazgos.push({
        clave: `saij:${f.saij_id}`,
        clase: 'ley_tdf',
        titulo: `${nombre} — ${f.titulo}`,
        detalle: afecta.length ? `Puede cambiar ${afecta.map((n) => `la Ley ${n}`).join(' y ')}, que ya tenés en la Biblioteca.` : null,
        fecha: f.publicacion ?? f.sancion,
        url: f.url,
        norma_id: null,
        datos: { fila: f, afecta: afecta.map((n) => cargada.get(n)) },
      });
    } else if (c.estado !== f.estado) {
      // SAIJ lo aclara en el sumario: «Derogada por Art. 19 Ley 1063 (B.O.P. 08/01/2016)».
      const causa = /\b(?:derogada|abrogada|vetada)\s+(?:total\S*\s+)?por\s[^()]{3,80}(?:\([^)]{3,40}\))?/i.exec(f.temas ?? '')?.[0].trim();
      hallazgos.push({
        clave: `saij-estado:${f.saij_id}:${f.estado}`,
        clase: 'estado_tdf',
        titulo: `${nombre} — ${f.titulo}`,
        detalle: `Estaba como «${c.estado}» y ahora SAIJ la informa como «${f.estado}».${causa ? ` ${causa}.` : ''}`,
        fecha: null,
        url: f.url,
        norma_id: c.norma_id,
        datos: { saij_id: f.saij_id, estado: f.estado, antes: c.estado },
      });
    }
  }
  return hallazgos;
}

// --- Texto de una ley provincial (argentina.gob.ar) --------------------------

export type Articulo = { clave: string; numero: string; ubicacion: string | null; texto: string; derogado: boolean };

const ARTICULO = /^\s*(["“”«]?)\s*art[íi]culo\s+(\d+)\s*[°ºª]?\s*[.:\-–][\s.:\-–]*(.*)$/is;
/** Un artículo escrito de otra forma: «Artículo 2 bis», «*Artículo 5», «Nota de Redacción». */
const PARECE_ARTICULO = /^[^\p{L}"“”«]*(art\S*\s*\d|nota de redacci)/iu;
const DIVISION = ['anexo', 'libro', 'parte', 'título', 'capítulo', 'sección'];

/**
 * Los artículos de una ley nueva. Es a propósito más estricto que el script con
 * el que se cargó la base: si la numeración deja cualquier duda, no la carga y
 * dice por qué, para que alguien la revise.
 */
export function leerLey(pagina: string): { articulos: Articulo[]; conAnexo: boolean } {
  const desde = pagina.indexOf('<article');
  const hasta = pagina.indexOf('</article>', desde);
  if (desde < 0 || hasta < 0) throw new Error('la página oficial no trae el texto');
  const todos = [...pagina.slice(desde, hasta).matchAll(/<p(?: class='([^']*)')?>([\s\S]*?)<\/p>/g)]
    .map((m) => ({ clase: m[1] ?? '', texto: limpio(m[2]) }))
    .filter((p) => p.texto && !p.clase.includes('firmantes'));
  // Lo que viene en un anexo (un convenio, una planilla) tiene su propia
  // numeración: se lee en la página oficial.
  const anexo = todos.findIndex((p) => p.clase === 'titulo-anexo' || (p.clase && /^\W*anexo\b/i.test(p.texto)));
  const conAnexo = anexo >= 0;
  const parrafos = conAnexo ? todos.slice(0, anexo) : todos;
  const numeros = parrafos.map((p) => (p.clase === 'texto-articulo' ? ARTICULO.exec(p.texto) : null));
  const articulos: Articulo[] = [];
  const lugar: (string | undefined)[] = [];
  let empezo = false;
  for (let i = 0; i < parrafos.length; i++) {
    const { clase, texto } = parrafos[i];
    if (!clase && !empezo) continue; // la ficha: título, número, fechas y estado
    empezo = true;
    if (clase.startsWith('titulo')) {
      const nivel = DIVISION.findIndex((d) => texto.toLowerCase().startsWith(d));
      if (nivel < 0) throw new Error(`tiene un título que no se reconoce («${texto.slice(0, 40)}»)`);
      lugar.length = nivel;
      lugar[nivel] = texto;
      continue;
    }
    const m = numeros[i];
    const ultimo = articulos.length;
    if (m && !m[1] && Number(m[2]) === ultimo + 1) {
      // El mismo número otra vez más adelante: puede ser el de otra ley transcripta.
      if (numeros.some((o, j) => j > i && o && !o[1] && o[2] === m[2])) throw new Error(`el artículo ${m[2]} aparece dos veces`);
      articulos.push({
        clave: m[2].padStart(3, '0'),
        numero: m[2],
        ubicacion: lugar.filter(Boolean).join(' · ') || null,
        texto: m[3].trim(),
        derogado: false,
      });
      continue;
    }
    if (!m && PARECE_ARTICULO.test(texto)) throw new Error(`no se reconoce «${texto.slice(0, 40)}»`);
    if (m && !m[1]) throw new Error(`después del artículo ${ultimo} viene el ${m[2]}`);
    if (!articulos.length) throw new Error('hay texto antes del primer artículo');
    const a = articulos[ultimo - 1];
    a.texto = a.texto ? `${a.texto}\n${texto}` : texto;
  }
  if (!articulos.length) throw new Error('no se encontraron artículos numerados');
  const vacio = articulos.find((a) => !a.texto);
  if (vacio) throw new Error(`el artículo ${vacio.numero} está vacío`);
  return { articulos, conAnexo };
}

// --- Normas nacionales (Infoleg) ---------------------------------------------

const INFOLEG = 'https://servicios.infoleg.gob.ar/infolegInternet';
export const fichaInfoleg = (id: string) => `${INFOLEG}/verNorma.do?id=${id}`;

/** Identificador de Infoleg que lleva el enlace de una norma nacional cargada. */
export function idInfoleg(url: string | null): string | null {
  return (
    /infoleg\.gob\.ar\/infolegInternet\/anexos\/\d+-\d+\/(\d+)\//.exec(url ?? '')?.[1] ??
    /argentina\.gob\.ar\/normativa\/nacional\/[\w-]*?-(\d+)(?:\/|$)/.exec(url ?? '')?.[1] ??
    null
  );
}

export type NormaInfoleg = { id: string; nombre: string; organismo: string; fecha: string | null; tema: string; detalle: string };

/** Las filas de un listado de Infoleg (resultado de una búsqueda o normas que modifican a otra). */
export function leerListado(html: string): NormaInfoleg[] {
  const filas: NormaInfoleg[] = [];
  for (const tr of html.split(/<tr\b/i).slice(1)) {
    const a = /verNorma\.do[^"]*[?&]id=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)<\/td>/i.exec(tr);
    const fecha = /(\d{1,2}-[a-z]{3}-\d{4})/i.exec(tr);
    if (!a || !fecha) continue;
    const descripcion = tr.slice(tr.indexOf(fecha[1]) + fecha[1].length);
    const tema = /<b>([\s\S]*?)<\/b>/i.exec(descripcion);
    filas.push({
      id: a[1],
      nombre: limpio(a[2]),
      organismo: limpio(a[3]),
      fecha: fechaISO(fecha[1]),
      tema: limpio(tema?.[1] ?? ''),
      detalle: limpio(tema ? descripcion.slice(tema.index + tema[0].length) : descripcion),
    });
  }
  return filas;
}

/** Si la página es un listado de Infoleg y no un error del sitio. */
export const esInfoleg = (html: string) => /InfoLeg\s*-\s*Informaci/i.test(html);

// Infoleg escribe todo en mayúsculas y sin tildes: se deja tal cual, porque al
// pasarlo a minúscula quedarían faltas.
const describir = (n: NormaInfoleg) => [n.tema, n.detalle].filter(Boolean).join('. ');

/** Cambios publicados desde `desde` en una norma que la app ya tiene. */
export function cambiosDe(norma: { id: string | null; infoleg: string; titulo: string }, filas: NormaInfoleg[], desde: string): Hallazgo[] {
  return filas
    .filter((f) => f.fecha && f.fecha >= desde)
    .map((f) => ({
      clave: `infoleg:${norma.infoleg}:${f.id}`,
      clase: 'cambio_nacional' as const,
      titulo: norma.titulo,
      detalle: `${f.nombre} modifica o complementa esta norma: ${describir(f)}`,
      fecha: f.fecha,
      url: fichaInfoleg(f.id),
      norma_id: norma.id,
      datos: { por: f.nombre, infoleg: f.id },
    }));
}

export function leyNacional(n: NormaInfoleg, numero: number): Hallazgo {
  return {
    clave: `ley-nac:${numero}`,
    clase: 'ley_nacional',
    titulo: `Ley ${numero.toLocaleString('es-AR')} — ${n.tema || 'sin título en Infoleg'}`,
    detalle: n.detalle || null,
    fecha: n.fecha,
    url: fichaInfoleg(n.id),
    norma_id: null,
    datos: { numero, infoleg: n.id },
  };
}

// --- Oficina Provincial de Contrataciones ------------------------------------

/** Actos sobre una compra en particular, que no son normas. */
const DE_UN_EXPEDIENTE = /adjudic|expte|exped|-e-\d|cotizaci|llamado|contratacion-direct|prorroga-contrat|redeterminacion-de-precios-/i;

export type MedioOpc = { id: number; date: string; source_url: string; title?: { rendered?: string } };

export function leerOpc(medios: MedioOpc[], cargadas: string[]): Hallazgo[] {
  const conocidas = new Set(cargadas);
  const vistas = new Set<string>();
  const hallazgos: Hallazgo[] = [];
  for (const m of medios) {
    const archivo = decodeURIComponent(m.source_url.split('/').pop() ?? '').toLowerCase();
    if (!archivo.endsWith('.pdf') || !/\bopc\b|o\.p\.c/.test(archivo.replace(/_/g, '-')) || DE_UN_EXPEDIENTE.test(archivo)) continue;
    // «resolucion-opc-n-18-21-pliego…» es la 18/21: si ya está cargada, no es nueva.
    const n = /opc[-.\s_]*(?:n[-.°º\s_]*)?0*(\d{1,3})[-_](?:20)?(\d{2})(?!\d)/.exec(archivo);
    const clave = n ? `opc:${n[1]}-${n[2]}` : `opc-archivo:${m.id}`;
    if (vistas.has(clave) || (n && conocidas.has(`${n[1]}-${n[2]}`))) continue;
    vistas.add(clave);
    const nombre = oracion(archivo.replace(/\.pdf$/, '').replace(/[-_]+/g, ' ').replace(/\bcompressed\b/g, ''));
    hallazgos.push({
      clave,
      clase: 'opc',
      titulo: n ? `Resolución O.P.C. ${n[1]}/${n[2]}` : nombre,
      detalle: `Archivo publicado: «${nombre}».`,
      fecha: m.date.slice(0, 10),
      url: m.source_url,
      norma_id: null,
      datos: { numero: n ? `${n[1]}/${n[2]}` : null },
    });
  }
  return hallazgos;
}

// --- Fallos del Tribunal Superior de Justicia de la Ciudad de Buenos Aires ---

const SECRETARIAS: Record<string, string> = {
  SACAyT: 'Administrativo y tributario', SAL: 'Laboral', SACyC: 'Civil y comercial', SAG: 'Penal',
  SAPPJCyF: 'Penal', SAO: 'Originarios', SAC: 'Consumo', TSN: 'Notariado',
};

/** Una página del buscador. `total` cuenta todos los resultados de la búsqueda. */
export function leerFallosCaba(html: string): { total: number; fallos: Hallazgo[] } {
  const total = /Se encontraron\s*<span[^>]*>(\d+)</.exec(html);
  if (!total) {
    if (/No se encontraron/i.test(html)) return { total: 0, fallos: [] };
    throw new Error('El buscador del Tribunal Superior de CABA no respondió como siempre.');
  }
  const fallos: Hallazgo[] = [];
  const vistos = new Set<string>();
  for (const tr of html.split(/<tr\b/i).slice(1)) {
    const doc = /downloadPDF\('EJE',\s*'(\d+)',\s*'(\d+)',\s*'(\d+)',\s*'(\d{4})'\)/.exec(tr);
    if (!doc) continue;
    const celdas = [...tr.matchAll(/<td[^>]*class="resultadoFila(?:Impar|Par)"[^>]*>([\s\S]*?)<\/td>/g)].map((c) => limpio(c[1]));
    const [expediente, caratula, secretaria, fecha] = celdas;
    const [, expte, incidente, movimiento, anio] = doc;
    const clave = `caba:${expte}-${incidente}-${movimiento}`;
    if (!caratula || vistos.has(clave)) continue;
    vistos.add(clave);
    fallos.push({
      clave,
      clase: 'fallo',
      titulo: caratula,
      detalle: `Tribunal Superior de Justicia de CABA · ${SECRETARIAS[secretaria] ?? secretaria} · expte. ${expediente}`,
      fecha: fechaISO(fecha ?? ''),
      url: `https://www.tsjbaires.gov.ar/components/com_expedientes/expedientes_download_EJE.php?expediente=${expte}&anio=${anio}&incidente=${incidente}&movimiento=${movimiento}`,
      norma_id: null,
      datos: { tribunal: 'TSJ CABA', materia: SECRETARIAS[secretaria] ?? secretaria },
    });
  }
  return { total: Number(total[1]), fallos };
}
