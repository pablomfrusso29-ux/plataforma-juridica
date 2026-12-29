// Los asuntos de cada cliente: sus casos abiertos y lo que todavía está en la
// entrevista, en una sola lista. Cada uno sabe por qué vía va, en qué paso del
// recorrido quedó y a dónde lleva al tocarlo.
import { casosPorUrgencia, compararProximos, normalizar, type CasoDeLista, type ClienteDeLista, type ConsultaDeLista, type Proximo } from './clientes';
import { nombreDeEtapa } from './etapas';
import { diasEntre } from './fechas';
import { NOMBRE_MODALIDAD, resumenDelMes, vigenteEnMes, type AcuerdoHonorarios, type Cobro, type Mes, type RegistroTiempo } from './honorarios';
import { documentosPendientes, estaConfirmado, pasoParaRetomar, PASOS_RECORRIDO } from './recorrido';
import type { CaminoJuridico } from './tipos';

export type Via = 'judicial' | 'administrativo' | 'extrajudicial';

export const NOMBRE_VIA: Record<Via, string> = {
  judicial: 'Judicial',
  administrativo: 'Administrativo',
  extrajudicial: 'Extrajudicial',
};

const VIA_DEL_CAMINO: Record<CaminoJuridico, Via | null> = {
  intimacion: 'extrajudicial',
  negociacion_contractual: 'extrajudicial',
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
  if (caso && ['intimacion', 'negociacion', 'mediacion'].includes(caso.etapa)) return 'extrajudicial';
  if (caso?.tipo === 'juicio') return 'judicial';
  if (caso?.tipo === 'sumario' || caso?.tipo === 'mixto') return 'administrativo';
  return (camino && VIA_DEL_CAMINO[camino]) ?? (caso?.tipo === 'reclamo_pago' ? 'extrajudicial' : null);
}

export type Asunto = {
  clave: string;
  titulo: string;
  caso: CasoDeLista | null;
  /** El recorrido de cinco pasos. Sin él (un caso cargado a mano) se abre la carpeta. */
  recorrido: { consultaId: string; problemaId: string | null } | null;
  via: Via | null;
  /** «Paso 3 de 5 · Reunir», o la etapa si no tiene recorrido. */
  paso: string;
  tono: 'neutro' | 'primario' | 'ok';
  /** Documentos que todavía hay que conseguir. */
  documentos: number;
  proximo: Proximo;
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
  return [...deCasos, ...deConsultas].sort((a, b) => compararProximos(a.proximo, b.proximo));
}

function armar(caso: CasoDeLista | null, consulta: ConsultaDeLista | null, problemas: ProblemaDeLista[], proximo: Proximo): Asunto {
  const problema = problemas.find(estaConfirmado) ?? problemas[0] ?? null;
  const comun = {
    clave: caso ? `k-${caso.id}` : `q-${consulta!.id}`,
    titulo: caso?.titulo ?? consulta!.titulo,
    caso,
    via: viaDelAsunto(caso, problema?.camino ?? null),
    proximo,
  };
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
  const n = q.problemas.filter((p) => p.estado === 'propuesto').length;
  if (q.analisis_estado === 'generando') return { grupo: 'espera', titulo: 'La IA está leyendo el relato', cuando: '', ...base };
  if (n > 0) return { grupo: 'hacer', titulo: n === 1 ? 'Validar el problema' : `Validar los ${n} problemas`, cuando: '', ...base };
  return { grupo: 'hacer', titulo: 'Completar la entrevista', cuando: '', ...base };
}

/** Las consultas a las que no se llega tocando ningún asunto. */
export function otrasConsultas(c: Pick<ClienteDeLista, 'consultas'>, asuntos: Asunto[]): ConsultaDeLista[] {
  const abiertas = new Set(asuntos.map((a) => a.recorrido?.consultaId));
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
  /** Lo que va del abono del mes: «3 de 8 consultas del abono». */
  consumo: string | null;
};

/** No lleva importes a propósito: la lista puede quedar a la vista de otro cliente. */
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

export type Mostrar = 'todos' | 'vence' | 'documentos' | 'debe' | 'abonados';

export const MOSTRAR: { valor: Mostrar; etiqueta: string }[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'vence', etiqueta: 'Vencen en 7 días' },
  { valor: 'documentos', etiqueta: 'Faltan documentos' },
  { valor: 'debe', etiqueta: 'Con saldo pendiente' },
  { valor: 'abonados', etiqueta: 'Abonados' },
];

export type Filtros = { busqueda: string; mostrar: Mostrar; via: Via | null };

/** Vence dentro de los próximos siete días, o ya venció. */
const venceEstaSemana = (a: Asunto, hoy: string) => !!a.proximo.fecha && diasEntre(hoy, a.proximo.fecha) <= 7;

/** Lo que se filtra por asunto deja a la vista solo esos asuntos; lo demás, al cliente entero. */
export function filtrar(lista: ClienteConAsuntos[], f: Filtros, hoy: string): ClienteConAsuntos[] {
  const q = normalizar(f.busqueda);
  return lista.flatMap((x) => {
    if (f.mostrar === 'debe' && x.pago.estado !== 'debe') return [];
    if (f.mostrar === 'abonados' && !x.pago.abonado) return [];
    let asuntos = x.asuntos;
    if (f.via) asuntos = asuntos.filter((a) => a.via === f.via);
    if (f.mostrar === 'vence') asuntos = asuntos.filter((a) => venceEstaSemana(a, hoy));
    if (f.mostrar === 'documentos') asuntos = asuntos.filter((a) => a.documentos > 0);
    const porAsunto = !!f.via || f.mostrar === 'vence' || f.mostrar === 'documentos';
    if (porAsunto && asuntos.length === 0) return [];
    if (q && !coincide(x.cliente, q)) return [];
    return [{ ...x, asuntos }];
  });
}

/** Cuántos quedan al elegir cada opción: asuntos si se filtra por asunto, si no clientes. */
export function contar(lista: ClienteConAsuntos[], f: Filtros, hoy: string): number {
  const r = filtrar(lista, f, hoy);
  return f.via || f.mostrar === 'vence' || f.mostrar === 'documentos' ? r.reduce((n, x) => n + x.asuntos.length, 0) : r.length;
}

function coincide(c: ClienteDeLista, q: string): boolean {
  const textos = [
    c.nombre,
    c.documento ?? '',
    // «30-11111111-9» también se encuentra escrito sin guiones ni puntos.
    (c.documento ?? '').replace(/\D/g, ''),
    c.contacto ?? '',
    ...c.consultas.map((x) => x.titulo),
    ...c.casos.flatMap((k) => [k.titulo, k.contraparte ?? '', ...k.expedientes.flatMap((e) => [e.numero ?? '', e.caratula])]),
  ];
  return textos.some((t) => normalizar(t).includes(q));
}
