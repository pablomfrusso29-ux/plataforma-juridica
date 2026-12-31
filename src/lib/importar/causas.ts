// De las filas de la planilla a lo que se va a cargar. Nada se inventa: lo que
// falta se dice, lo dudoso no entra hasta que el abogado lo resuelve, y lo que ya
// está cargado no se repite. Funciones puras; la base está en importar_causas.
import { leerCaratula, mismoNombre, tipoDeCliente } from '../cedula/expediente';
import { formatoCorto, leerFecha } from '../fechas';
import { NOMBRE_TIPO_PROCESO, type TipoProceso } from '../plazos/caducidad';
import type { Jurisdiccion } from '../portales/portales';
import { normalizar } from '../tesauro';
import type { Cliente, EstadoExpediente, Expediente, RolParte, TipoCliente, TipoExpediente } from '../tipos';
import { NOMBRE_ROL } from '../tipos';
import { CAMPOS, NOMBRE_CAMPO, type Campo, type Mapa } from './columnas';
import { direccionDe, portalDeLaDireccion } from './contenido';
import type { Fila } from './planilla';

export const MAX_CAUSAS = 1000;

export type Valores = Record<Campo, string>;
export type YaCargado = {
  clientes: Pick<Cliente, 'id' | 'nombre' | 'documento' | 'telefono' | 'email'>[];
  expedientes: Pick<Expediente, 'id' | 'numero' | 'caratula' | 'jurisdiccion'>[];
  /** Los asuntos sin expediente se comparan por su título. */
  casos: { cliente_id: string; titulo: string }[];
};

/** Lo que resolvió el abogado: valores corregidos, filas que no van y respuestas a las dudas. */
export type Resuelto = {
  ediciones: Record<number, Partial<Valores>>;
  afuera: number[];
  /** «cliente:<clave>» → «nuevo», «id:…» o «clave:…»; «numero:<fila>» → «otro»; «rol:<fila>» → el rol. */
  respuestas: Record<string, string>;
};
export const NADA_RESUELTO: Resuelto = { ediciones: {}, afuera: [], respuestas: {} };

export type Opciones = {
  mapa: Mapa;
  encabezados: string[];
  archivo: string;
  /** Para las filas que no dicen de dónde son. Nulo: el abogado todavía no lo eligió. */
  jurisdiccion: Jurisdiccion | null;
  /** Si la planilla no trae la columna del cliente. */
  clienteUnico: string;
  hoy: string;
};

/** Un botón que resuelve la duda: corrige la fila o responde la pregunta. */
export type Salida = { etiqueta: string; editar?: Partial<Valores>; responder?: [string, string] };
export type Problema = { campo: Campo | null; texto: string; salidas?: Salida[] };

export type ClienteParaCargar = { clave: string; id: string | null; nombre: string; tipo: TipoCliente; documento: string | null; telefono: string | null; email: string | null };
export type CausaParaCargar = {
  cliente: string;
  titulo: string;
  materia: string | null;
  contraparte: string | null;
  etapa: 'consulta' | 'tramite' | 'cerrado';
  fecha_inicio: string | null;
  expediente: {
    caratula: string;
    numero: string | null;
    tipo: TipoExpediente;
    organismo: string | null;
    fuero: string | null;
    jurisdiccion: Jurisdiccion;
    rol_cliente: RolParte | null;
    tipo_proceso: TipoProceso | null;
    estado: EstadoExpediente;
    paso: string | null;
  } | null;
  movimiento: { fecha: string; titulo: string; impulsa: boolean | null } | null;
  vencimiento: { titulo: string; fecha: string } | null;
  nota: string | null;
};

export type Estado = 'lista' | 'revisar' | 'ya_esta' | 'afuera';
export type Causa = {
  n: number;
  estado: Estado;
  valores: Valores;
  problemas: Problema[];
  /** Lo que la app entendió o decidió y conviene mirar; no frena. */
  avisos: string[];
  /** Datos que la planilla no trae. */
  faltan: Campo[];
  /** Por qué no se vuelve a cargar. */
  repite: string | null;
  /** El expediente que ya está cargado, si es ese. */
  repiteId: string | null;
  cliente: { nombre: string; existe: boolean } | null;
  cargar: CausaParaCargar;
};
export type Revision = { causas: Causa[]; clientes: ClienteParaCargar[] };

