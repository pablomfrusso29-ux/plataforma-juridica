// Los asuntos de cada cliente: sus casos abiertos y lo que todavía está en la
// entrevista, en una sola lista. Cada uno sabe por qué vía va, en qué paso del
// recorrido quedó y a dónde lleva al tocarlo.
import { casosPorUrgencia, compararProximos, normalizar, sucesosDelCaso, type CasoDeLista, type ClienteDeLista, type ConsultaDeLista, type Proximo } from './clientes';
import { nombreDeEtapa } from './etapas';
import { diasEntre, fechaDeInstante, formatoCorto } from './fechas';
import { NOMBRE_MODALIDAD, mesDe, resumenDelMes, vigenteEnMes, type AcuerdoHonorarios, type Cobro, type Mes, type RegistroTiempo } from './honorarios';
import { documentosPendientes, estaConfirmado, pasoParaRetomar, PASOS_RECORRIDO } from './recorrido';
import type { CaminoJuridico } from './tipos';

export type Via = 'judicial' | 'administrativo' | 'extrajudicial' | 'contratos';

export const NOMBRE_VIA: Record<Via, string> = {
  judicial: 'Judicial',
  administrativo: 'Administrativo',
  extrajudicial: 'Extrajudicial',
  contratos: 'Contratos',
};

const VIA_DEL_CAMINO: Record<CaminoJuridico, Via | null> = {
  intimacion: 'extrajudicial',
  negociacion_contractual: 'contratos',
  conciliacion: 'extrajudicial',
  accion_judicial: 'judicial',
  contestacion_demanda: 'judicial',
  tramite_administrativo: 'administrativo',
  otro: null,
};

type ProblemaDeLista = ConsultaDeLista['problemas'][number];

/** Manda dónde está hoy; si no se sabe, el camino que propuso el análisis. Null: no hay cómo saberlo. */
export function viaDelAsunto(caso: CasoDeLista | null, camino: CaminoJuridico | null): Via | null {
  if (caso?.expedientes.some((e) => e.tipo === 'judicial')) return 'judicial';
  if (caso?.expedientes.some((e) => e.tipo === 'administrativo')) return 'administrativo';
  // Un caso cargado a mano no tiene camino: vale la materia que escribió el abogado.
  const deContratos = camino ? camino === 'negociacion_contractual' : /^contratos?$/i.test(caso?.materia?.trim() ?? '');
  if (caso?.etapa === 'negociacion' && deContratos) return 'contratos';
  if (caso && ['intimacion', 'negociacion', 'mediacion'].includes(caso.etapa)) return 'extrajudicial';
  if (caso?.tipo === 'juicio') return 'judicial';
  if (caso?.tipo === 'sumario' || caso?.tipo === 'mixto') return 'administrativo';
  if (deContratos) return 'contratos';
  return (camino && VIA_DEL_CAMINO[camino]) ?? (caso?.tipo === 'reclamo_pago' ? 'extrajudicial' : null);
}

export type Asunto = {
  clave: string;
  titulo: string;
  caso: CasoDeLista | null;
  /** El recorrido de cinco pasos. Sin él (un caso cargado a mano) se abre la carpeta. */
  recorrido: { consultaId: string; problemaId: string | null } | null;
  /** Lo que mandó el cliente o la revisión de su contrato: se abre en su propia pantalla. */
  contrato?: { consultaId: string };
  via: Via | null;
  /** «Paso 3 de 5 · Reunir», o la etapa si no tiene recorrido. */
  paso: string;
  tono: 'neutro' | 'primario' | 'ok';
  /** Documentos que todavía hay que conseguir. */
  documentos: number;
  proximo: Proximo;
  /** Cuándo se empezó y qué tiene, si el cliente tiene otro asunto con un título parecido. */
  seDistingue?: string;
  /** El día del último movimiento, o el de la consulta. */
  ultimo: string;
};

const sinDescartar = (q: ConsultaDeLista) => q.problemas.filter((p) => p.estado !== 'descartado');

