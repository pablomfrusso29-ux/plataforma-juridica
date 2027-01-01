// Completa las marcas «[completar: …]» de un escrito con lo que ya está
// cargado en la app: la ficha del cliente, el expediente y los datos del
// abogado. Se hace en el dispositivo: esos datos no se mandan a la IA. Ante la
// duda, la marca queda: es peor un dato puesto donde no va que uno por completar.
import { leerNumero, pesos } from '../liquidacion';
import { soloMatricula } from '../matricula';
import { MARCA_FALTA } from '../redaccion';

export type DatoDelEscrito =
  | 'cliente'
  | 'documento'
  | 'domicilio_real'
  | 'numero'
  | 'caratula'
  | 'juzgado'
  | 'organismo'
  | 'rol_cliente'
  | 'letrado'
  | 'matricula'
  | 'domicilio_constituido'
  | 'domicilio_electronico';

export type DatosDelEscrito = Partial<Record<DatoDelEscrito, string | null>>;

/** Dónde se carga cada dato, para poder ir a completarlo. */
export const DONDE_SE_CARGA: Record<DatoDelEscrito, 'cliente' | 'expediente' | 'cuenta'> = {
  cliente: 'cliente',
  documento: 'cliente',
  domicilio_real: 'cliente',
  numero: 'expediente',
  caratula: 'expediente',
  juzgado: 'expediente',
  organismo: 'expediente',
  rol_cliente: 'expediente',
  letrado: 'cuenta',
  matricula: 'cuenta',
  domicilio_constituido: 'cuenta',
  domicilio_electronico: 'cuenta',
};

export const NOMBRE_DATO: Record<DatoDelEscrito, string> = {
  cliente: 'nombre del cliente',
  documento: 'DNI o CUIT del cliente',
  domicilio_real: 'domicilio del cliente',
  numero: 'número de expediente',
  caratula: 'carátula',
  juzgado: 'juzgado',
  organismo: 'juzgado u organismo',
  rol_cliente: 'rol del cliente',
  letrado: 'tu nombre',
  matricula: 'tu matrícula',
  domicilio_constituido: 'tu domicilio constituido',
  domicilio_electronico: 'tu domicilio electrónico',
};

const limpio = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.$/, '');

/** Datos de otra persona, o de algo que la app no guarda. */
const DE_OTRO =
  /represent|apoderad|poder\b|contrapart|contrari|demandad|denunciad|deudor|empleador|vendedor|proveedor|organismo que|organo|autoridad|funcionari|agente|testigo|tercer|destinatari|perit|escriban|juez|firmante|conyuge|hijo|socio|gerente|cargo|contacto|autorizad|sumario|resolucion|disposicion|decreto|acto|contrato|factura|poliza|inmueble|local/;

const REGLAS: [RegExp, DatoDelEscrito][] = [
  [/^(domicilio|correo|casillero) (electronico|judicial electronico)( constituido)?( del (letrado|abogado))?$/, 'domicilio_electronico'],
  [/^domicilio (constituido|procesal|legal constituido)( del (letrado|abogado|estudio))?( en .*)?$/, 'domicilio_constituido'],
  [/^domicilio (real|legal|social|del cliente|de la clienta|de la empresa)( (real|legal|del cliente|de la clienta|de la empresa))?$/, 'domicilio_real'],
  [/^(numero|n°|nº|nro)( del?)? (expediente|actuaciones)( administrativo| judicial)?$|^expediente (numero|n°|nº|nro)$/, 'numero'],
  [/^caratula( del expediente)?( completa)?$/, 'caratula'],
  [/^(nombre del )?(juzgado|tribunal)( interviniente)?$/, 'juzgado'],
  [/^juzgado u organismo$/, 'organismo'],
  [/^caracter del cliente$/, 'rol_cliente'],
  [/^(numero de )?matricula( profesional)?( del (letrado|abogado)| de la (letrada|abogada))?$/, 'matricula'],
  [/^(nombre( y apellido| completo)? (del?|de la) )?(letrado|letrada|abogado|abogada|letrado\/a|abogado\/a)( patrocinante| apoderado)?$/, 'letrado'],
  [/^(numero de )?(dni|cuit|cuil|documento)( o (dni|cuit|cuil))?( (del|de la) (cliente|clienta|empresa|recurrente|presentante))?$/, 'documento'],
  [/^(nombre|nombre completo|nombre y apellido|razon social|denominacion)( (o|y) razon social)? (del|de la) (cliente|clienta|empresa|recurrente|presentante)$|^cliente( \(nombre completo\))?$|^razon social$/, 'cliente'],
];