// --- Leer cada dato --------------------------------------------------------------------

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** «05/02/2027, contestar traslado» → la fecha y el resto. `mala` si hay cifras que no son una fecha. */
export function leerFechaYTexto(t: string, hoy: string): { fecha: string | null; texto: string; mala: boolean } {
  const limpio = t.trim();
  if (!limpio) return { fecha: null, texto: '', mala: false };
  const resto = (largo: number) => limpio.slice(largo).replace(/^[\s,;:.–—-]+/, '').replace(/^\d{1,2}:\d{2}(:\d{2})?(\s*hs?\.?)?[\s,;:.-]*/, '').trim();
  const devolver = (d: string, m: string, a: string, largo: number) => {
    const siglo = Number(hoy.slice(0, 2));
    // «26» es 2026; más de diez años para adelante es del siglo pasado.
    const anio = a.length === 2 ? (siglo * 100 + Number(a) > Number(hoy.slice(0, 4)) + 10 ? (siglo - 1) * 100 : siglo * 100) + Number(a) : Number(a);
    const fecha = leerFecha(`${d}/${m}/${anio}`);
    return fecha && anio >= 1900 && anio <= Number(hoy.slice(0, 4)) + 30 ? { fecha, texto: resto(largo), mala: false } : { fecha: null, texto: limpio, mala: true };
  };
  let m = /^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4}|\d{2})(?!\d)/.exec(limpio);
  if (m) return devolver(m[1], m[2], m[3], m[0].length);
  m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?!\d)(?:T[\d:.Z+-]*)?/.exec(limpio);
  if (m) return devolver(m[3], m[2], m[1], m[0].length);
  m = /^(\d{1,2})\s*(?:de\s+|[\s/-])\s*([a-z]{3,10})\.?\s*(?:del?\s+|[\s/-])\s*(\d{4}|\d{2})(?!\d)/.exec(normalizar(limpio));
  const mes = m ? MESES.findIndex((x) => x.startsWith(m![2].replace(/^set/, 'sept').slice(0, 10))) : -1;
  if (m && mes >= 0) return devolver(m[1], String(mes + 1), m[3], m[0].length);
  return { fecha: null, texto: limpio, mala: /\d/.test(limpio) };
}