/** Los asuntos abiertos, con lo más urgente primero. */
export function asuntosDelCliente(c: Pick<ClienteDeLista, 'casos' | 'consultas'>, hoy: string): Asunto[] {
  const deCasos = casosPorUrgencia(c.casos, hoy).map(({ caso, proximo }): Asunto => {
    // Las consultas vienen de la más nueva a la más vieja: se retoma la última.
    const consulta =
      c.consultas.find((q) => sinDescartar(q).some((p) => p.caso_id === caso.id)) ?? c.consultas.find((q) => q.caso_id === caso.id) ?? null;
    const problemas = consulta ? sinDescartar(consulta).filter((p) => p.caso_id === caso.id || consulta.caso_id === caso.id) : [];
    return armar(caso, consulta, problemas, proximo);
  });
  const deConsultas = c.consultas
    .filter((q) => !q.caso_id && !q.problemas.some((p) => p.caso_id))
    .map((q) => armar(null, q, sinDescartar(q), proximoDeConsulta(q)));
  const todos = [...deCasos, ...deConsultas].sort((a, b) => compararProximos(a.proximo, b.proximo));
  return todos.map((a) => (todos.some((b) => b !== a && seParecen(a.titulo, b.titulo)) ? { ...a, seDistingue: comoSeDistingue(a, c.consultas) } : a));
}

const palabras = (t: string) => new Set(normalizar(t).match(/[a-z0-9]{4,}/g) ?? []);

/** Si dos títulos comparten la mayoría de las palabras, de lejos son el mismo caso. */
export function seParecen(a: string, b: string): boolean {
  const [x, y] = [palabras(a), palabras(b)];
  const comunes = [...x].filter((p) => y.has(p)).length;
  return normalizar(a) === normalizar(b) || (comunes >= 2 && comunes / Math.min(x.size, y.size) >= 0.6);
}

function comoSeDistingue(a: Asunto, consultas: ConsultaDeLista[]): string {
  const q = consultas.find((x) => x.id === (a.recorrido?.consultaId ?? a.contrato?.consultaId));
  const hora = q?.created_at ? new Date(q.created_at).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : null;
  const dia = q?.created_at ? fechaDeInstante(q.created_at) : (a.caso?.fecha_inicio ?? q?.fecha);
  const n = q ? sinDescartar(q).reduce((t, p) => t + p.problema_escritos.length, 0) : 0;
  return [`Empezado el ${formatoCorto(dia)}${hora ? ` a las ${hora}` : ''}`, a.contrato || !q ? null : n ? `${n} ${n === 1 ? 'escrito' : 'escritos'}` : 'sin escritos'].filter(Boolean).join(' · ');
}

const PASO_DEL_CONTRATO: Record<NonNullable<ConsultaDeLista['contratos']>['estado'], string> = {
  leyendo: 'Leyendo lo que mandó',
  leido: 'Falta confirmar qué pide',
  revisando: 'Revisando el contrato',
  listo: 'Contrato revisado',
  error: 'No se pudo terminar',
};

