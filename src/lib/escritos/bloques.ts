// Armado de un escrito por bloques, sin IA: cada bloque es un texto fijo con
// lugares para los datos del caso. De acá salen los renglones para la pantalla,
// con cada dato, faltante y norma identificado, y el texto plano para Word y PDF.
//
// En las plantillas:
//   {{clave}}        un dato del caso ({{^clave}} lo pone con mayúscula inicial)
//   [[norma|texto]]  la cita de una norma, que se puede abrir

import { formatoCorto, leerFecha } from '../fechas';
import { soloMatricula } from '../matricula';

export type Parte =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'dato'; texto: string }
  /** Falta el dato: `clave` dice qué campo hay que completar. */
  | { tipo: 'falta'; texto: string; clave: string }
  | { tipo: 'norma'; texto: string; norma: string };

export type Renglon = {
  clase: 'titulo' | 'subtitulo' | 'parrafo' | 'item';
  partes: Parte[];
  /** De qué bloque salió, para poder señalarlo. */
  bloque?: string;
};

/** El valor de una clave, o cuál es el campo que falta completar para tenerlo. */
export type Dato = { valor: string } | { falta: string; etiqueta: string };

const LUGAR = /\{\{(\^?)([a-z_\d]+)\}\}|\[\[([^|\]]+)\|([^\]]+)\]\]/g;

const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function componer(plantilla: string, dato: (clave: string) => Dato): Parte[] {
  const partes: Parte[] = [];
  let desde = 0;
  const texto = (t: string) => {
    const anterior = partes.at(-1);
    // Si el dato ya termina en punto, no se repite el de la plantilla.
    const limpio = anterior?.tipo === 'dato' && anterior.texto.endsWith('.') && t.startsWith('.') ? t.slice(1) : t;
    if (limpio) partes.push({ tipo: 'texto', texto: limpio });
  };
  for (const m of plantilla.matchAll(LUGAR)) {
    texto(plantilla.slice(desde, m.index));
    desde = m.index + m[0].length;
    if (m[3]) {
      partes.push({ tipo: 'norma', norma: m[3], texto: m[4] });
      continue;
    }
    const d = dato(m[2]);
    if ('falta' in d) {
      partes.push({ tipo: 'falta', clave: d.falta, texto: `[completar: ${d.etiqueta}]` });
      continue;
    }
    let valor = m[1] ? conMayuscula(d.valor) : d.valor;
    const anterior = partes.at(-1);
    // Si el dato empieza con la palabra que ya está escrita («desde desde marzo»), va una sola vez.
    const ultima = anterior?.tipo === 'texto' ? anterior.texto.match(/(?:^|\s)([a-záéíóúñ]+) $/)?.[1] : undefined;
    if (ultima && valor.toLowerCase().startsWith(`${ultima} `)) valor = valor.slice(ultima.length).trimStart();
    // «de el niño» se escribe «del niño», y «a el empleador», «al empleador».
    if (anterior?.tipo === 'texto' && /(^|\s)(de|a) $/i.test(anterior.texto) && valor.startsWith('el ')) {
      anterior.texto = `${anterior.texto.slice(0, -1)}l `;
      valor = valor.slice(3);
    }
    partes.push({ tipo: 'dato', texto: valor });
  }
  texto(plantilla.slice(desde));
  return partes;
}

export const textoDe = (r: Renglon) => r.partes.map((p) => p.texto).join('');

/** El cuerpo como texto plano, con un renglón en blanco antes de cada título. */
export function textoPlano(renglones: Renglon[]): string {
  return renglones.map((r, i) => (i > 0 && r.clase === 'titulo' ? '\n' : '') + textoDe(r)).join('\n');
}

/** Los campos que faltan, en el orden en que aparecen y sin repetir. */
export function camposQueFaltan(renglones: Renglon[]): string[] {
  return [...new Set(renglones.flatMap((r) => r.partes.flatMap((p) => (p.tipo === 'falta' ? [p.clave] : []))))];
}

