import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';

import { Icono } from '@/components/Icono';
import { SelectorJurisdiccion } from '@/components/SelectorJurisdiccion';
import { Renglon } from '@/components/Renglon';
import { SelectorDePlazo, usePlazo } from '@/components/SelectorDePlazo';
import { usePlazosLeidos } from '@/components/PlazosLeidos';
import { ArchivosDeLaCedula, comoParece, LoQueLeimos, PreguntaComoLlego, SubirCedula, useLectorDeCedula, type ComoLlego } from '@/components/SubirCedula';
import { useExpedienteNuevo, type CargadoEnLaApp } from '@/components/ExpedienteNuevo';
import { Recorrido } from '@/components/Recorrido';
import { color } from '@/components/tema';
import {
  Aviso,
  Boton,
  Campo,
  Cargando,
  Casilla,
  Columnas,
  Pantalla,
  Rotulo,
  Selector,
  Subtitulo,
  Tarjeta,
  TextoSuave,
  useEscritorio,
} from '@/components/ui';
import {
  correDesdeElDictado,
  datosDeProceso,
  movimientoDe,
  NOMBRE_PROCESO,
  procesoDe,
  proponer,
  proponerPlazo,
  respuestaInicial,
  relatoDeCedula,
  respuestasDe,
  tiposDe,
  ubicarRegla,
  type Proceso,
  type Propuesta,
} from '@/lib/cedula/flujo';
import { AVISO_OTRA_JURISDICCION, type Jurisdiccion } from '@/lib/portales/portales';
import { agendarCedula, expedientesYCasos, vencimientosDelCaso, type CedulaCargada } from '@/lib/datos';
import { desdeCuandoCorre, diasEscritos, preguntaQueFecha, sinAvisoElectronico, type QueFecha } from '@/lib/cedula/electronica';
import { respuestaSegura, tiposDelRegimen, ubicarEnRegimen } from '@/lib/cedula/provincias';
import { acompanaDemanda, expedienteDeLectura, mismoExpediente, movimientoDeCedula, procesoDeLectura, yaAgendado } from '@/lib/cedula/expediente';
import { nombrarResoluciones, resolucionesSinLeer } from '@/lib/cedula/archivos-sumados';
import { plazoQueFalta, type LecturaCedula } from '@/lib/cedula/lectura';
import { tomarCompartido, type ArchivoCompartido } from '@/lib/compartido';
import { analizarElCaso } from '@/lib/empezar-caso';
import { MODELOS } from '@/lib/escritos/modelos';
import { diasEntre, formatoCorto, formatoDiaSemana, hoyISO, leerFecha, marcaDeEntrada } from '@/lib/fechas';
import { fechaLarga, regimenesDe, tienePlazos } from '@/lib/plazos';
import { plazosComunes, regimenDelExpediente, regimenDeTdf } from '@/lib/vencimientos';
import { normalizar } from '@/lib/tesauro';
import { opciones } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';
import { useMiJurisdiccion } from '@/lib/useMiJurisdiccion';

const NUEVO = 'nuevo';
/** En las provincias: lo que no está entre las notificaciones previstas se busca en la lista de plazos. */
const DE_LA_LISTA = 'lista';
/** Cuántos expedientes se ven antes de buscar. */
const A_LA_VISTA = 5;

type Guardado = CedulaCargada & {
  /** Lo que se agendó, tal como quedó. */
  renglones: { texto: string; fecha: string | null }[];
  escrito: { modelo: string; regla: string; notificado: string } | null;
  despues: string | null;
  /** Con lo que empieza el análisis. */
  relato: string;
};

/**
 * El abogado dice en qué expediente, qué le notificaron y cuándo; la app propone
 * qué hacer, hasta cuándo y con qué norma, y agenda todo de una vez. Si sube el
 * PDF o la foto, la IA completa esos datos y el abogado los revisa.
 * En el celular va por pasos; en la computadora, todo a la vista.
 */
export function LlegoCedula({ expedienteInicial, compartida }: { expedienteInicial?: string; /** Llegó con «Compartir» desde otra app. */ compartida?: boolean }) {
  const { datos, error } = useCarga(expedientesYCasos);
  const [archivo] = useState(() => (compartida ? tomarCompartido() : null));
  const [leida, setLeida] = useState<{ l: LecturaCedula; archivos: ArchivoCompartido[]; n: number } | null>(null);
  const [comoLlego, setComoLlego] = useState<ComoLlego | null>(null);
  if (!datos) {
    return (
      <Pantalla titulo="Llegó una cédula">{error ? <Aviso texto={error} /> : <Cargando />}</Pantalla>
    );
  }
  // Cada cédula arma la pantalla de nuevo, con lo que se leyó ya puesto. Al sumarle la resolución queda lo ya completado.
  return (
    <Flujo
      key={leida?.n ?? 0}
      datos={datos}
      expedienteInicial={expedienteInicial}
      archivo={archivo}
      lectura={leida?.l ?? null}
      leidos={leida?.archivos ?? []}
      comoLlego={comoLlego}
      alElegirComo={setComoLlego}
      alLeer={(l, archivos, suma) => {
        // La que llegó con «Compartir» se lee antes de preguntar.
        setComoLlego((c) => c ?? comoParece(l));
        setLeida((x) => ({ l, archivos, n: (x?.n ?? 0) + (suma ? 0 : 1) }));
      }}
    />
  );
}