function armar(caso: CasoDeLista | null, consulta: ConsultaDeLista | null, problemas: ProblemaDeLista[], proximo: Proximo): Asunto {
  const problema = problemas.find(estaConfirmado) ?? problemas[0] ?? null;
  const comun = {
    clave: caso ? `k-${caso.id}` : `q-${consulta!.id}`,
    titulo: caso?.titulo ?? consulta!.titulo,
    caso,
    via: viaDelAsunto(caso, problema?.camino ?? null),
    proximo,
    ultimo: caso ? sucesosDelCaso(caso)[0].fecha : consulta!.fecha,
  };
  if (consulta?.contratos) {
    const { estado, representa } = consulta.contratos;
    return {
      ...comun,
      recorrido: null,
      contrato: { consultaId: consulta.id },
      via: representa ? 'contratos' : comun.via,
      paso: PASO_DEL_CONTRATO[estado],
      tono: estado === 'listo' ? 'ok' : 'primario',
      documentos: 0,
    };
  }
  if (!consulta) return { ...comun, recorrido: null, paso: nombreDeEtapa(caso!), tono: 'neutro', documentos: 0 };

  const escritos = problemas.flatMap((p) => p.problema_escritos);
  const presentado = escritos.some((e) => !!e.presentado_el);
  const documentos = problemas.filter(estaConfirmado).reduce((n, p) => n + documentosPendientes(p).length, 0);
  const paso = pasoParaRetomar({
    hayMaterial: true,
    analizando: consulta.analisis_estado === 'generando',
    problemas,
    problema,
    armando: false,
    faltan: documentos,
    escritos: escritos.length,
    presentado,
  });
  return {
    ...comun,
    recorrido: { consultaId: consulta.id, problemaId: problema?.id ?? null },
    paso: presentado ? 'Escrito presentado' : `Paso ${paso} de 5 · ${PASOS_RECORRIDO[paso - 1].titulo}`,
    tono: presentado ? 'ok' : 'primario',
    documentos: presentado ? 0 : documentos,
  };
}

/** Lo que sigue en una consulta que todavía no abrió un caso. */
function proximoDeConsulta(q: ConsultaDeLista): Proximo {
  const base = { fecha: null, urgente: false, dias: null, norma: null };
  if (q.contratos) {
    const { estado, representa } = q.contratos;
    if (estado === 'leyendo' || estado === 'revisando') return { grupo: 'espera', titulo: estado === 'leyendo' ? 'La IA está leyendo lo que mandó' : 'La IA está revisando el contrato', cuando: '', ...base };
    if (estado === 'listo') return { grupo: 'hacer', titulo: 'Decidir los cambios y mandárselos', cuando: '', ...base };
    return { grupo: 'hacer', titulo: estado === 'error' ? 'Probar de nuevo' : representa ? 'Revisar el contrato' : 'Confirmar qué pide', cuando: '', ...base };
  }
  const n = q.problemas.filter((p) => p.estado === 'propuesto').length;
  if (q.analisis_estado === 'generando') return { grupo: 'espera', titulo: 'La IA está leyendo el relato', cuando: '', ...base };
  if (n > 0) return { grupo: 'hacer', titulo: n === 1 ? 'Validar el problema' : `Validar los ${n} problemas`, cuando: '', ...base };
  return { grupo: 'hacer', titulo: 'Completar la entrevista', cuando: '', ...base };
}

/** Las consultas a las que no se llega tocando ningún asunto. */
export function otrasConsultas(c: Pick<ClienteDeLista, 'consultas'>, asuntos: Asunto[]): ConsultaDeLista[] {
  const abiertas = new Set(asuntos.map((a) => a.recorrido?.consultaId ?? a.contrato?.consultaId));
  return c.consultas.filter((q) => !abiertas.has(q.id));
}

// --- Cómo paga ------------------------------------------------------------------

export type Honorarios = { acuerdos: AcuerdoHonorarios[]; cobros: Cobro[]; registros: RegistroTiempo[] };

export type Pago = {
  /** «Abono mensual», «Cuota litis»… Vacío si no hay un acuerdo cargado. */
  modalidades: string[];
  abonado: boolean;
  /** Null si no hay nada para cobrar todavía. */
  estado: 'debe' | 'al_dia' | null;
  /** Lo que debe, por moneda. */
  saldo: Record<string, number>;
  /** Lo que va del abono del mes: «3 de 8 consultas del abono». */
  consumo: string | null;
};