const MONTO = /^\$?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

/** «220.000», «$ 220000» o «220000,50» en pesos; null si no es un monto. */
export function leerMonto(texto: string): number | null {
  const m = texto.trim().match(MONTO);
  return m ? Number(`${m[1].replace(/\./g, '')}.${m[2] ?? 0}`) : null;
}

/** «$ 220.000». Lo que no es un monto (p. ej. «30% de sus ingresos») queda como está. */
export function escribirMonto(texto: string | number): string {
  const n = typeof texto === 'number' ? texto : leerMonto(texto);
  if (n === null) return String(texto).trim();
  const [entero, centavos] = n.toFixed(2).split('.');
  return `$ ${entero.replace(/\B(?=(\d{3})+$)/g, '.')}${centavos === '00' ? '' : `,${centavos}`}`;
}

// --- Lo que comparten los escritos por bloques -------------------------------------

export type Valores = Record<string, string>;
export type Seleccion = Record<string, boolean>;

const CCYC = 'Código Civil y Comercial';

export type NormaCitada = {
  nombre: string;
  /** Dónde está en la Biblioteca: el artículo del Código o el de la ley provincial. */
  ccyc?: number;
  ley?: { norma: string; articulo: string };
};

export const delCodigo = (articulo: number, inciso = ''): NormaCitada => ({ nombre: `${CCYC}, art. ${articulo}${inciso}`, ccyc: articulo });
export const deLaLey = (ley: number, articulo: number, detalle = ''): NormaCitada => ({
  nombre: `Ley provincial ${ley}, art. ${articulo}${detalle}`,
  ley: { norma: `ley-tdf-${ley}`, articulo: `ley-tdf-${ley}-${String(articulo).padStart(3, '0')}` },
});

export type CampoEscrito = {
  clave: string;
  /** El tema bajo el que se pide; los de un bloque llevan su id. */
  grupo: string;
  etiqueta: string;
  /** Cómo se marca en el texto si falta; sin esto, con la etiqueta. */
  marca?: string;
  ayuda?: string;
  largo?: boolean;
  fecha?: boolean;
  opciones?: string[];
  /** Una planilla de cuotas por mes, que se guarda como la escribe `liquidacion.ts`. */
  planilla?: boolean;
};

export type Bloque = {
  id: string;
  titulo: string;
  exige: string;
  prueba: string;
  cuandoNo: string;
  fallos: { id: string; cita: string; dice: string }[];
  /** Por qué se propone, con lo que ya se sabe del caso. */
  porque: (v: Valores, hoy: string) => string;
  /** Lo que se pierde si se saca. */
  siFalta?: string;
};

export type Grupo = { id: string; titulo: string };
export type AvisoEscrito = { grupo: string; texto: string };
export type Armado = { sumilla: string; renglones: Renglon[]; cuerpo: string; faltan: string[] };

/** Todo lo que la pantalla necesita para armar un escrito por bloques. */
export type EscritoPorBloques = {
  /** Con qué identificador se guarda. */
  modelo: string;
  titulo: string;
  /** El título con que queda guardado y el nombre del archivo. */
  nombre: string;
  detalle: string;
  /** Qué partes no se eligen. */
  siempre: string;
  /** Se presenta en un expediente que ya existe: toma de ahí la carátula y el número. */
  enExpediente?: boolean;
  /** Queda guardada con cada escrito, para saber con qué textos se armó. */
  version: string;
  /** En false, la pantalla avisa que los textos son un borrador. */
  validado: boolean;
  normas: Record<string, NormaCitada>;
  campos: CampoEscrito[];
  /** Lo que viene contestado al empezar. */
  inicial?: Valores;
  bloques: Bloque[];
  /** Los que se marcan en la hoja aunque se saquen, porque su parte queda con otro texto. */
  siempreEnLaHoja?: string[];
  campoVisible: (c: CampoEscrito, v: Valores) => boolean;
  grupos: (s: Seleccion, v: Valores) => Grupo[];
  /** Los modelos del mismo caso cuyos datos se cargan solos en este: se usa el último que se guardó. */
  tomaDatosDe?: string[];
  /** Adapta esos datos cuando el otro escrito los pide de otra manera. */
  adaptar?: (otro: Valores) => Valores;
  /** Al elegir un bloque se sacan los que no pueden ir con él. */
  excluye?: Record<string, string[]>;
  /** Los grupos que se pueden dejar vacíos. */
  opcionales: string[];
  /** Lo que conviene incluir; `elegidos` es lo que el abogado ya marcó o sacó. */
  propuesta: (v: Valores, hoy: string, elegidos: Seleccion) => Seleccion;
  armar: (v: Valores, s: Seleccion) => Armado;
  avisos: (v: Valores, s: Seleccion, hoy: string) => AvisoEscrito[];
};