const PROCESOS = new Map<string, TipoProceso>([
  ...(Object.entries(NOMBRE_TIPO_PROCESO) as [TipoProceso, string][]).map(([k, v]) => [normalizar(v.replace(/ \(.*/, '')), k] as const),
  ['sucesion', 'voluntario'],
  ['sucesorio', 'voluntario'],
  ['voluntario', 'voluntario'],
]);

const LUGARES: [RegExp, Jurisdiccion][] = [
  [/^(tierra del fuego.*|tdf|ushuaia|rio grande|tolhuin)$/, 'tdf'],
  [/^(nacion|nacional|justicia nacional|federal|justicia federal|pjn|justicia nacional y federal)$/, 'nacion'],
  [/^(caba|ciudad de buenos aires|ciudad autonoma de buenos aires|ciudad)$/, 'caba'],
  [/^(provincia de buenos aires|pba|buenos aires|bs\.? ?as\.?|pcia\.? de buenos aires|pcia\.? bs\.? ?as\.?)$/, 'pba'],
  [/^cordoba$/, 'cordoba'],
  [/^mendoza$/, 'mendoza'],
  [/^(otra|catamarca|chaco|chubut|corrientes|entre rios|formosa|jujuy|la pampa|la rioja|misiones|neuquen|rio negro|salta|san juan|san luis|santa cruz|santa fe|santiago del estero|tucuman)$/, 'otra'],
];
export const leerJurisdiccion = (t: string): Jurisdiccion | null => LUGARES.find(([r]) => r.test(normalizar(t)))?.[1] ?? null;

const ROLES: [RegExp, RolParte][] = [
  [/^(actor|actora|actores|parte actora|demandante|ejecutante|acreedora?|reclamante|requirente)$/, 'actora'],
  [/^(demandad[oa]s?|parte demandada|ejecutad[oa]|accionad[oa]|deudora?|requerid[oa])$/, 'demandada'],
  [/^(tercer[oa]|tercer[oa] citad[oa]|citad[oa] en garantia)$/, 'tercero'],
  [/^(recurrente|apelante)$/, 'recurrente'],
];
const leerRol = (t: string): RolParte | null => ROLES.find(([r]) => r.test(normalizar(t)))?.[1] ?? null;

const cifras = (t: string) => t.replace(/\D/g, '');
const palabras = (t: string) => normalizar(t).replace(/\bs\.?\s?(a|r\.?\s?l|a\.?\s?s)\b\.?/g, (x) => x.replace(/[\s.]/g, '')).split(/[^a-z0-9ñ]+/).filter(Boolean);
/** «PÉREZ, Juan» y «Juan Pérez» dan lo mismo. */
export const claveDeNombre = (t: string) => palabras(t).sort().join(' ');

/** «Expte. Nº 00123/26» → «123/2026». Conserva las letras y los guiones de los demás. */
export function claveDeNumero(t: string): string {
  const limpio = normalizar(t)
    .replace(/(\d)\.(?=\d{3})/g, '$1')
    .replace(/^(?:expediente|expte|exp|causa|nro|numero|n)\b[\s.:°º]*(?:(?:nro|numero|n)\b[\s.:°º]*)?/, '')
    .replace(/\s+/g, '');
  const m = /^0*(\d+)[/-](\d{4}|\d{2})$/.exec(limpio);
  if (m) return `${m[1]}/${m[2].length === 2 ? `20${m[2]}` : m[2]}`;
  return limpio.replace(/^0+(?=\d)/, '');
}

const recortar = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
const JUDICIAL = /juzg|camara|tribunal|\bsala\b|\bcorte\b|secretaria (?:civil|n)|\bcivil\b|\bcomercial\b|laboral|familia|federal/;
const ADMINISTRATIVO = /ministerio|municipal|direccion (?:general|provincial|nacional)|\banses\b|\barca\b|\bafip\b|\baref\b|instituto|subsecretaria|intendencia|defensa del consumidor/;

// --- Revisar todo junto -----------------------------------------------------------------

export function valoresDe(f: Fila, o: Pick<Opciones, 'mapa' | 'clienteUnico'>, editados: Partial<Valores> = {}): Valores {
  const v = Object.fromEntries(CAMPOS.map((c) => [c, ''])) as Valores;
  // Una fila corrida no se reparte: cada dato quedaría en la columna de al lado.
  if (!f.corrida) o.mapa.forEach((c, k) => c && c !== 'afuera' && (v[c] = c === 'enlace' ? (direccionDe(f, k) ?? '') : (f.celdas[k] ?? '')));
  if (!o.mapa.includes('cliente')) v.cliente = o.clienteUnico.trim();
  return { ...v, ...editados };
}

export function revisar(filas: Fila[], o: Opciones, ya: YaCargado, r: Resuelto): Revision {
  const { hoy } = o;
  const valores = filas.map((f) => valoresDe(f, o, r.ediciones[f.n]));
  const clientes = agruparClientes(valores, ya, r);
  const cargados = ya.expedientes.map((e) => ({
    id: e.id,
    clave: claveDeNumero(e.numero ?? ''),
    j: e.jurisdiccion as Jurisdiccion | null,
    caratula: claveDeNombre(e.caratula),
    que: `«${e.caratula}»${e.numero ? `, expediente ${e.numero}` : ''}`,
  }));
  const titulos = new Set(ya.casos.map((k) => `${k.cliente_id} ${claveDeNombre(k.titulo)}`));
  const sueltos: { cara: string; cliente: string; n: number }[] = [];
  const vistos: { clave: string; j: Jurisdiccion | null; caratula: string; n: number }[] = [];

  const causas = filas.map((f, i): Causa => {
    const v = valores[i];
    const problemas: Problema[] = [];
    const avisos: string[] = [];
    const sinCompletar = f.corrida && !r.ediciones[f.n];
    const corrida: Problema = { campo: null, texto: `Tiene ${f.celdas.length} columnas y el encabezado otra cantidad: hay una coma de más o falta un dato. Completala con lo que dice la planilla.` };
    if (f.aviso) avisos.push(f.aviso);

    // Cliente
    const grupo = clientes.de[i];
    if (!v.cliente) {
      const { partes } = leerCaratula(v.caratula);
      problemas.push({ campo: 'cliente', texto: 'Falta quién es el cliente.', salidas: partes.map((p) => ({ etiqueta: p.nombre, editar: { cliente: p.nombre } })) });
    }
    if (grupo) problemas.push(...grupo.problemas);
    if (!v.caratula) problemas.push({ campo: 'caratula', texto: 'Falta la carátula o el título del asunto.' });

    // Fechas
    const fecha = (campo: 'inicio' | 'impulso' | 'movimiento' | 'vencimiento') => {
      const x = leerFechaYTexto(v[campo], hoy);
      if (x.mala) problemas.push({ campo, texto: `${NOMBRE_CAMPO[campo]}: «${v[campo]}» no es una fecha que la app entienda. Escribila como dd/mm/aaaa, o dejala vacía.`, salidas: [{ etiqueta: 'Dejarla vacía', editar: { [campo]: '' } }] });
      return x;
    };
    const pasada = (campo: 'inicio' | 'impulso' | 'movimiento') => {
      const x = fecha(campo);
      if (x.fecha && x.fecha > hoy) problemas.push({ campo, texto: `${NOMBRE_CAMPO[campo]}: el ${formatoCorto(x.fecha)} todavía no llegó. Corregila o dejala vacía.`, salidas: [{ etiqueta: 'Dejarla vacía', editar: { [campo]: '' } }] });
      return x;
    };
    const inicio = pasada('inicio');
    const impulso = pasada('impulso');
    const ultimo = pasada('movimiento');
    const vence = fecha('vencimiento');

    // Dónde tramita
    const jurisdiccion = v.jurisdiccion ? leerJurisdiccion(v.jurisdiccion) : (portalDeLaDireccion(v.enlace) ?? o.jurisdiccion);
    const { objeto, partes } = leerCaratula(v.caratula);
    const conExpediente = !!(v.numero || v.organismo || partes.length === 2 || objeto);
    if (conExpediente && !jurisdiccion) {
      problemas.push({ campo: 'jurisdiccion', texto: v.jurisdiccion ? `No sé de qué justicia es «${v.jurisdiccion}». Elegila.` : 'Elegí de qué justicia es.' });
    }
    const donde = normalizar(`${v.organismo} ${v.fuero}`);
    const tipo: TipoExpediente = partes.length < 2 && ADMINISTRATIVO.test(donde) && !JUDICIAL.test(donde) ? 'administrativo' : 'judicial';
    if (conExpediente && tipo === 'administrativo') avisos.push('Entra como expediente administrativo, por el organismo.');

    // Número
    let repite: string | null = null;
    let repiteId: string | null = null;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(v.numero)) {
      const [, m, a] = v.numero.split('/');
      const probable = `${Number(m)}/${a}`;
      problemas.push({ campo: 'numero', texto: `Excel convirtió el número en la fecha ${v.numero}. ¿Era ${probable}?`, salidas: [{ etiqueta: `Sí, ${probable}`, editar: { numero: probable } }] });
    } else if (v.numero && !/\d/.test(v.numero)) {
      problemas.push({ campo: 'numero', texto: `«${v.numero}» no es un número de expediente. Corregilo o dejalo vacío.`, salidas: [{ etiqueta: 'Dejarlo vacío', editar: { numero: '' } }] });
    }
    const clave = claveDeNumero(v.numero);
    const cara = claveDeNombre(v.caratula);
    const respondio = r.respuestas[`numero:${f.n}`] === 'otro';
    const buscar = <T extends { clave: string; caratula: string; j: Jurisdiccion | null }>(lista: T[]) => {
      // El mismo número puede existir en dos provincias.
      const aca = (x: T) => !x.j || !jurisdiccion || x.j === jurisdiccion;
      return {
        igual: cara ? lista.find((x) => x.caratula === cara && (x.clave === clave || !x.clave || !clave) && aca(x)) : undefined,
        parecido: clave ? lista.find((x) => x.clave === clave && x.caratula !== cara && aca(x)) : undefined,
      };
    };
    if (conExpediente) {
      const a = buscar(cargados);
      const b = buscar(vistos);
      if (!respondio) {
        if (a.igual) {
          repite = `Ya está cargada: ${a.igual.que}.`;
          repiteId = a.igual.id;
        } else if (b.igual) repite = `Es igual a la fila ${b.igual.n}.`;
        else if (a.parecido || b.parecido) {
          problemas.push({
            campo: 'numero',
            texto: a.parecido ? `Ya tenés un expediente con ese número: ${a.parecido.que}. ¿Es otro?` : `La fila ${b.parecido!.n} tiene el mismo número con otra carátula. ¿Es otro expediente?`,
            salidas: [{ etiqueta: 'Sí, es otro', responder: [`numero:${f.n}`, 'otro'] }],
          });
        }
      }
    } else if (cara && !respondio) {
      if (grupo?.cliente.id && titulos.has(`${grupo.cliente.id} ${cara}`)) repite = 'Ya está cargada: ese cliente tiene un caso con el mismo título.';
      else {
        const otra = sueltos.find((x) => x.cara === cara && x.cliente === grupo?.cliente.clave);
        if (otra) repite = `Es igual a la fila ${otra.n}.`;
      }
    }

    // Rol y contraparte: de la planilla o, si la carátula nombra al cliente de un solo lado, de ahí.
    const suyas = v.cliente ? partes.filter((p) => mismoNombre(p.nombre, v.cliente)) : [];
    const suya = suyas.length === 1 ? suyas[0] : null;
    let rol = (r.respuestas[`rol:${f.n}`] as RolParte | undefined) ?? leerRol(v.rol);
    const sinLugar: [string, string][] = [];
    if (v.rol && !rol) sinLugar.push([NOMBRE_CAMPO.rol, v.rol]);
    if (!r.respuestas[`rol:${f.n}`] && rol && suya?.rol && rol !== suya.rol && (rol === 'actora' || rol === 'demandada')) {
      problemas.push({
        campo: 'rol',
        texto: `La planilla dice ${NOMBRE_ROL[rol].toLowerCase()}, pero en la carátula ${v.cliente} es la parte ${NOMBRE_ROL[suya.rol].toLowerCase()}. ¿Cuál es?`,
        salidas: (['actora', 'demandada'] as const).map((x) => ({ etiqueta: NOMBRE_ROL[x], responder: [`rol:${f.n}`, x] as [string, string] })),
      });
    }
    if (!rol && suya?.rol) {
      rol = suya.rol;
      avisos.push(`Rol del cliente según la carátula: ${NOMBRE_ROL[rol].toLowerCase()}.`);
    }
    const contraparte = v.contraparte || (suya && partes.length === 2 ? partes.find((p) => p !== suya)!.nombre : '');

    const proceso = PROCESOS.get(normalizar(v.proceso)) ?? (v.proceso ? null : (PROCESOS.get(normalizar(v.materia)) ?? null));
    if (v.proceso && !proceso) sinLugar.push([NOMBRE_CAMPO.proceso, v.proceso]);

    const terminado = /archivad|terminad|finalizad|cerrad|concluid/.test(normalizar(v.estado)) && !/\b(no|sin|por)\b|prueba/.test(normalizar(v.estado));
    if (terminado) avisos.push(`Dice «${v.estado}»: entra como caso cerrado y no aparece en Expedientes.`);
    if (v.estado) sinLugar.push([NOMBRE_CAMPO.estado, v.estado]);

    // Fechas que no son el último impulso no mueven el semáforo.
    if (inicio.texto) sinLugar.push([NOMBRE_CAMPO.inicio, v.inicio]);
    let movimiento: CausaParaCargar['movimiento'] = null;
    if (impulso.fecha) movimiento = { fecha: impulso.fecha, titulo: recortar(impulso.texto || 'Último impulso, según la planilla', 200), impulsa: true };
    else if (impulso.texto) sinLugar.push([NOMBRE_CAMPO.impulso, v.impulso]);
    if (ultimo.fecha && !movimiento) movimiento = { fecha: ultimo.fecha, titulo: recortar(ultimo.texto || 'Último movimiento, según la planilla', 200), impulsa: null };
    else if (v.movimiento) sinLugar.push([NOMBRE_CAMPO.movimiento, v.movimiento]);
    if (!conExpediente && movimiento) {
      sinLugar.push([impulso.fecha ? NOMBRE_CAMPO.impulso : NOMBRE_CAMPO.movimiento, impulso.fecha ? v.impulso : v.movimiento]);
      movimiento = null;
    }

    let vencimiento: CausaParaCargar['vencimiento'] = null;
    if (vence.fecha && vence.fecha >= hoy && !terminado) vencimiento = { fecha: vence.fecha, titulo: `${recortar(vence.texto || 'Vencimiento', 160)} (importado, sin controlar)` };
    else if (v.vencimiento) {
      sinLugar.push([NOMBRE_CAMPO.vencimiento, v.vencimiento]);
      if (vence.fecha && !terminado) avisos.push(`El vencimiento del ${formatoCorto(vence.fecha)} ya pasó: queda en una nota y no en la agenda.`);
      else if (!vence.fecha && !vence.mala) avisos.push('El vencimiento no tiene fecha: queda en una nota y no en la agenda.');
    }

    const paso = conExpediente && !terminado ? v.paso : '';
    if (v.paso && (!paso || paso.length > 300)) sinLugar.push([NOMBRE_CAMPO.paso, v.paso]);
    if (!conExpediente && v.fuero) sinLugar.push([NOMBRE_CAMPO.fuero, v.fuero]);

    // Un cliente que ya está no se pisa: si la planilla trae otro dato, queda en la nota.
    if (grupo) {
      for (const c of ['documento', 'telefono', 'email'] as const) {
        const suyo = grupo.cliente[c] ?? '';
        const igual = c === 'email' ? normalizar(suyo) === normalizar(v.email) : cifras(suyo) === cifras(v[c]);
        if (v[c] && !igual) sinLugar.push([NOMBRE_CAMPO[c], v[c]]);
      }
    }
    // Sin expediente no hay dónde anotar movimientos.
    if (!conExpediente) o.mapa.forEach((c, k) => c === 'historial' && f.celdas[k] && sinLugar.push([o.encabezados[k] || NOMBRE_CAMPO.historial, f.saltos?.[k] ?? f.celdas[k]]));
    if (f.corrida) sinLugar.push(['Como venía en la planilla', f.celdas.join(' | ')]);
    else o.mapa.forEach((c, k) => !c && f.celdas[k] && sinLugar.push([o.encabezados[k] || `Columna ${k + 1}`, f.celdas[k]]));
    f.celdas.slice(o.mapa.length).forEach((t) => !f.corrida && t && sinLugar.push(['Sin encabezado', t]));

    const faltan: Campo[] = [];
    if (conExpediente) {
      if (!v.numero) faltan.push('numero');
      if (!v.organismo) faltan.push('organismo');
      if (tipo === 'judicial' && !terminado) {
        if (!impulso.fecha) faltan.push('impulso');
        if (!proceso) faltan.push('proceso');
        if (!rol) faltan.push('rol');
      }
    }
    if (grupo && !grupo.cliente.telefono) faltan.push('telefono');

    const estado: Estado = r.afuera.includes(f.n) ? 'afuera' : repite ? 'ya_esta' : problemas.length ? 'revisar' : 'lista';
    if (estado !== 'afuera' && estado !== 'ya_esta') {
      if (conExpediente) vistos.push({ clave, j: jurisdiccion, caratula: cara, n: f.n });
      else if (cara && grupo) sueltos.push({ cara, cliente: grupo.cliente.clave, n: f.n });
    }
    return {
      n: f.n,
      estado,
      valores: v,
      problemas: sinCompletar ? [corrida] : problemas,
      avisos,
      faltan,
      repite,
      repiteId,
      cliente: grupo ? { nombre: grupo.nombre, existe: !!grupo.cliente.id } : null,
      cargar: {
        cliente: grupo?.cliente.clave ?? '',
        titulo: v.caratula,
        materia: v.materia || null,
        contraparte: contraparte || null,
        etapa: terminado ? 'cerrado' : conExpediente ? 'tramite' : 'consulta',
        fecha_inicio: inicio.fecha,
        expediente: conExpediente
          ? {
              caratula: v.caratula,
              numero: v.numero || null,
              tipo,
              organismo: v.organismo || null,
              fuero: v.fuero || null,
              jurisdiccion: jurisdiccion ?? 'otra',
              rol_cliente: rol,
              tipo_proceso: tipo === 'judicial' ? proceso : null,
              estado: terminado ? 'archivado' : 'activo',
              paso: paso ? recortar(paso, 300) : null,
            }
          : null,
        movimiento,
        vencimiento,
        nota: sinLugar.length ? [`De la planilla «${o.archivo}», fila ${f.n}:`, ...sinLugar.map(([k, t]) => `${k}: ${t}`)].join('\n') : null,
      },
    };
  });
  return { causas, clientes: clientes.lista };
}