/** El saldo se muestra solo si el abogado destapa los importes: la lista puede quedar a la vista de otro cliente. */
export function pagoDelCliente(c: Pick<ClienteDeLista, 'id' | 'consultas'>, h: Honorarios, mes: Mes): Pago {
  const propio = <T extends { cliente_id: string }>(l: T[]) => l.filter((x) => x.cliente_id === c.id);
  const acuerdos = propio(h.acuerdos);
  const vigentes = acuerdos.filter((a) => vigenteEnMes(a, mes));
  const r = resumenDelMes({ mes, acuerdos, cobros: propio(h.cobros), registros: propio(h.registros), fechasConsultas: c.consultas.map((q) => q.fecha) });
  const saldos = Object.values(r.saldo);
  const abono = vigentes.find((a) => a.modalidad === 'abono');
  const consumo = [
    abono?.consultas_incluidas != null ? `${r.consultas} de ${abono.consultas_incluidas} consultas` : null,
    abono?.horas_incluidas != null ? `${Math.round(r.minutos / 6) / 10} de ${abono.horas_incluidas} horas`.replace(/(\d)\.(\d)/, '$1,$2') : null,
  ].filter(Boolean);
  return {
    modalidades: [...new Set(vigentes.map((a) => NOMBRE_MODALIDAD[a.modalidad]))],
    abonado: !!abono,
    estado: saldos.some((n) => n > 0) ? 'debe' : acuerdos.some((a) => a.modalidad !== 'cuota_litis') ? 'al_dia' : null,
    saldo: Object.fromEntries(Object.entries(r.saldo).filter(([, n]) => n > 0)),
    consumo: consumo.length ? `Abono del mes: ${consumo.join(' y ')}` : null,
  };
}

// --- La lista y sus filtros -------------------------------------------------------

export type ClienteConAsuntos = { cliente: ClienteDeLista; asuntos: Asunto[]; pago: Pago };

/** Los clientes por urgencia; los que no tienen nada abierto van al final. */
export function clientesConAsuntos(clientes: ClienteDeLista[], h: Honorarios, hoy: string): ClienteConAsuntos[] {
  return clientes
    .map((cliente) => ({ cliente, asuntos: asuntosDelCliente(cliente, hoy), pago: pagoDelCliente(cliente, h, hoy.slice(0, 7)) }))
    .sort((a, b) => {
      const [x, y] = [a.asuntos[0], b.asuntos[0]];
      if (!x || !y) return x ? -1 : y ? 1 : a.cliente.nombre.localeCompare(b.cliente.nombre);
      return compararProximos(x.proximo, y.proximo) || a.cliente.nombre.localeCompare(b.cliente.nombre);
    });
}

// --- Los números de arriba y los filtros de las tarjetas ----------------------------

export type Cartera = {
  abonados: number;
  /** Abonados sin saldo pendiente. */
  abonadosAlDia: number;
  abiertos: number;
  porVia: Record<Via | 'sin_via', number>;
  /** Lo que deben entre todos, por moneda. Lo que uno pagó de más no descuenta lo que debe otro. */
  saldo: Record<string, number>;
  conSaldo: number;
  /** Asuntos con documentos por conseguir. */
  sinDocumentos: number;
  cobrado: Record<string, number>;
};

export function numerosDeCartera(lista: ClienteConAsuntos[], cobros: Cobro[], mes: Mes): Cartera {
  const n: Cartera = {
    abonados: 0,
    abonadosAlDia: 0,
    abiertos: 0,
    porVia: { judicial: 0, administrativo: 0, extrajudicial: 0, contratos: 0, sin_via: 0 },
    saldo: {},
    conSaldo: 0,
    sinDocumentos: 0,
    cobrado: {},
  };
  const sumar = (a: Record<string, number>, moneda: string, monto: number) => {
    a[moneda] = Math.round(((a[moneda] ?? 0) + monto) * 100) / 100;
  };
  for (const { asuntos, pago } of lista) {
    if (pago.abonado) n.abonados++;
    if (pago.abonado && pago.estado !== 'debe') n.abonadosAlDia++;
    if (pago.estado === 'debe') n.conSaldo++;
    for (const [moneda, monto] of Object.entries(pago.saldo)) sumar(n.saldo, moneda, monto);
    for (const a of asuntos) {
      n.abiertos++;
      n.porVia[a.via ?? 'sin_via']++;
      if (a.documentos > 0) n.sinDocumentos++;
    }
  }
  for (const c of cobros) if (mesDe(c.fecha) === mes) sumar(n.cobrado, c.moneda, c.monto);
  return n;
}