export function guardarSeleccion(bloques: Bloque[], s: Seleccion): string {
  return bloques.filter((b) => s[b.id]).map((b) => b.id).join(',');
}

export function leerSeleccion(bloques: Bloque[], texto: string | undefined): Seleccion | null {
  if (texto === undefined) return null;
  const ids = texto.split(',');
  return Object.fromEntries(bloques.map((b) => [b.id, ids.includes(b.id)]));
}

export const limpio = (v: Valores, clave: string) => (v[clave] ?? '').trim();

/** Un renglón por testigo, sin el «; y» ni el punto con que se separan en una lista. */
export const testigosDe = (v: Valores) => limpio(v, 'testigos').split('\n').map((t) => t.trim().replace(/(?:\s*[.;,]+(?:\s*y)?[.;,\s]*)$/, '').replace(/^[;,\s]*(?:y\s+)?/, '')).filter(Boolean);

/** «los comprobantes» → «comprobantes», para la lista de prueba documental. */
const sinArticulo = (t: string) => t.replace(/^(el|la|los|las|un|una|unos|unas) /i, '').replace(/[.;,]$/, '');

export const listaDeDocumentos = (documentos: string[]) => [...new Set(documentos.filter(Boolean).map(sinArticulo))].join('; ');

/** Datos que se arman con otro campo: si ese falta, lo que se pide es ese. */
export type Derivados = Record<string, { de: string; armar: (valor: string, v: Valores) => string }>;

/** La forma que concuerda con «el hijo», «la hija», «los hijos» o «las hijas». */
export const segunHijos = (uno: string, varios: string) => ({ de: 'hijos_como', armar: (c: string) => (/^l[oa]s /.test(c) ? varios : uno) });

/** Lee los datos del caso para las plantillas de un escrito. */
export function lector(
  v: Valores,
  { campos, montos, derivados, calculados = {} }: {
    campos: Map<string, CampoEscrito>;
    montos: Set<string>;
    derivados: Derivados;
    calculados?: Record<string, (v: Valores) => Dato>;
  },
): (clave: string) => Dato {
  return (clave) => {
    if (calculados[clave]) return calculados[clave](v);
    const derivado = derivados[clave];
    const origen = derivado?.de ?? clave;
    const valor = limpio(v, origen);
    const campo = campos.get(origen);
    if (!campo) throw new Error(`La plantilla usa un dato sin declarar: ${clave}`);
    // Una fecha mal escrita no entra en el escrito.
    if (!valor || (campo.fecha && !leerFecha(valor))) return { falta: origen, etiqueta: campo.marca ?? campo.etiqueta };
    if (derivado) return { valor: derivado.armar(valor, v) };
    if (clave.startsWith('matricula')) return { valor: soloMatricula(valor) };
    if (campo.fecha) return { valor: formatoCorto(leerFecha(valor)) };
    return { valor: montos.has(clave) ? escribirMonto(valor) : valor };
  };
}