// --- Quién es cada cliente ----------------------------------------------------------------

type Grupo = { cliente: ClienteParaCargar; nombre: string; problemas: Problema[] };

/** Un CUIT lleva adentro el DNI. */
const mismoDocumento = (a: string, b: string) => a === b || (a.length === 11 && a.slice(2, 10) === b.padStart(8, '0')) || (b.length === 11 && b.slice(2, 10) === a.padStart(8, '0'));
const contiene = (a: Set<string>, b: Set<string>) => {
  const [corto, largo] = a.size <= b.size ? [a, b] : [b, a];
  return corto.size > 1 && [...corto].every((p) => largo.has(p));
};

/** Las filas del mismo cliente van juntas, y si ya está cargado se usa ese. */
function agruparClientes(valores: Valores[], ya: YaCargado, r: Resuelto): { de: (Grupo | null)[]; lista: ClienteParaCargar[] } {
  const existentes = ya.clientes.map((c) => ({ ...c, clave: claveDeNombre(c.nombre), doc: cifras(c.documento ?? ''), palabras: new Set(palabras(c.nombre)) }));
  const documento = (v: Valores) => (cifras(v.documento).length >= 7 ? cifras(v.documento) : '');
  const docsDe = new Map<string, Set<string>>();
  for (const v of valores) {
    const n = claveDeNombre(v.cliente);
    if (n && documento(v)) docsDe.set(n, (docsDe.get(n) ?? new Set()).add(documento(v)));
  }

  const grupos = new Map<string, Grupo & { palabras: Set<string> }>();
  const de = valores.map((v): Grupo | null => {
    const nombre = claveDeNombre(v.cliente);
    if (!nombre) return null;
    const docs = [...(docsDe.get(nombre) ?? [])];
    const doc = documento(v) || (docs.length === 1 ? docs[0] : '');
    const clave = doc || nombre;
    const previo = grupos.get(clave);
    if (previo) {
      const c = previo.cliente;
      if (!c.id) {
        c.documento ||= v.documento || null;
        c.telefono ||= v.telefono || null;
        c.email ||= v.email || null;
      }
      return previo;
    }

    const suyas = new Set(palabras(v.cliente));
    const problemas: Problema[] = [];
    const pregunta = `cliente:${clave}`;
    const respuesta = r.respuestas[pregunta];
    const elegido = respuesta?.startsWith('id:') ? existentes.find((c) => `id:${c.id}` === respuesta) : undefined;
    const junto = respuesta?.startsWith('clave:') ? grupos.get(respuesta.slice(6)) : undefined;
    if (junto) {
      grupos.set(clave, junto);
      return junto;
    }
    let existe = elegido;
    if (!respuesta) {
      existe = doc ? existentes.find((c) => c.doc.length >= 7 && mismoDocumento(c.doc, doc)) : undefined;
      const tocayos = existe ? [] : existentes.filter((c) => c.clave === nombre);
      // Mismo nombre y ningún documento que lo contradiga: es el mismo.
      if (tocayos.length === 1 && !(doc && tocayos[0].doc)) existe = tocayos[0];
      const parecidos = existe ? [] : tocayos.length ? tocayos : existentes.filter((c) => contiene(c.palabras, suyas)).slice(0, 3);
      const otro = existe || parecidos.length ? undefined : [...grupos].find(([k, g]) => contiene(g.palabras, suyas) && !(doc && /^\d+$/.test(k)));
      if (docs.length > 1 && !doc) {
        problemas.push({ campo: 'documento', texto: `En la planilla hay más de un «${v.cliente}», con distinto documento. Completá el de esta fila.` });
      } else if (parecidos.length) {
        problemas.push({
          campo: 'cliente',
          texto: `Ya tenés un cliente parecido a «${v.cliente}». ¿Es el mismo?`,
          salidas: [
            ...parecidos.map((c) => ({ etiqueta: `Sí, es ${c.nombre}${c.documento ? ` (${c.documento})` : ''}`, responder: [pregunta, `id:${c.id}`] as [string, string] })),
            { etiqueta: 'No, es nuevo', responder: [pregunta, 'nuevo'] },
          ],
        });
      } else if (otro) {
        problemas.push({
          campo: 'cliente',
          texto: `¿«${v.cliente}» es el mismo cliente que «${otro[1].nombre}», que también está en la planilla?`,
          salidas: [
            { etiqueta: 'Sí, es el mismo', responder: [pregunta, `clave:${otro[0]}`] },
            { etiqueta: 'No, es otro', responder: [pregunta, 'nuevo'] },
          ],
        });
      }
    }
    const cliente: ClienteParaCargar = existe
      ? { clave, id: existe.id, nombre: existe.nombre, tipo: tipoDeCliente(existe.nombre), documento: existe.documento, telefono: existe.telefono, email: existe.email }
      : { clave, id: null, nombre: v.cliente, tipo: tipoDeCliente(v.cliente), documento: v.documento || null, telefono: v.telefono || null, email: v.email || null };
    const grupo = { cliente, nombre: cliente.nombre, problemas, palabras: suyas };
    grupos.set(clave, grupo);
    return grupo;
  });
  return { de, lista: [...new Set(grupos.values())].map((g) => g.cliente) };
}

/** Lo que va a la base: solo las filas listas y los clientes que nombran. */
export function paraCargar({ causas, clientes }: Revision): { clientes: ClienteParaCargar[]; causas: CausaParaCargar[] } {
  const listas = causas.filter((c) => c.estado === 'lista').map((c) => c.cargar);
  const usados = new Set(listas.map((c) => c.cliente));
  return { clientes: clientes.filter((c) => usados.has(c.clave)), causas: listas };
}

/** «Falta la fecha del último impulso en 12», de lo que más falta a lo que menos. */
export function resumenDeFaltantes(causas: Causa[]): { campo: Campo; cuantas: number }[] {
  const cuenta = new Map<Campo, number>();
  for (const c of causas) if (c.estado === 'lista') for (const f of c.faltan) cuenta.set(f, (cuenta.get(f) ?? 0) + 1);
  return [...cuenta].map(([campo, cuantas]) => ({ campo, cuantas })).sort((a, b) => b.cuantas - a.cuantas);
}