export type FiltrosDeTarjetas = { tipo: 'abonado' | 'puntual' | null; via: Via | null; cobro: 'al_dia' | 'debe' | null };

/** Con una vía elegida quedan solo los asuntos de esa vía, y los clientes que tienen alguno. */
export function filtrarTarjetas(lista: ClienteConAsuntos[], f: FiltrosDeTarjetas): ClienteConAsuntos[] {
  return lista
    .filter(({ pago }) => (!f.tipo || pago.abonado === (f.tipo === 'abonado')) && (!f.cobro || pago.estado === f.cobro))
    .map((x) => (f.via ? { ...x, asuntos: x.asuntos.filter((a) => a.via === f.via) } : x))
    .filter((x) => !f.via || x.asuntos.length > 0);
}

// --- Con muchos casos -------------------------------------------------------------

/** Hasta esta cantidad de asuntos abiertos entra todo en «Para atender»; con más, solo lo que apura. */
export const POCOS = 20;
export const POR_PAGINA = 50;
/** Días sin movimientos desde los que un caso cuenta como quieto. Es un criterio de la app. */
export const DIAS_QUIETO = 30;

export type FilaDeCaso = { asunto: Asunto; cliente: Pick<ClienteDeLista, 'id' | 'nombre' | 'documento' | 'contacto'> };

/** Vence dentro de los próximos siete días, o ya venció. */
const apura = (a: Asunto, hoy: string) => !!a.proximo.fecha && diasEntre(hoy, a.proximo.fecha) <= 7;

/** Los clientes con algo que apura, solo con esos asuntos. Si son pocos casos, todos. */
export function paraAtender(lista: ClienteConAsuntos[], hoy: string): ClienteConAsuntos[] {
  if (lista.reduce((n, x) => n + x.asuntos.length, 0) <= POCOS) return lista;
  return lista.map((x) => ({ ...x, asuntos: x.asuntos.filter((a) => apura(a, hoy)) })).filter((x) => x.asuntos.length > 0);
}

export function filasDeCasos(lista: ClienteConAsuntos[]): FilaDeCaso[] {
  return lista.flatMap(({ cliente, asuntos }) => asuntos.map((asunto) => ({ asunto, cliente })));
}

/** Los casos cerrados: abren la carpeta. */
export function filasCerradas(lista: ClienteConAsuntos[]): FilaDeCaso[] {
  return lista.flatMap(({ cliente }) =>
    cliente.casos
      .filter((k) => k.etapa === 'cerrado')
      .map((caso) => ({
        cliente,
        asunto: {
          clave: `k-${caso.id}`,
          titulo: caso.titulo,
          caso,
          recorrido: null,
          via: viaDelAsunto(caso, null),
          paso: 'Cerrado',
          tono: 'neutro' as const,
          documentos: 0,
          proximo: {
            grupo: 'nada' as const,
            titulo: caso.fecha_cierre ? `Cerrado el ${formatoCorto(caso.fecha_cierre)}` : 'Cerrado',
            fecha: null,
            cuando: '',
            urgente: false,
            dias: null,
            norma: null,
          },
          ultimo: caso.fecha_cierre ?? caso.fecha_inicio,
        },
      })),
  );
}

export type MostrarCasos = 'todos' | 'vence' | 'documentos' | 'quietos' | 'cerrados';

export const MOSTRAR_CASOS: { valor: MostrarCasos; etiqueta: string }[] = [
  { valor: 'todos', etiqueta: 'Abiertos' },
  { valor: 'vence', etiqueta: 'Vencen en 7 días' },
  { valor: 'documentos', etiqueta: 'Faltan documentos' },
  { valor: 'quietos', etiqueta: `Sin movimientos hace ${DIAS_QUIETO} días` },
  { valor: 'cerrados', etiqueta: 'Cerrados' },
];

