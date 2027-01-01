// Completa las marcas «[completar: …]» de un escrito con lo que ya está
// cargado en la app: la ficha del cliente, el expediente y los datos del
// abogado. Se hace en el dispositivo: esos datos no se mandan a la IA. Ante la
// duda, la marca queda: es peor un dato puesto donde no va que uno por completar.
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

const contenido = (marca: string) => marca.replace(/^\[completar:\s*|\]$/gi, '').trim();

export function completarDatos(texto: string, datos: DatosDelEscrito, alCliente: RegExp | null = null): Completado {
  let completadas = 0;
  const sinCargar = new Set<DatoDelEscrito>();
  const salida = texto.replace(MARCA_FALTA, (marca, desde: number) => {
    const original = contenido(marca);
    const etiqueta = alCliente ? limpio(original).replace(alCliente, 'del cliente') : original;
    const dato = datoQuePide(etiqueta, texto.slice(Math.max(0, desde - 60), desde));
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