/** Las fechas que no se entienden, con su campo. */
export function avisosDeFechas(campos: CampoEscrito[], v: Valores): AvisoEscrito[] {
  return campos
    .filter((c) => c.fecha && limpio(v, c.clave) && !leerFecha(v[c.clave]))
    .map((c) => ({ grupo: c.grupo, texto: `${c.etiqueta}: la fecha no es válida. Usá dd/mm/aaaa.` }));
}

/** Los años cumplidos en `en`; las dos fechas en ISO. */
export function edadEn(nacimiento: string, en: string): number {
  return Number(en.slice(0, 4)) - Number(nacimiento.slice(0, 4)) - (en.slice(5) < nacimiento.slice(5) ? 1 : 0);
}

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** Los renglones de un escrito, con los títulos numerados a medida que se agregan. */
export function hoja(dato: (clave: string) => Dato) {
  const renglones: Renglon[] = [];
  let seccion = 0;
  const poner = (clase: Renglon['clase'], texto: string, bloque?: string) => {
    renglones.push({ clase, partes: componer(texto, dato), ...(bloque ? { bloque } : {}) });
  };
  return {
    renglones,
    poner,
    titulo: (t: string, bloque?: string) => poner('titulo', `${ROMANOS[seccion++]}. ${t}`, bloque),
    lista: (textos: string[]) => textos.forEach((t, i) => poner('item', `${i + 1}. ${t}`)),
  };
}

// --- Quién se presenta: el cliente con patrocinio, o su apoderado --------------------

export const CON_PATROCINIO = 'Con patrocinio';
export const APODERADO = 'Como apoderado';
/** En un expediente que ya existe, el poder puede estar presentado. */
export const PODER_PRESENTADO = 'Como apoderado, con el poder ya presentado';

export const NORMA_DEL_PODER = { l147_65: deLaLey(147, 65) };

export const DOMICILIO_ELECTRONICO: CampoEscrito = {
  clave: 'domicilio_electronico',
  grupo: 'partes',
  etiqueta: 'Domicilio electrónico (opcional)',
  ayuda: 'Se completa solo si lo cargaste en Cuenta.',
};

export const camposDelLetrado = ({ enExpediente = false } = {}): CampoEscrito[] => [
  {
    clave: 'presentacion',
    grupo: 'partes',
    etiqueta: 'Cómo te presentás',
    ayuda: 'Con patrocinio firman los dos. Como apoderado firmás vos, en nombre de tu cliente.',
    opciones: enExpediente ? [CON_PATROCINIO, APODERADO, PODER_PRESENTADO] : [CON_PATROCINIO, APODERADO],
  },
  { clave: 'letrado', grupo: 'partes', etiqueta: 'Abogado o abogada' },
  { clave: 'matricula', grupo: 'partes', etiqueta: 'Matrícula' },
  { clave: 'domicilio', grupo: 'partes', etiqueta: 'Domicilio constituido' },
  DOMICILIO_ELECTRONICO,
];

/** Sin respuesta, se entiende que va con patrocinio. */
export const esApoderado = (v: Valores) => v.presentacion === APODERADO || v.presentacion === PODER_PRESENTADO;

export const elPoderComoTexto = (v: Valores) => (v.presentacion === APODERADO ? 'el poder que se acompaña' : 'el poder ya presentado');

/** Cómo se acredita la personería, si no se escribió otra cosa. */
export const personeria = (v: Valores) => `Acredito la personería invocada con ${elPoderComoTexto(v)}.`;

/**
 * Cómo arranca un escrito nuevo: igual que el último del mismo expediente o, si
 * no hay, que el último del mismo cliente. Van del más nuevo al más viejo.
 */