export type FiltrosDeCasos = { busqueda: string; mostrar: MostrarCasos; via: Via | null };

export function filtrarCasos(abiertos: FilaDeCaso[], cerrados: FilaDeCaso[], f: FiltrosDeCasos, hoy: string): FilaDeCaso[] {
  const palabras = enPalabras(f.busqueda);
  return (f.mostrar === 'cerrados' ? cerrados : abiertos).filter(({ asunto: a, cliente }) => {
    if (f.via && a.via !== f.via) return false;
    if (f.mostrar === 'vence' && !apura(a, hoy)) return false;
    if (f.mostrar === 'documentos' && a.documentos === 0) return false;
    if (f.mostrar === 'quietos' && diasEntre(a.ultimo, hoy) < DIAS_QUIETO) return false;
    return estan(palabras, () => [
      ...textosDelCliente(cliente),
      a.titulo,
      a.caso?.materia,
      a.caso?.contraparte,
      ...(a.caso?.expedientes.flatMap((e) => [e.numero, e.caratula]) ?? []),
    ]);
  });
}

export type OrdenDeCasos = 'urgencia' | 'titulo' | 'cliente' | 'quietos';

export function ordenarCasos(filas: FilaDeCaso[], orden: OrdenDeCasos): FilaDeCaso[] {
  const urgencia = (a: FilaDeCaso, b: FilaDeCaso) => compararProximos(a.asunto.proximo, b.asunto.proximo);
  const criterio: Record<OrdenDeCasos, (a: FilaDeCaso, b: FilaDeCaso) => number> = {
    urgencia,
    titulo: (a, b) => alfabetico.compare(a.asunto.titulo, b.asunto.titulo) || urgencia(a, b),
    cliente: (a, b) => alfabetico.compare(a.cliente.nombre, b.cliente.nombre) || urgencia(a, b),
    quietos: (a, b) => a.asunto.ultimo.localeCompare(b.asunto.ultimo),
  };
  return [...filas].sort(criterio[orden]);
}

export type MostrarClientes = 'todos' | 'debe' | 'abonados' | 'puntuales';

export const MOSTRAR_CLIENTES: { valor: MostrarClientes; etiqueta: string }[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'debe', etiqueta: 'Con saldo pendiente' },
  { valor: 'abonados', etiqueta: 'Abonados' },
  { valor: 'puntuales', etiqueta: 'Puntuales' },
];

/** Por nombre. Busca solo en los datos del cliente: los casos tienen su propia lista. */
export function filtrarClientes(lista: ClienteConAsuntos[], busqueda: string, mostrar: MostrarClientes): ClienteConAsuntos[] {
  const palabras = enPalabras(busqueda);
  return lista
    .filter((x) => (mostrar !== 'debe' || x.pago.estado === 'debe') && (mostrar !== 'abonados' || x.pago.abonado) && (mostrar !== 'puntuales' || !x.pago.abonado))
    .filter((x) => estan(palabras, () => textosDelCliente(x.cliente)))
    .sort((a, b) => alfabetico.compare(a.cliente.nombre, b.cliente.nombre));
}

const alfabetico = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

const textosDelCliente = (c: FilaDeCaso['cliente']) => [
  c.nombre,
  c.documento,
  // «30-11111111-9» también se encuentra escrito sin guiones ni puntos.
  c.documento?.replace(/\D/g, ''),
  c.contacto,
];

const enPalabras = (busqueda: string) => normalizar(busqueda).split(/\s+/).filter(Boolean);

/** Todas las palabras, en cualquier orden y en cualquiera de los textos: «pérez alimentos». */
function estan(palabras: string[], textos: () => (string | null | undefined)[]): boolean {
  if (palabras.length === 0) return true;
  const t = normalizar(textos().filter(Boolean).join(' · '));
  return palabras.every((p) => t.includes(p));
}