function Flujo({
  datos,
  expedienteInicial,
  archivo,
  lectura,
  leidos,
  comoLlego,
  alElegirComo,
  alLeer,
}: {
  datos: CargadoEnLaApp;
  expedienteInicial?: string;
  archivo: ArchivoCompartido | null;
  lectura: LecturaCedula | null;
  leidos: ArchivoCompartido[];
  comoLlego: ComoLlego | null;
  alElegirComo: (c: ComoLlego) => void;
  alLeer: (l: LecturaCedula, archivos: ArchivoCompartido[], suma: boolean) => void;
}) {
  const escritorio = useEscritorio();
  const { height: alto } = useWindowDimensions();
  const hoy = hoyISO();
  const leido = lectura ? expedienteDeLectura(lectura) : null;
  const delNumero = (e: { numero: string | null; caratula: string }) => !!leido && mismoExpediente(leido, e);
  const activos = datos.expedientes.filter((e) => e.estado === 'activo' || e.id === expedienteInicial || delNumero(e));
  const hallados = activos.filter(delNumero);
  // Con más de uno del mismo número (juzgados distintos), elige el abogado.
  const alEmpezar = expedienteInicial ?? (hallados.length === 1 ? hallados[0].id : activos.length === 0 || (leido && hallados.length === 0) ? NUEVO : null);
  // Si la cédula es de una justicia y el plazo leído de otra, el plazo no se usa.
  const justicia = lectura?.jurisdiccion ?? null;
  const reglaLeida = justicia === 'tdf' ? (lectura?.regla ?? null) : null;
  const fueroLeido = lectura && (justicia ?? 'tdf') === 'tdf' ? procesoDeLectura(lectura) : null;
  const otra = lectura?.reglaDeOtra ?? null;
  const reglaDeOtra = otra && justicia && regimenesDe(justicia).some((r) => r.id === otra.regimenId) ? otra : null;
  /** La notificación que se leyó, si está entre las del fuero de ese expediente. */
  const ubicar = (id: string | null): Ubicada | null => {
    if (!id) return null;
    return ubicarLeida(id) ?? (lectura && !lectura.regla && !lectura.reglaDeOtra && acompanaDemanda(lectura) ? { tipoId: 'demanda', respuesta: null, opcion: 0, sugerida: true } : null);
  };
  const ubicarLeida = (id: string): Ubicada | null => {
    const e = datos.expedientes.find((x) => x.id === id);
    if (reglaDeOtra && (!e || regimenDelExpediente(e)?.id === reglaDeOtra.regimenId)) return ubicarEnRegimen(reglaDeOtra.regimenId, reglaDeOtra.id);
    if (!reglaLeida || (e && e.jurisdiccion !== 'tdf')) return null;
    return ubicarRegla(e ? procesoDe(e) : (fueroLeido ?? 'civil'), reglaLeida.id);
  };
  const [ubicada] = useState(() => ubicar(alEmpezar));

  const [paso, setPaso] = useState<'completar' | 'propuesta'>('completar');
  const [elegido, setElegido] = useState<string | null>(alEmpezar);
  const [busqueda, setBusqueda] = useState(hallados.length > 1 ? (leido?.numero ?? '') : '');
  const [procesoElegido, setProceso] = useState<Proceso | null>(alEmpezar === NUEVO ? fueroLeido : null);
  const [tipoId, setTipoId] = useState<string | null>(ubicada?.tipoId ?? null);
  const [respuestaElegida, setRespuesta] = useState<number | null>(respuestaUbicada(ubicada));
  const [sugerida, setSugerida] = useState(ubicada?.sugerida ?? false);
  const [opcion, setOpcion] = useState(ubicada?.opcion ?? 0);
  const [indicaRecursos, setIndica] = useState(true);
  const [fecha, setFecha] = useState(lectura ? formatoCorto(lectura.fechaDisponible ?? lectura.fechaNotificacion) : '');
  const [queFecha, setQueFecha] = useState<QueFecha | null>(lectura?.fechaDisponible ? 'disponible' : lectura?.fechaNotificacion ? 'notificada' : null);
  const electronica = comoLlego === 'electronica';
  const [queNotifican, setQueNotifican] = useState(lectura ? movimientoDeCedula(lectura).titulo : '');
  const [regimenElegido, setRegimen] = useState<string | null>(alEmpezar === NUEVO ? (reglaDeOtra?.regimenId ?? null) : null);
  const [audiencia, setAudiencia] = useState('');
  const [hora, setHora] = useState('');
  const [dictado, setDictado] = useState('');
  const [dias, setDias] = useState('');
  const [sinTareas, setSinTareas] = useState<string[]>([]);
  /** Prefiere elegir la notificación de la lista en vez de confirmar los plazos leídos. */
  const [aMano, setAMano] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState<Guardado | null>(null);

  const expediente = activos.find((e) => e.id === elegido) ?? null;
  const esNuevo = elegido === NUEVO;
  const { datos: delCaso } = useCarga(async () => (expediente ? vencimientosDelCaso(expediente.caso_id) : []), expediente?.id ?? '');
  const proceso: Proceso = procesoElegido ?? (expediente ? procesoDe(expediente) : 'civil');
  const mia = useMiJurisdiccion();
  const misProvincias = [...new Set([...(mia ? [mia] : []), ...datos.expedientes.map((e) => e.jurisdiccion)])];
  const [provinciaNueva, setProvinciaNueva] = useState<Jurisdiccion | null>(lectura?.jurisdiccion ?? null);
  const jurisdiccionNueva = provinciaNueva ?? mia ?? 'tdf';
  const lector = useLectorDeCedula({ inicial: archivo, lectura, leidos, comoLlego, provincias: misProvincias, alLeer });
  const nuevo = useExpedienteNuevo(datos, {
    jurisdiccion: jurisdiccionNueva,
    inicial: { caratula: '', numero: '', organismo: '', ...leido, tipo: (proceso === 'administrativo' || regimenElegido?.endsWith('-administrativo')) ? 'administrativo' : 'judicial' },
    sinTipo: true,
  });

  const tipoProceso = expediente?.tipo_proceso ?? null;
  const caratula = expediente?.caratula ?? (esNuevo ? nuevo.caratula : '');
  const jurisdiccion = expediente?.jurisdiccion ?? (esNuevo ? jurisdiccionNueva : 'tdf');
  const deOtra = jurisdiccion !== 'tdf' && tienePlazos(jurisdiccion);
  const regimenPropio = expediente ? regimenDelExpediente(expediente) : null;
  const regimenId = regimenElegido ?? (deOtra ? (regimenPropio ?? regimenesDe(jurisdiccion)[0]).id : 'civil');
  const plazo = usePlazo(regimenId, { desde: null });
  // Fuera de Tierra del Fuego, los fueros que todavía no tienen sus notificaciones van con la lista de plazos.
  const deLaProvincia = deOtra ? tiposDelRegimen(regimenId) : null;
  const porLista = deOtra && (!deLaProvincia || tipoId === DE_LA_LISTA);
  const tipos = deOtra ? (deLaProvincia ?? []) : tiposDe(proceso);
  const tipo = tipos.find((t) => t.id === tipoId) ?? null;
  const respuestas = tipo ? (deOtra ? tipo.respuestas : respuestasDe(tipo, proceso)) : [];
  // -1: falta un dato y se pregunta.
  const sinSaber = sugerida && !deOtra && !tipoProceso && respuestas.length > 1 && !respuestas.some((r) => r.caratula?.test(caratula));
  const respuesta = respuestaElegida ?? (!tipo ? 0 : sinSaber ? -1 : deOtra ? respuestaSegura(tipo, tipoProceso, caratula) : respuestaInicial(tipo, proceso, tipoProceso, caratula));
  const opcionesTipo = respuestas[respuesta]?.opciones ?? [];
  const judicial = !tipo?.administrativa && (deOtra ? plazo.regimen.tipoDias === 'habiles_judiciales' : jurisdiccion === 'tdf' && proceso !== 'administrativo');
  const deJusticia = deOtra ? plazo.regimen.jurisdiccion : 'tdf';
  const elegirQueFecha = judicial && electronica && preguntaQueFecha(deJusticia);
  const corre = judicial
    ? desdeCuandoCorre({ jurisdiccion: deJusticia, fecha: leerFecha(fecha), electronica, queFecha, hoy, caratula })
    : { fecha: leerFecha(fecha) ?? '', avisos: [] as string[] };
  /** Desde cuándo corre el plazo: en las electrónicas no siempre es el día que se cargó. */
  const notificacion = 'falta' in corre ? null : corre.fecha || null;
  const desdeDelPlazo = notificacion ? formatoCorto(notificacion) : '';
  if (deOtra && plazo.desde !== desdeDelPlazo) plazo.setDesde(desdeDelPlazo);
  // Si la cédula fija varios plazos, o uno que no es una de las notificaciones previstas, se confirman uno por uno.
  const leidosDelActo = lectura?.plazos ?? [];
  const enLista = !!elegido && !aMano && leidosDelActo.length > 0 && (leidosDelActo.length > 1 || !ubicarLeida(elegido) || leidosDelActo[0].dias === null);
  const rol = expediente ? expediente.rol_cliente : esNuevo ? nuevo.rol : null;
  const varios = usePlazosLeidos({
    plazos: leidosDelActo,
    rol,
    proceso: deOtra ? 'civil' : proceso,
    regimen: deOtra ? plazo.regimen : jurisdiccion === 'tdf' ? regimenDeTdf(proceso) : null,
    notificacion: notificacion && (notificacion <= hoy || elegirQueFecha) ? notificacion : null,
    hoy,
  });
  // Se sumó la resolución: entra lo nuevo y queda lo que ya se había completado.
  const [aplicada, setAplicada] = useState(lectura);
  if (lectura && lectura !== aplicada) {
    setAplicada(lectura);
    const id = elegido ?? alEmpezar;
    if (!elegido) setElegido(alEmpezar);
    if (id === NUEVO) {
      if (!procesoElegido) setProceso(fueroLeido);
      if (!regimenElegido) setRegimen(reglaDeOtra?.regimenId ?? null);
    }
    const u = ubicar(id);
    if (u) {
      cambiarTipo(u.tipoId);
      setSugerida(u.sugerida ?? false);
      setRespuesta(respuestaUbicada(u));
      setOpcion(u.opcion);
    }
    if (lectura.plazos.length > 0) setDias('');
    if (!fecha.trim() && (lectura.fechaDisponible || lectura.fechaNotificacion)) {
      setFecha(formatoCorto(lectura.fechaDisponible ?? lectura.fechaNotificacion));
      setQueFecha(lectura.fechaDisponible ? 'disponible' : 'notificada');
    }
    if (!queNotifican.trim() || (aplicada && queNotifican === movimientoDeCedula(aplicada).titulo)) setQueNotifican(movimientoDeCedula(lectura).titulo);
    setAMano(false);
    varios.reiniciar();
  }
  const cruda = 'falta' in corre
    ? corre
    : porLista
    ? !notificacion
      ? { falta: 'Escribí la fecha de notificación como dd/mm/aaaa.' }
      : notificacion > hoy && !elegirQueFecha
        ? { falta: 'La fecha de notificación no puede ser posterior a hoy.' }
        : plazo.calculado && plazo.resultado
          ? proponerPlazo({ regimen: plazo.regimen, regla: plazo.regla, titulo: plazo.titulo, calculado: plazo.calculado, resultado: plazo.resultado, electronica, hoy })
          : { falta: plazo.esOtro && plazo.resultado ? 'Falta la norma del plazo para poder agendarlo.' : 'Elegí el plazo y acá aparece qué hacer.' }
    : jurisdiccion !== 'tdf' && !deOtra
    ? { falta: AVISO_OTRA_JURISDICCION }
    : tipo
    ? proponer({
        proceso: deOtra ? 'civil' : proceso,
        tipoProceso,
        caratula,
        tipo,
        regimen: deOtra ? plazo.regimen : undefined,
        respuesta,
        opcion,
        indicaRecursos,
        notificacion,
        audiencia: leerFecha(audiencia),
        dictado: leerFecha(dictado),
        hora,
        electronica,
        dias: dias.trim() ? Number(dias) : null,
        hoy,
      })
    : { falta: 'Elegí qué te notifican y acá aparece qué hacer.' };
  // Cómo se contó la electrónica va primero, en lugar de lo que el régimen pide calcular a mano.
  const propuesta: { falta: string } | Propuesta =
    'falta' in cruda || 'falta' in corre || !judicial
      ? cruda
      : { ...cruda, avisos: [...corre.avisos, ...(corre.avisos.length || !electronica ? sinAvisoElectronico(cruda.avisos) : cruda.avisos)] };
  const lista = 'falta' in propuesta ? null : propuesta;
  const repetidos = expediente
    ? (enLista ? varios.vencimientos : (lista?.vencimientos.slice(0, 1) ?? [])).flatMap((v) => yaAgendado(v, delCaso ?? [], expediente.id) ?? [])
    : [];
  const diasLeidos = lectura?.plazoEnDocumento ? diasEscritos(lectura.plazoEnDocumento) : null;
  const diasDeLaNorma = lista?.vencimientos[0].plazo_dias ?? null;
  const otroPlazoLeido = tipo && !dias.trim() && diasLeidos && diasDeLaNorma && diasLeidos !== diasDeLaNorma ? diasLeidos : null;
  const faltaExpediente = !elegido ? 'Elegí en qué expediente va.' : esNuevo ? nuevo.falta : null;

  const faltaFecha = !fecha.trim() && (enLista || !!tipo || porLista) ? 'Poné la fecha de notificación.' : null;
  const faltaPropuesta = 'falta' in propuesta ? (!elegido ? null : tipo || porLista || (jurisdiccion !== 'tdf' && !deOtra) ? propuesta.falta : 'Elegí qué te notifican.') : null;
  /** La cédula no dice el plazo: primero se ofrece sumar la resolución; escribir los días queda como segunda opción. */
  const pendientes = resolucionesSinLeer(lector.enlaces);
  const falta = lectura ? plazoQueFalta(lectura, leidos.length, pendientes.length) : null;
  const opcionElegida = opcionesTipo[opcion];
  const sinPlazo = falta === 'aparte' && !!elegido && !enLista && (porLista ? !plazo.reglaId : !tipo || (respuesta >= 0 && !opcionElegida?.reglaId && !opcionElegida?.audiencia && !dias.trim()));
  /** Todo lo que falta para agendar, junto, para no descubrirlo de a uno. */
  const faltantes = !comoLlego ? ['Decinos cómo te llegó la cédula.'] : enLista ? [...new Set([
    faltaExpediente,
    faltaFecha ?? ('falta' in corre ? corre.falta : !notificacion || (notificacion > hoy && !elegirQueFecha) ? 'La fecha de notificación tiene que ser válida y no posterior a hoy.' : null),
    ...varios.faltantes.filter((f) => f !== 'Poné la fecha de notificación.'),
    varios.vencimientos.length || varios.tareas.length || varios.faltantes.length ? null : 'No quedó ningún plazo para agendar.',
  ])].filter((x) => x !== null) : [
    faltaExpediente,
    respuesta < 0 && tipo?.pregunta ? `Contestá: ${tipo.pregunta}` : null,
    ...(sinPlazo
      ? [`Subir ${pendientes.length ? nombrarResoluciones(pendientes) : 'la resolución'}: la cédula no dice el plazo y tendría que estar ahí. Si no podés, ${porLista ? 'elegilo de la lista' : tipo ? 'escribí vos los días' : 'elegí qué te notifican'}.`, faltaFecha]
      : [faltaFecha ?? (respuesta < 0 && tipo ? null : faltaPropuesta)]),
  ].filter((x) => x !== null);

  function cambiarTipo(id: string | null) {
    setTipoId(id);
    setSugerida(false);
    setRespuesta(null);
    setOpcion(0);
    setIndica(true);
    setDias('');
    setSinTareas([]);
  }

  function elegirExpediente(id: string) {
    setElegido(id);
    setProceso(id === NUEVO ? fueroLeido : null);
    setRegimen(id === NUEVO ? (reglaDeOtra?.regimenId ?? null) : null);
    cambiarTipo(null);
    const u = ubicar(id);
    if (!u) return;
    setTipoId(u.tipoId);
    setSugerida(u.sugerida ?? false);
    setRespuesta(respuestaUbicada(u));
    setOpcion(u.opcion);
  }

  async function agendar(p: Propuesta) {
    if ((!tipo && !porLista) || !notificacion || faltaExpediente || !elegido) return;
    setGuardando(true);
    setError(null);
    const tareas = p.tareas.filter((t) => !sinTareas.includes(t.titulo));
    const movimiento = tipo && !porLista
      ? movimientoDe(tipo, p.respuesta, electronica, deOtra ? 'civil' : proceso)
      : { titulo: queNotifican.trim() || 'Notificación', descripcion: electronica ? 'Notificación electrónica.' : 'Notificación en papel.' };
    const modelo = MODELOS.find((m) => m.id === p.opcion.modelo);
    const aDonde = esNuevo ? nuevo.destino() : elegido;
    const exp = typeof aDonde === 'string' ? expediente : aDonde.expediente;
    try {
      const destino = await agendarCedula({
        fecha: notificacion,
        ...movimiento,
        vencimientos: p.vencimientos,
        tareas,
        ...(deOtra ? { fuero: esNuevo ? fueroDelRegimen(regimenId) : null, tipo_proceso: tramiteDe(p) } : esNuevo || procesoElegido ? datosDeProceso(proceso) : { fuero: null, tipo_proceso: null }),
        destino: aDonde,
      });
      setGuardado({
        ...destino,
        renglones: [
          ...(esNuevo ? [{ texto: 'Expediente creado', fecha: null }] : []),
          { texto: `Notificación anotada: ${movimiento.titulo}`, fecha: notificacion },
          ...p.vencimientos.map((v) => ({ texto: v.titulo, fecha: v.fecha })),
          ...tareas.map((t) => ({ texto: t.titulo, fecha: t.fecha })),
        ],
        escrito: modelo ? { modelo: modelo.id, regla: p.reglaDelEscrito, notificado: notificacion } : null,
        despues: p.despues,
        relato: relatoDeCedula({
          titulo: movimiento.titulo,
          notificacion,
          electronica,
          caratula: exp?.caratula ?? caratula,
          numero: exp?.numero ?? null,
          organismo: exp?.organismo ?? null,
          rol: exp?.rol_cliente ?? null,
          vencimientos: p.vencimientos,
        }),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  /** Los plazos confirmados de una cédula que fija varios. */
  async function agendarVarios() {
    if (!notificacion || faltantes.length > 0 || !elegido) return;
    setGuardando(true);
    setError(null);
    const titulo = queNotifican.trim() || 'Notificación';
    const aDonde = esNuevo ? nuevo.destino() : elegido;
    const exp = typeof aDonde === 'string' ? expediente : aDonde.expediente;
    const vencimientos = varios.vencimientos.map(({ desde, ...v }) => v);
    try {
      const destino = await agendarCedula({
        fecha: notificacion,
        titulo,
        descripcion: electronica ? 'Notificación electrónica.' : 'Notificación en papel.',
        vencimientos,
        tareas: varios.tareas,
        ...(deOtra ? { fuero: esNuevo ? fueroDelRegimen(regimenId) : null, tipo_proceso: null } : esNuevo || procesoElegido ? datosDeProceso(proceso) : { fuero: null, tipo_proceso: null }),
        destino: aDonde,
      });
      setGuardado({
        ...destino,
        renglones: [
          ...(esNuevo ? [{ texto: 'Expediente creado', fecha: null }] : []),
          { texto: `Notificación anotada: ${titulo}`, fecha: notificacion },
          ...vencimientos.map((v) => ({ texto: v.titulo, fecha: v.fecha })),
          ...varios.tareas.map((t) => ({ texto: t.titulo, fecha: t.fecha })),
        ],
        escrito: varios.escrito,
        despues: null,
        relato: relatoDeCedula({
          titulo,
          notificacion,
          electronica,
          caratula: exp?.caratula ?? caratula,
          numero: exp?.numero ?? null,
          organismo: exp?.organismo ?? null,
          rol: exp?.rol_cliente ?? null,
          vencimientos,
        }),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  if (guardado) return <Listo g={guardado} />;

  const casoDe = (e: { caso_id: string }) => datos.casos.find((c) => c.id === e.caso_id);
  const nombreDe = (e: (typeof activos)[number]) => {
    const caso = casoDe(e);
    const cliente = datos.clientes.find((c) => c.id === caso?.cliente_id)?.nombre;
    return [cliente, e.organismo, e.numero && `Exp. ${e.numero}`].filter(Boolean).join(' · ');
  };
  const q = normalizar(busqueda);
  const encontrados = activos.filter((e) => !q || normalizar(`${e.caratula} ${nombreDe(e)}`).includes(q));
  const visibles = encontrados.slice(0, A_LA_VISTA);

  // La cédula leída es de otro expediente que el que se abrió.
  const distinto =
    expediente && leido?.numero && expediente.numero && !delNumero(expediente)
      ? `La cédula dice «${leido.numero}» y este expediente tiene cargado «${expediente.numero}». Fijate que sea el mismo.`
      : null;

  const preguntaDelTipo = (
    <Selector
      etiqueta={tipo?.pregunta}
      opciones={respuestas.map((r, i) => ({ valor: String(i), etiqueta: r.texto }))}
      valor={respuesta < 0 ? null : String(respuesta)}
      onCambio={(v) => {
        setRespuesta(Number(v));
        setOpcion(0);
        setSinTareas([]);
      }}
    />
  );

  const avisoSugerida = sugerida && tipo ? <TextoSuave chico>Lo sugerimos porque la cédula acompaña una demanda. Si no es eso, elegí otra.</TextoSuave> : null;

  const pregunta = <PreguntaComoLlego valor={comoLlego} onCambio={alElegirComo} parece={lectura ? comoParece(lectura) : null} />;
  // Lo demás aparece al contestar; lo que llegó con «Compartir» ya se está leyendo.
  const formulario = !comoLlego && !archivo ? pregunta : (
    <>
      {pregunta}
      <SubirCedula lector={lector} lectura={lectura} comoLlego={comoLlego} sigue={!!comoLlego} />
      {lectura && comoLlego ? <ArchivosDeLaCedula lector={lector} comoLlego={comoLlego} falta={falta} /> : null}
      {lectura ? <LoQueLeimos lectura={lectura} esDeTdf={(elegido ? jurisdiccion : (mia ?? 'tdf')) === 'tdf'} /> : null}
      <Tarjeta style={{ gap: 12 }}>
        <Subtitulo>¿En qué expediente?</Subtitulo>
        {expediente ? (
          <Renglon titulo={expediente.caratula} detalle={nombreDe(expediente)} elegido />
        ) : (
          <>
            {activos.length > A_LA_VISTA ? (
              <Campo etiqueta="Buscar por carátula, cliente o número" value={busqueda} onChangeText={setBusqueda} />
            ) : null}
            {esNuevo ? null : visibles.map((e) => <Renglon key={e.id} titulo={e.caratula} detalle={nombreDe(e)} onPress={() => elegirExpediente(e.id)} />)}
            {!esNuevo && encontrados.length === 0 ? <TextoSuave>Ninguno coincide.</TextoSuave> : null}
            {!esNuevo && encontrados.length > visibles.length ? (
              <TextoSuave chico>Hay {encontrados.length - visibles.length} más: buscalos arriba.</TextoSuave>
            ) : null}
            <Renglon titulo="Es un expediente nuevo" detalle="Todavía no está en la app" elegido={esNuevo} onPress={() => elegirExpediente(NUEVO)} />
          </>
        )}
        {distinto ? <Aviso texto={distinto} /> : null}
        {expediente && delNumero(expediente) && !expedienteInicial ? <TextoSuave chico>Lo encontramos por lo que dice la cédula.</TextoSuave> : null}
        {(expediente || esNuevo) && activos.length > 0 ? (
          <Boton
            titulo="Elegir otro"
            variante="texto"
            chico
            onPress={() => {
              setElegido(null);
              setBusqueda('');
            }}
          />
        ) : null}
        {esNuevo ? <SelectorJurisdiccion etiqueta="Provincia" valor={jurisdiccionNueva} onCambio={(j) => { setProvinciaNueva(j); setRegimen(null); cambiarTipo(null); }} /> : null}
        {!deOtra && (esNuevo || expediente?.tipo === 'judicial') ? (
          <Selector
            etiqueta="Fuero"
            opciones={opciones(NOMBRE_PROCESO).filter((o) => esNuevo || o.valor !== 'administrativo')}
            valor={proceso}
            onCambio={(v) => {
              setProceso(v);
              cambiarTipo(null);
            }}
          />
        ) : null}
        {esNuevo ? nuevo.campos : null}
      </Tarjeta>

      {elegido && deOtra && (!enLista || esNuevo) ? (
        <Tarjeta style={{ gap: 16 }}>
          {esNuevo ? (
            <Selector
              etiqueta="Tipo de proceso"
              opciones={regimenesDe(jurisdiccion).map((r) => ({ valor: r.id, etiqueta: r.nombre }))}
              valor={regimenId}
              onCambio={(v) => {
                if (!v) return;
                setRegimen(v);
                cambiarTipo(null);
              }}
            />
          ) : null}
          {enLista ? null : <>
          <Subtitulo>¿Qué te notifican?</Subtitulo>
          {deLaProvincia ? (
            <Selector
              opciones={[...deLaProvincia.map((t) => ({ valor: t.id, etiqueta: t.titulo })), { valor: DE_LA_LISTA, etiqueta: 'Otra cosa' }]}
              valor={tipoId}
              onCambio={cambiarTipo}
            />
          ) : null}
          {porLista ? (
            <>
              <Campo etiqueta="Qué dice la cédula" value={queNotifican} onChangeText={setQueNotifican} placeholder="Ej.: Traslado de la demanda" />
              <SelectorDePlazo key={regimenId} plazo={plazo} comunes={plazosComunes(expediente, plazo.regimen)} sinFecha />
            </>
          ) : null}
          {avisoSugerida}
          {tipo && respuestas.length > 1 ? preguntaDelTipo : null}
          </>}
        </Tarjeta>
      ) : null}

      {elegido && !enLista && jurisdiccion === 'tdf' ? (
        <Tarjeta style={{ gap: 16 }}>
          <Subtitulo>¿Qué te notifican?</Subtitulo>
          <Selector opciones={tiposDe(proceso).map((t) => ({ valor: t.id, etiqueta: t.titulo }))} valor={tipoId} onCambio={cambiarTipo} />
          {avisoSugerida}
          {tipo && respuestas.length > 1 ? preguntaDelTipo : null}
          {tipo?.id === 'acto' ? (
            <Selector
              etiqueta={respuestas[respuesta].agotaVia ? '¿Avisa que se cerró la vía administrativa?' : '¿Dice qué recursos podés presentar?'}
              opciones={[
                { valor: 'si', etiqueta: 'Sí' },
                { valor: 'no', etiqueta: 'No' },
              ]}
              valor={indicaRecursos ? 'si' : 'no'}
              onCambio={(v) => setIndica(v === 'si')}
            />
          ) : null}
        </Tarjeta>
      ) : null}

      {enLista || tipo || (elegido && porLista) ? (
        <Tarjeta style={{ gap: 16 }}>
          <Subtitulo>¿Cuándo te notificaron?</Subtitulo>
          <Campo
            etiqueta={elegirQueFecha ? 'Fecha' : judicial && electronica && 'avisos' in corre && corre.avisos.length ? 'Día en que quedó disponible' : 'Fecha de notificación'}
            value={fecha}
            onChangeText={setFecha}
            placeholder="dd/mm/aaaa"
            keyboardType="numbers-and-punctuation"
          />
          {fecha ? null : (
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Fue hoy" variante="secundario" chico onPress={() => setFecha(formatoCorto(hoy))} />
            </View>
          )}
          {elegirQueFecha ? (
            <Selector
              etiqueta="Esa fecha, ¿qué es?"
              opciones={[
                { valor: 'disponible', etiqueta: 'El día en que quedó disponible' },
                { valor: 'notificada', etiqueta: 'Ya es la de notificación' },
              ]}
              valor={queFecha}
              onCambio={setQueFecha}
            />
          ) : null}
          {!enLista && deOtra && correDesdeElDictado(opcionesTipo[opcion]) ? (
            <Campo
              etiqueta="Día en que se dictó la resolución"
              value={dictado}
              onChangeText={setDictado}
              placeholder="dd/mm/aaaa"
              keyboardType="numbers-and-punctuation"
            />
          ) : null}
          {enLista || porLista || !opcionesTipo.length ? null : opcionesTipo[opcion]?.audiencia ? (
            <>
              <Campo
                etiqueta="Día de la audiencia"
                value={audiencia}
                onChangeText={setAudiencia}
                placeholder="dd/mm/aaaa"
                keyboardType="numbers-and-punctuation"
              />
              <Campo etiqueta="Hora" value={hora} onChangeText={setHora} placeholder="Ej.: 10:00" keyboardType="numbers-and-punctuation" />
            </>
          ) : (
            <Campo
              etiqueta={opcionesTipo[opcion]?.reglaId ? 'Otro plazo, en días (solo si la cédula fija uno)' : '¿Cuántos días hábiles da?'}
              value={dias}
              onChangeText={setDias}
              keyboardType="number-pad"
            />
          )}
        </Tarjeta>
      ) : null}

      {enLista ? varios.formulario : null}
      {elegido && leidosDelActo.length > 0 && (enLista || aMano) ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo={aMano ? 'Volver a los plazos leídos' : 'Elegir yo qué me notifican'} variante="texto" chico onPress={() => setAMano(!aMano)} />
        </View>
      ) : null}
    </>
  );

  const plan = enLista ? (
    <>
      {varios.resumen}
      {'avisos' in corre && corre.avisos.map((a) => <Aviso key={a} texto={a} tono="primario" />)}
    </>
  ) : (
    <>
      {otroPlazoLeido ? (
        <Aviso texto={`La cédula dice «${lectura?.plazoEnDocumento}» y la norma da ${diasDeLaNorma} días. Si el juez fijó ese plazo, escribí ${otroPlazoLeido} en «Otro plazo».`} />
      ) : null}
      {opcionesTipo.length > 1 ? (
        <Selector
          etiqueta="Qué presentar"
          opciones={opcionesTipo.map((o, i) => ({ valor: String(i), etiqueta: o.titulo }))}
          valor={String(opcion)}
          onCambio={(v) => {
            setOpcion(Number(v));
            setSinTareas([]);
          }}
        />
      ) : null}
      {lista ? (
        <Plan
          p={lista}
          hoy={hoy}
          sinTareas={sinTareas}
          onTarea={(t) => setSinTareas(sinTareas.includes(t) ? sinTareas.filter((x) => x !== t) : [...sinTareas, t])}
        />
      ) : null}
    </>
  );

  /** Va siempre a la vista: agenda, o dice qué falta para poder hacerlo. */
  const cierre = (
    <>
      {faltantes.length > 0 ? (
        <Tarjeta style={{ gap: 6 }}>
          <Subtitulo>Para agendar falta</Subtitulo>
          {faltantes.map((f) => (
            <TextoSuave key={f}>• {f}</TextoSuave>
          ))}
          {sinPlazo && lectura ? (
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Elegir archivos" variante="secundario" chico cargando={lector.leyendo} onPress={() => lector.elegirParaSumar()} />
            </View>
          ) : null}
        </Tarjeta>
      ) : null}
      {repetidos.map((repetido) => (
        <Aviso
          key={repetido.id}
          texto={`Este expediente ya tiene agendado «${repetido.titulo}» para el ${formatoCorto(repetido.fecha)}. Si es la misma notificación, no la agendes de nuevo.`}
        />
      ))}
      {aMano && leidosDelActo.length > 1 ? <Aviso texto={`La cédula nombra ${leidosDelActo.length} plazos y así se agenda solo el que elijas. Los otros cargalos aparte.`} /> : null}
      {pendientes.length > 0 && !sinPlazo ? <Aviso texto={`Sin leer ${nombrarResoluciones(pendientes)}, puede faltar algún plazo.`} /> : null}
      {error ? <Aviso texto={error} /> : null}
      <Boton titulo="Agendar todo" cargando={guardando} deshabilitado={(!enLista && !lista) || faltantes.length > 0} onPress={() => (enLista ? agendarVarios() : lista && agendar(lista))} />
      {enLista || lista ? <TextoSuave chico>La app propone fechas con su norma. El control del plazo es siempre del profesional.</TextoSuave> : null}
    </>
  );

  if (escritorio) {
    return (
      <Pantalla doble titulo="Llegó una cédula" detalle={<TextoSuave>Subí la cédula o decí qué te notifican, y agendá todo de una vez.</TextoSuave>}>
        <Columnas
          izquierda={formulario}
          derecha={
            <>
              {(enLista ? varios.resumen : lista || opcionesTipo.length > 1) ? (
                <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 12 }}>
                  {plan}
                </ScrollView>
              ) : null}
              <View style={{ gap: 12 }}>{cierre}</View>
            </>
          }
          estiloDerecha={{ ...PEGADO, maxHeight: alto - ALTO_DE_LA_BARRA }}
        />
      </Pantalla>
    );
  }
  if (paso === 'propuesta') {
    return (
      <Pantalla titulo="Qué hacer" sobre={expediente?.caratula ?? 'Expediente nuevo'} vista="propuesta">
        {plan}
        {cierre}
        <Boton titulo="Volver a los datos" variante="secundario" onPress={() => setPaso('completar')} />
      </Pantalla>
    );
  }
  // Lo que falta del formulario se dice acá, para no pasar a una pantalla vacía.
  return (
    <Pantalla titulo="Llegó una cédula" vista="completar">
      {formulario}
      {faltantes.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Para seguir falta</Text>
          {faltantes.map((f) => (
            <TextoSuave key={f}>• {f}</TextoSuave>
          ))}
          {sinPlazo && lectura ? (
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Elegir archivos" variante="secundario" chico cargando={lector.leyendo} onPress={() => lector.elegirParaSumar()} />
            </View>
          ) : null}
        </View>
      ) : null}
      <Boton titulo="Ver qué hacer" deshabilitado={faltantes.length > 0} onPress={() => setPaso('propuesta')} />
    </Pantalla>
  );
}

/** En la computadora, qué hacer y el botón quedan fijos mientras se completa lo de al lado. */
const PEGADO = { position: 'sticky', top: 16 } as unknown as ViewStyle;
/** La barra de arriba, el cartel de la copia de prueba y los márgenes. */
const ALTO_DE_LA_BARRA = 130;

/** Qué se notifica, según la lectura. `sugerida`: la cédula no trae el plazo y se deduce de lo que acompaña. */
type Ubicada = { tipoId: string; respuesta: number | null; opcion: number; sugerida?: boolean };

/** Si se sabe la notificación pero no el trámite, queda para preguntar. */
const respuestaUbicada = (u: Ubicada | null) => (u && u.respuesta !== null && u.respuesta >= 0 ? u.respuesta : null);

/** El trámite que eligió el abogado, para no volver a preguntarlo. Null si la respuesta sirve para varios. */
const tramiteDe = (p: Propuesta) => (typeof p.respuesta.tipoProceso === 'string' ? p.respuesta.tipoProceso : null);

/** Cómo se guarda el fuero de un expediente nuevo de otra provincia, para no volver a preguntarlo. */
function fueroDelRegimen(id: string): string | null {
  if (id.endsWith('-administrativo')) return null;
  if (id.endsWith('-laboral')) return 'Laboral';
  if (id.endsWith('-familia')) return 'Familia';
  if (id.endsWith('-consumo')) return 'Consumo';
  if (id.endsWith('-contencioso')) return 'Contencioso administrativo';
  return 'Civil y comercial';
}

function Plan({
  p,
  hoy,
  sinTareas,
  onTarea,
}: {
  p: Propuesta;
  hoy: string;
  sinTareas: string[];
  onTarea: (titulo: string) => void;
}) {
  const [principal, ...otros] = p.vencimientos;
  const faltan = diasEntre(hoy, principal.fecha);
  const cuanto =
    faltan < 0 ? 'Ya venció' : faltan === 0 ? 'Es hoy' : faltan === 1 ? 'Es mañana' : `Faltan ${faltan} días corridos`;
  const modelo = MODELOS.find((m) => m.id === p.opcion.modelo);
  const dia = fechaLarga(principal.fecha);
  return (
    <>
      <Tarjeta urgente style={{ gap: 8 }}>
        <Rotulo>{p.calculo ? `${principal.titulo}: vence el` : principal.titulo}</Rotulo>
        <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: color.urgente }}>{dia.charAt(0).toUpperCase() + dia.slice(1)}</Text>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{cuanto}</Text>
        <TextoSuave>{p.cuenta}</TextoSuave>
        {p.fuente ? <EnlaceNorma norma={p.fuente.norma} url={p.fuente.url} /> : null}
        {p.calculo?.gracia ? (
          <TextoSuave chico>
            Plazo de gracia: {fechaLarga(p.calculo.gracia.fecha)}, {p.calculo.gracia.detalle} ({p.calculo.gracia.fuente.norma}).
          </TextoSuave>
        ) : null}
        {otros.map((v) => (
          <View key={v.titulo} style={{ borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 8, gap: 2 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{v.titulo}</Text>
            <TextoSuave>
              {fechaLarga(v.fecha)} ({v.norma?.split('. Cómputo')[0]})
            </TextoSuave>
          </View>
        ))}
      </Tarjeta>
      {p.avisos.map((a) => (
        <Aviso key={a} texto={a} tono="primario" />
      ))}
      {p.calculo ? <Recorrido resultado={p.calculo} /> : null}

      <Tarjeta style={{ gap: 4 }}>
        <Subtitulo>Tareas</Subtitulo>
        {p.tareas.map((t) => (
          <Casilla
            key={t.titulo}
            texto={`${t.titulo} · ${formatoDiaSemana(t.fecha)}`}
            marcada={!sinTareas.includes(t.titulo)}
            onCambio={() => onTarea(t.titulo)}
          />
        ))}
      </Tarjeta>
      {modelo ? (
        <Tarjeta style={{ gap: 4 }}>
          <Subtitulo>Escrito</Subtitulo>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{modelo.titulo}</Text>
          <TextoSuave chico>Al agendar lo podés abrir con los datos del expediente, la norma y los tuyos ya puestos.</TextoSuave>
        </Tarjeta>
      ) : null}
    </>
  );
}

function Listo({ g }: { g: Guardado }) {
  const irA = { clienteId: g.cliente_id, casoId: g.caso_id, id: g.expediente_id };
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analizar() {
    setAbriendo(true);
    setError(null);
    try {
      await analizarElCaso(g.cliente_id, g.caso_id, g.relato);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAbriendo(false);
    }
  }

  return (
    <Pantalla titulo="Listo" vista="listo">
      <Tarjeta style={{ gap: 10 }}>
        <Subtitulo>Quedó agendado</Subtitulo>
        {g.renglones.map((r, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <Icono nombre="bien" tam={18} tinta={color.okFuerte} />
            <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{r.texto}</Text>
            {r.fecha ? <Text style={{ fontSize: 14, lineHeight: 21, color: color.textoSuave }}>{formatoCorto(r.fecha)}</Text> : null}
          </View>
        ))}
      </Tarjeta>
      {error ? <Aviso texto={error} /> : null}
      <Boton titulo="Analizar el caso" cargando={abriendo} onPress={analizar} />
      <TextoSuave chico>Empieza con los datos de la cédula ya puestos. Ahí sumás los documentos que llegaron y lo que cuente el cliente.</TextoSuave>
      {g.escrito ? (
        <Boton
          titulo="Abrir el escrito"
          variante="secundario"
          onPress={() =>
            router.push(
              {
                pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]',
                params: { ...irA, escritoId: 'nuevo', modelo: g.escrito!.modelo, regla: g.escrito!.regla, notificado: g.escrito!.notificado },
              },
              { withAnchor: true },
            )
          }
        />
      ) : null}
      <Boton
        titulo="Ir al expediente"
        variante="secundario"
        onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]', params: irA }, { withAnchor: true })}
      />
      <Boton titulo="Cargar otra cédula" variante="texto" onPress={() => router.setParams({ expediente: undefined, compartida: undefined, nueva: marcaDeEntrada() })} />
      {g.despues ? (
        <Tarjeta style={{ gap: 4 }}>
          <Subtitulo>Qué sigue</Subtitulo>
          <TextoSuave>{g.despues}</TextoSuave>
        </Tarjeta>
      ) : null}
    </Pantalla>
  );
}

function EnlaceNorma({ norma, url }: { norma: string; url: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url)}>
      <Text style={{ fontSize: 14, color: color.primario, textDecorationLine: 'underline' }}>{norma}</Text>
    </Pressable>
  );
}