/** Qué dato pide la marca; null si no se reconoce con seguridad. */
export function datoQuePide(etiqueta: string, antes = ''): DatoDelEscrito | null {
  const e = limpio(etiqueta);
  if (e === 'domicilio' && /constituid[oa] en\s*$/.test(limpio(antes) + ' ')) return 'domicilio_constituido';
  const regla = REGLAS.find(([r]) => r.test(e));
  if (!regla) return null;
  // «letrado apoderado» es el propio abogado; el resto de las menciones son de otro.
  return regla[1] !== 'letrado' && DE_OTRO.test(e) ? null : regla[1];
}

/**
 * Con qué nombre llama el escrito al cliente. En una demanda, el actor es quien
 * la presenta; el telegrama laboral lo manda siempre el trabajador (Ley 23.789).
 * En lo demás puede ser la otra parte, y la marca queda.
 */
export function comoLlamaAlCliente(escrito: { tipo: string; titulo: string }): RegExp | null {
  if (escrito.tipo === 'demanda') return /\b(del actor|de la actora|de la parte actora)\b/;
  if (escrito.tipo === 'carta-documento' && /^telegrama laboral\b/.test(limpio(escrito.titulo))) return /\b(del trabajador|de la trabajadora|del remitente)\b/;
  return null;
}

const DUENIO = / (?:del?|de la) (cliente|clienta|empresa|letrado|letrada|abogado|abogada)(?: patrocinante| apoderado)?$/;

/** «nombre, DNI y domicilio real del cliente»: los datos de una marca que pide varios, o null si alguno no se reconoce. */
export function datosQuePide(etiqueta: string): DatoDelEscrito[] | null {
  const e = limpio(etiqueta);
  const quien = DUENIO.exec(e)?.[1];
  const partes = e.replace(DUENIO, '').split(/, | y /);
  if (!quien || partes.length < 2) return null;
  const de = /letrad|abogad/.test(quien) ? 'del letrado' : 'del cliente';
  const datos = partes.map((x) => datoQuePide(`${x} ${de}`) ?? datoQuePide(x));
  return datos.every((d) => d !== null) ? datos : null;
}

const CON_SU_NOMBRE: Partial<Record<DatoDelEscrito, (v: string) => string>> = {
  documento: (v) => (v.replace(/\D/g, '').length === 11 ? `CUIT ${v}` : `DNI ${v}`),
  domicilio_real: (v) => `con domicilio real en ${v}`,
  domicilio_constituido: (v) => `con domicilio constituido en ${v}`,
  domicilio_electronico: (v) => `domicilio electrónico ${v}`,
  matricula: (v) => `matrícula ${soloMatricula(v)}`,
};

/** Un DNI no va donde piden el CUIT, ni al revés. */
function documentoPara(etiqueta: string, documento: string): string | null {
  const digitos = documento.replace(/\D/g, '').length;
  const e = limpio(etiqueta);
  if (/cui[tl]/.test(e) && !/dni/.test(e)) return digitos === 11 ? documento : null;
  if (/dni/.test(e) && !/cui[tl]/.test(e)) return digitos === 7 || digitos === 8 ? documento : null;
  return documento;
}

export type Completado = {
  texto: string;
  /** Cuántas marcas se completaron. */
  completadas: number;
  /** Datos que el texto pide, la app podría completar y no están cargados. */
  sinCargar: DatoDelEscrito[];
};

/**
 * «domicilio de la vivienda familiar» puede ser el del cliente o no: si sigue ahí
 * lo sabe el abogado. El de la ficha se le ofrece ya escrito, y lo confirma.
 */
export function propuestaPara(pendiente: string, datos: DatosDelEscrito): string {
  const esLaCasa = /^(domicilio|direccion|ubicacion) (completa )?(de la (vivienda|casa)|del (hogar|inmueble))( familiar| convivencial| que (fue|es) sede de la union( convivencial)?)?$/.test(limpio(pendiente));
  return (esLaCasa && datos.domicilio_real?.trim()) || '';
}

/** «[completar: fecha]» → «fecha». */
export const contenido = (marca: string) => marca.replace(/^\[completar:\s*|\]$/gi, '').trim();