export function presentacionSugerida(
  anteriores: { expediente_id: string | null; presentado_el: string | null; presentacion: string | null }[],
  expedienteId: string | null,
): string {
  const con = anteriores.filter((e) => e.presentacion);
  const suyos = expedienteId ? con.filter((e) => e.expediente_id === expedienteId) : [];
  const ultimo = suyos[0] ?? con[0];
  if (!ultimo || ultimo.presentacion === CON_PATROCINIO) return CON_PATROCINIO;
  // El poder se acompaña una vez en cada expediente.
  const yaPresentado = suyos.some((e) => e.presentacion === PODER_PRESENTADO || (e.presentacion === APODERADO && e.presentado_el));
  return yaPresentado ? PODER_PRESENTADO : APODERADO;
}

/** El poder, para la prueba documental, si se acompaña con el escrito. */
export const elPoder = (v: Valores) => (v.presentacion === APODERADO ? ['poder'] : []);

export const domicilios = (v: Valores, constituido = 'domicilio', electronico = 'domicilio_electronico') =>
  `domicilio constituido en {{${constituido}}}${limpio(v, electronico) ? ` y domicilio electrónico en {{${electronico}}}` : ''}`;

export function encabezado(v: Valores): string {
  const cliente = '{{cliente}}, DNI {{documento}}, con domicilio real en {{domicilio_real}}';
  if (!esApoderado(v)) return `${cliente}, con el patrocinio de {{letrado}} (matrícula {{matricula}}) y ${domicilios(v)}, se presenta y dice:`;
  return `{{letrado}} (matrícula {{matricula}}), con ${domicilios(v)}, se presenta en representación de ${cliente}, según ${elPoderComoTexto(v)} ([[l147_65|art. 65 de la Ley 147]]), y dice:`;
}

/** «Pide» → «En nombre de …, pide», para que se entienda quién demanda cuando firma el apoderado. */
export const enNombre = (v: Valores, verbo: string) => (esApoderado(v) ? `En nombre de {{cliente}}, ${verbo.toLowerCase()}` : verbo);

// --- Informes y testigos: los mismos campos en todos los que ofrecen prueba ---------

export const CAMPOS_PRUEBA: CampoEscrito[] = [
  { clave: 'oficio_a', grupo: 'prueba', etiqueta: 'A quién se piden informes (opcional)', ayuda: 'Ej.: la escuela, el Registro de la Propiedad o un empleador' },
  { clave: 'oficio_sobre', grupo: 'prueba', etiqueta: 'Qué tienen que informar', marca: 'qué se pide informar', ayuda: 'Ej.: los ingresos de la otra parte' },
  { clave: 'testigos', grupo: 'prueba', etiqueta: 'Testigos (opcional)', ayuda: 'Nombre y domicilio, uno por renglón', largo: true },
  { clave: 'testigos_sobre', grupo: 'prueba', etiqueta: 'Sobre qué declaran', marca: 'sobre qué declaran' },
];

/** Si junto al destinatario ya se escribió «para que remita…», no se repite. */
export const diceParaQue = (v: Valores) => /\bpara que\b/i.test(limpio(v, 'oficio_a'));
export const pedidoDeInformes = (v: Valores, sobre = '{{oficio_sobre}}') => `Informativa: se libre oficio a {{oficio_a}}${diceParaQue(v) ? '' : ` para que informe ${sobre}`}.`;

export function pruebaVisible(clave: string, v: Valores): boolean {
  if (clave === 'oficio_sobre') return !!limpio(v, 'oficio_a') && !diceParaQue(v);
  if (clave === 'testigos_sobre') return !!limpio(v, 'testigos');
  return true;
}

export function pruebaOfrecida(v: Valores, documentos: string[]): string[] {
  const testigos = testigosDe(v);
  return [
    `Documental: ${listaDeDocumentos([...elPoder(v), ...documentos])}.`,
    ...(limpio(v, 'oficio_a') ? [pedidoDeInformes(v)] : []),
    ...(testigos.length ? [`Testimonial: ${testigos.join('; ')}, para que ${testigos.length > 1 ? 'declaren' : 'declare'} sobre {{testigos_sobre}}.`] : []),
  ];
}