export function completarDatos(texto: string, datos: DatosDelEscrito, alCliente: RegExp | null = null): Completado {
  let completadas = 0;
  const sinCargar = new Set<DatoDelEscrito>();
  const salida = texto.replace(MARCA_FALTA, (marca, desde: number) => {
    const original = contenido(marca);
    const etiqueta = alCliente ? limpio(original).replace(alCliente, 'del cliente') : original;
    const dato = datoQuePide(etiqueta, texto.slice(Math.max(0, desde - 60), desde));
    const varios = dato ? null : datosQuePide(etiqueta);
    if (varios) {
      const vacios = varios.filter((d) => !datos[d]?.trim());
      vacios.forEach((d) => sinCargar.add(d));
      if (vacios.length) return marca;
      completadas++;
      return varios.map((d) => (CON_SU_NOMBRE[d] ?? String)(datos[d]!.trim())).join(', ');
    }
    if (!dato) return marca;
    const cargado = datos[dato]?.trim();
    const yaLaNombra = /(matr[ií]cula|mat\.)\s*$/i.test(texto.slice(Math.max(0, desde - 20), desde));
    const valor =
      cargado && dato === 'documento' ? documentoPara(etiqueta, cargado) : cargado && dato === 'matricula' && yaLaNombra ? soloMatricula(cargado) : cargado;
    if (!valor) {
      sinCargar.add(dato);
      return marca;
    }
    completadas++;
    return valor;
  });
  return { texto: salida, completadas, sinCargar: [...sinCargar] };
}

/** Lo que piden las marcas que quedan, sin repetir. */
export function pendientesDelTexto(texto: string): string[] {
  return [...new Set([...texto.matchAll(MARCA_FALTA)].map((m) => contenido(m[0])))];
}

/** Las plantillas viejas marcan con «[plazo]»: se pasan a «[completar: plazo]». */
export function conMarcas(texto: string): string {
  return texto.replace(/\[(?!completar:)([^[\]]+)\]/gi, '[completar: $1]');
}

// --- Lo que el abogado escribe en «Faltan datos» ---------------------------------

const PIDE_PLATA = /\b(monto|importe|suma|cuota|ingresos?|sueldo|salario|remuneracion|honorarios|precio|valor|capital|canon)\b/;
const PIDE_OTRA_COSA = /\b(fechas?|cantidad|numero|porcentaje|meses|plazo)\b/;
const PIDE_DOCUMENTO = /\b(dni|documento)\b/;
const SIGLA = /^(DNI|CUIT|CUIL|SA|SRL|SAS|SH|SE|UTE)$/;
const MAYUSCULA = 'A-ZÁÉÍÓÚÑÜ';

const enPesos = (n: number, antes: string) => (/\$\s*$/.test(antes) ? pesos(n).replace(/^\$\s*/, '') : pesos(n));

function comoPlata(valor: string, antes: string): string {
  const solo = leerNumero(valor);
  if (solo !== null && solo >= 1000) return enPesos(solo, antes);
  // «2500000 por mes»: desde cinco cifras no puede ser un año.
  return valor.replace(/(\$\s*)?(?<![\d.,/-])\d{5,}(?![\d/-]|[.,]\d)/g, (m, _signo, lugar: number) => enPesos(Number(m.replace(/\D/g, '')), antes + valor.slice(0, lugar)));
}

/** «IVÁN Ejemplo» → «Iván Ejemplo». Un nombre todo en mayúsculas se respeta. */
function nombreParejo(valor: string): string {
  const nombre = /^[^\d,]*/.exec(valor)![0];
  const palabras = nombre.split(/\s+/).filter((x) => x.length > 2 && !SIGLA.test(x));
  const gritada = (x: string) => x === x.toUpperCase();
  if (!palabras.some(gritada) || !palabras.some((x) => !gritada(x) && x !== x.toLowerCase())) return valor;
  const parejo = nombre.replace(new RegExp(`(?<![${MAYUSCULA}a-záéíóúñü.])[${MAYUSCULA}]{3,}(?![${MAYUSCULA}a-záéíóúñü.])`, 'g'), (x) => (SIGLA.test(x) ? x : x[0] + x.slice(1).toLowerCase()));
  return parejo + valor.slice(nombre.length);
}

/** «Roles Ejemplo y 20000000» → «Roles Ejemplo, DNI 20000000». */
function conDni(valor: string, antes: string): string {
  const solo = /^(\d{7,8}|\d{1,2}\.\d{3}\.\d{3})$/;
  if (solo.test(valor)) return /\b(DNI|D\.N\.I\.|documento)( (N\.?[º°]|número))?:?\s*$/i.test(antes) ? valor : `DNI ${valor}`;
  return valor.replace(/([^\s,])(?:\s*,|\s+y|\s+-)?\s+(?<!\b(?:DNI|D\.N\.I\.|documento|N\.?[º°]|número)\s*)(\d{7,8}|\d{1,2}\.\d{3}\.\d{3})(?![\d.]*\d)/gi, '$1, DNI $2');
}

/** Si el texto sigue con «, de la ciudad de Ushuaia», el domicilio no la repite. */
function sinRepetirLugar(valor: string, despues: string): string {
  const lugar = new RegExp(`^,?\\s*(?:(?:de|en)\\s+)?(?:la\\s+)?(?:(?:ciudad|localidad)\\s+de\\s+)?([${MAYUSCULA}][\\wáéíóúñü]+(?:\\s[${MAYUSCULA}][\\wáéíóúñü]+)*)`).exec(despues)?.[1];
  if (!lugar) return valor;
  return valor.replace(new RegExp(`(?:\\s*,|\\s+de|\\s+en)\\s*(?:la\\s+)?(?:ciudad\\s+de\\s+)?${lugar}\\.?$`, 'i'), '') || valor;
}

/** El valor que escribió el abogado, como va en ese lugar del escrito. */
function comoVa(etiqueta: string, valor: string, antes: string, despues: string): string {
  const e = limpio(etiqueta);
  let v = valor.trim();
  // «Señor/a Juez/a de Familia [juzgado]»: si ya lo dice el renglón, no se repite.
  if (/juzgado|tribunal|juez/.test(e)) {
    const renglon = limpio(antes.slice(antes.lastIndexOf('\n') + 1)).replace(/\W+/g, ' ');
    const palabras = limpio(v).replace(/juzgado/g, 'juez').split(/\W+/).filter((x) => x.length > 2 || /\d/.test(x));
    if (palabras.length && palabras.every((x) => renglon.split(' ').includes(x))) return '';
  }
  if (PIDE_PLATA.test(e) && !PIDE_OTRA_COSA.test(e)) v = comoPlata(v, antes);
  if (/nombre|apellido/.test(e)) v = nombreParejo(v);
  if (PIDE_DOCUMENTO.test(e)) v = conDni(v, antes);
  if (/domicilio/.test(e)) v = sinRepetirLugar(v, despues);
  if (/fecha|desde|inicio/.test(e)) v = v.replace(/(?<!\d)0([1-9] de [a-z])/gi, '$1');
  return v;
}

const MASCULINOS = /^(poder|ministerio|gobierno|municipio|banco|hospital|instituto|colegio|consejo|tribunal|juzgado|registro|sanatorio|sindicato|centro|jardin|club|ente|estado)\b/;
const FEMENINOS = /^(municipalidad|secretaria|direccion|escuela|universidad|empresa|clinica|cooperativa|legislatura|obra social|policia|fundacion|asociacion|agencia|comuna|camara)\b/;
const DIA = new RegExp(`^\\d{1,2}[°º]? de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\\b`);

/** El artículo que pide la frase: «desde [fecha]» → «el », «en [empleador]» → «el » o «la ». */
function articuloPara(antes: string, valor: string): '' | 'el ' | 'la ' {
  const v = limpio(valor);
  if (/\b(desde|hasta|a partir de|entre)\s+$/i.test(antes)) return DIA.test(v) ? 'el ' : '';
  // «a Banco de…» sí; «su empleador era Banco…» queda como lo escribió.
  if (!/(?<![\wáéíóúñ])(en|a|de|para|por|con|ante)\s+$/i.test(antes)) return '';
  return MASCULINOS.test(v) ? 'el ' : FEMENINOS.test(v) ? 'la ' : '';
}

/** Completa un dato pendiente en todos los lugares donde está marcado, con la forma que pide cada uno. */
export function ponerDato(texto: string, pendiente: string, valor: string): string {
  let salida = '';
  let hasta = 0;
  for (const m of texto.matchAll(MARCA_FALTA)) {
    if (contenido(m[0]) !== pendiente) continue;
    const fin = m.index + m[0].length;
    const v = comoVa(pendiente, valor, texto.slice(Math.max(0, m.index - 160), m.index), texto.slice(fin, fin + 80));
    salida += texto.slice(hasta, m.index);
    if (!v) salida = salida.replace(/[ \t]+$/, '');
    const articulo = v && articuloPara(salida.slice(-30), v);
    // «a el» y «de el» se contraen.
    if (articulo === 'el ' && /\b(a|de)\s+$/i.test(salida)) salida = salida.replace(/\s+$/, 'l ');
    else salida += articulo;
    salida += v;
    hasta = fin;
  }
  return salida + texto.slice(hasta);
}
