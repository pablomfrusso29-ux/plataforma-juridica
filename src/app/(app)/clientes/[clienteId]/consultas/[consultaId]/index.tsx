// El recorrido del caso, en una sola pantalla y con un solo camino: entrevista,
// problemas, reunir, evaluar y actuar. La IA saca los datos, propone y redacta;
// el abogado valida en cada paso. Abajo hay siempre un solo botón destacado con
// lo que sigue. Se completa a medida que el servidor avanza, sin bloquear.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CaminoCorto } from '@/components/camino/CaminoCorto';
import { TarjetaConfirmar } from '@/components/consulta/PasoProblema';
import { Icono } from '@/components/Icono';
import { ProblemaSinIA } from '@/components/ProblemaSinIA';
import { Escrito } from '@/components/recorrido/Actuar';
import { Confirmar } from '@/components/recorrido/Confirmar';
import { CuadroDemanda } from '@/components/recorrido/CuadroDemanda';
import { CasoAlCostado } from '@/components/recorrido/CasoAlCostado';
import { CargarRelato } from '@/components/recorrido/Entrevista';
import { Decisivas, QueCambio } from '@/components/recorrido/Decisivas';
import { LosPapeles } from '@/components/recorrido/LosPapeles';
import { LoQueFaltaPreguntar } from '@/components/recorrido/Preguntas';
import { ProvinciaDelCaso } from '@/components/recorrido/ProvinciaDelCaso';
import { Borradores } from '@/components/recorrido/Borradores';
import { Evaluar, type Camino } from '@/components/recorrido/Evaluar';
import { Guia, PieDelPaso, ProveedorDeSecciones, Seccion, type NodoDeSeccion } from '@/components/recorrido/Guia';
import { Barra, Caja, Parrafo, TituloDelPaso } from '@/components/recorrido/piezas';
import { Escenarios } from '@/components/recorrido/Escenarios';
import { Estimado } from '@/components/recorrido/Estimado';
import { LiquidacionLaboral } from '@/components/recorrido/LiquidacionLaboral';
import { Revision } from '@/components/recorrido/Revision';
import { HablarDelAnalisis } from '@/components/recorrido/HablarDelAnalisis';
import { Reunir } from '@/components/recorrido/Reunir';
import { CargasPorRevisar, HojaDelCaso, useCargasDeRespuestas } from '@/components/Respuestas';
import { BotonSuave } from '@/components/secciones';
import { Pestanas } from '@/components/Pestanas';
import { EstadoDelArmado } from '@/components/Tablero';
import { color, noche, radio } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Cargando, Selector, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import {
  actualizarConclusion,
  actualizarConsulta,
  expedienteDelCaso,
  analizarConsulta,
  borrarConsulta,
  cambiarEstadoProblema,
  guardarCambiosDelCuadro,
  guardarDecisiones,
  guardarRespuestas,
  juntarProblemas,
  leerDatosLiquidacion,
  listarDocumentos,
  listarEntrevistas,
  obtenerTablero,
  pedirCuadro,
  pedirRedaccion,
  pedirTablero,
  vincularProblemaACaso,
} from '@/lib/datos';
import { hablaDePlata } from '@/lib/camino-corto';
import { preguntasPorContestar } from '@/lib/clases-preguntas';
import { COMO_SIEMPRE, type Eleccion, type RepartoDeReclamos } from '@/lib/como-se-hace';
import { cuadroEnCurso } from '@/lib/cuadro';
import { escritoDelCamino, hojaEnCurso } from '@/lib/hoja-cliente';
import { TITULO_PROVISORIO } from '@/lib/empezar-caso';
import { formatoCorto, formatoLargo, hoyISO } from '@/lib/fechas';
import { juntar, vanJuntos } from '@/lib/juntar-problemas';
import { llevaEscenarios } from '@/lib/escenarios';
import { separarPreguntas } from '@/lib/caso';
import { esPreguntaDeGastos } from '@/lib/gastos-del-hijo';
import { cuotaQueYaPaga, dejaLosAlimentos, estimadoDeLaIA, estimar, guardarEstimado, hayElegidos, leerEstimado, montosSinElegir, PREGUNTA_ESTIMADO, queSeEstima, respuestaDelEstimado, textoDeMontos, type Monto } from '@/lib/estimado';
import { leerDeTexto, liquidar, llevaLiquidacion, respuestaDeLiquidacion, SIN_REVISAR, textoDeLiquidacion } from '@/lib/liquidacion';
import { enMinuscula, parteActual, partesDeActuar, partesDeEntrevista, partesDeEvaluar, partesDeProblemas, partesDeReunir, type EstadoDelEscrito, type Parte } from '@/lib/guia-del-paso';
import { indicacionesDelEscrito } from '@/lib/pedido-escrito';
import { caminoConLasDos, conReclamos, demandasDelCaso, montosDelEscrito, repartoDelEscrito } from '@/lib/reclamos';
import { escritoQueSigue, fechaDelEncabezado } from '@/lib/que-hacer';
import {
  documentosPendientes,
  estaConfirmado,
  loConsigueElAbogado,
  pasoParaRetomar,
  pasoPedido,
  PASOS_RECORRIDO,
  relatoMasNuevo,
  sePuedeAbrir,
  type PasoRecorrido,
  type SituacionRecorrido,
} from '@/lib/recorrido';
import { buscarRedaccion } from '@/lib/redaccion';
import { avisoDeLectura, estadoDeFaltaSaber } from '@/lib/respuestas';
import { errorDelTablero, LEYENDA_IA, MINUTOS_REINTENTO, tableroEnCurso } from '@/lib/tablero';
import type { ModeloAnalisis, Problema } from '@/lib/tipos';
import { aceptarYAgendar, useAgendarPlazos } from '@/lib/useAgendarPlazos';
import { useCarga } from '@/lib/useCarga';
import { GASTOS, gastoDeAnalisis, gastoDeDatos, gastoDeEscrito } from '@/lib/saldoIA';
import { confirmarGasto } from '@/lib/useSaldoIA';

import { conDecision, conDefensa, defensasDelCaso, llevaDefensas } from '../../../../../../../supabase/functions/_shared/defensas';
import { leerPapeles } from '../../../../../../../supabase/functions/_shared/papeles';
import { conRevision, puntosDeRevision } from '../../../../../../../supabase/functions/_shared/revision';

/** Hay un solo botón para analizar, así que usa siempre el análisis más completo. */
const MODELO_DEL_ANALISIS: ModeloAnalisis = 'sonnet';

type Hoja = Parameters<typeof HojaDelCaso>[0]['inicial'] & { problemaId: string };

export default function RecorridoDelCaso() {
  const params = useLocalSearchParams<{
    clienteId: string;
    consultaId: string;
    paso?: string;
    apartado?: string;
    problemaId?: string;
    escritoId?: string;
    tipo?: string;
  }>();
  const { clienteId, consultaId } = params;
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [tablero, audios, documentos] = await Promise.all([obtenerTablero(consultaId), listarEntrevistas({ consultaId }), listarDocumentos(consultaId)]);
    if (!tablero) return null;
    const casos = [tablero.consulta.caso_id, ...tablero.problemas.map((p) => p.caso_id)].filter((x): x is string => !!x);
    const expediente = await expedienteDelCaso([...new Set(casos)]);
    return { ...tablero, audios, documentos, expediente, delExpediente: expediente?.jurisdiccion ?? null };
  }, consultaId);
  const ancha = useEscritorio();
  const [ahora, setAhora] = useState(() => Date.now());
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [pasoElegido, setPaso] = useState<PasoRecorrido | null>(() => (params.escritoId ? 5 : pasoPedido(params.paso, params.apartado)));
  const [elegidoId, setElegidoId] = useState<string | null>(params.problemaId ?? null);
  /** Se está haciendo lo del botón de abajo. */
  const [avanzando, setAvanzando] = useState(false);
  /** En el paso 1: primero lo que dicen los papeles, después lo que hay que preguntar. */
  const [parte, setParte] = useState<'papeles' | 'preguntas'>('papeles');
  const [relato, setRelato] = useState<string | null>(null);
  const [agregando, setAgregando] = useState(false);
  /** Un solo análisis y un solo escrito para todos, o uno por problema. Null: lo que propone la app. */
  const [juntosElegido, setJuntos] = useState<boolean | null>(null);
  const [verDescartados, setVerDescartados] = useState(false);
  const [hoja, setHoja] = useState<Hoja | null>(null);
  const [casoAbierto, setCasoAbierto] = useState(false);
  /** «Todo el caso»: los cinco pasos. Los enlaces a un paso o a un escrito abren ahí; si no, va el camino corto. */
  const [verTodo, setVerTodo] = useState(!!(params.paso || params.apartado || params.escritoId || params.tipo));
  /** El camino que tomó el abogado en cada problema; si no tomó ninguno, el que propone el análisis. */
  const [caminos, setCaminos] = useState<Record<string, Camino>>(() => {
    const r = buscarRedaccion(params.tipo);
    return r && params.problemaId ? { [params.problemaId]: { escrito: r.id, paso: r.titulo } } : {};
  });
  /** Antes de redactar se muestra cómo se va a hacer. Guarda el camino con que se entró. */
  const [porConfirmar, setPorConfirmar] = useState<{ problemaId: string; camino: Camino } | null>(null);
  const [elecciones, setElecciones] = useState<Record<string, Eleccion>>({});
  const [actualizando, setActualizando] = useState(false);
  const [escritoElegido, setEscritoElegido] = useState<string | null>(params.escritoId || null);
  /** Problemas con un pedido de análisis en camino. */
  const [pidiendo, setPidiendo] = useState<string[]>([]);
  const desplazable = useRef<ScrollViewInstance>(null);
  /** Cambia cada vez que hay que volver arriba sin cambiar de paso. */
  const [subidas, setSubidas] = useState(0);
  const subir = () => setSubidas((n) => n + 1);
  /** La parte de la guía que tocó el abogado en este paso. `vez` cambia para volver a llevar la pantalla. */
  const [parteElegida, setParteElegida] = useState<{ id: string; vez: number } | null>(null);
  const [resaltada, setResaltada] = useState<string | null>(null);
  const [delEscrito, setDelEscrito] = useState<EstadoDelEscrito | null>(null);
  const secciones = useRef(new Map<string, NodoDeSeccion>());
  const marco = useRef<NodoDeSeccion>(null);
  const corrido = useRef(0);
  const registrar = useCallback((id: string, nodo: NodoDeSeccion | null) => {
    if (nodo) secciones.current.set(id, nodo);
    else secciones.current.delete(id);
  }, []);
  const contexto = useMemo(() => ({ registrar, resaltada }), [registrar, resaltada]);

  const consulta = datos?.consulta;
  const problemas = useMemo(() => datos?.problemas ?? [], [datos]);
  useAgendarPlazos(problemas, (casoId) => (datos?.agendados ?? []).filter((v) => v.caso_id === casoId), recargar, setErrorAccion);
  const analizando =
    consulta?.analisis_estado === 'generando' &&
    !!consulta.analisis_iniciado_at &&
    ahora - new Date(consulta.analisis_iniciado_at).getTime() < MINUTOS_REINTENTO * 60_000;
  const cargas = useCargasDeRespuestas(datos?.cargas, ahora, recargar);
  const enCurso =
    cargas.enCurso ||
    analizando ||
    (datos?.audios ?? []).some((a) => a.estado === 'transcribiendo') ||
    problemas.some((p) => tableroEnCurso(p, ahora)) ||
    (datos?.cuadros ?? []).some((c) => cuadroEnCurso(c, ahora)) ||
    (datos?.hojas ?? []).some((h) => hojaEnCurso(h, ahora)) ||
    (datos?.escritos ?? []).some((e) => e.estado === 'generando');

  // Mientras el servidor trabaja, actualizar cada 5 segundos.
  useEffect(() => {
    if (!enCurso) return;
    const t = setInterval(() => {
      setAhora(Date.now());
      recargar();
    }, 5000);
    return () => clearInterval(t);
  }, [enCurso, recargar]);

  // Cada paso arranca desde arriba.
  useEffect(() => {
    desplazable.current?.scrollTo({ y: 0, animated: false });
  }, [pasoElegido, subidas]);

  // Al tocar una parte en la guía, la pantalla va hasta ahí y la marca un momento.
  useEffect(() => {
    if (!parteElegida?.vez) return;
    const { id } = parteElegida;
    // Espera a que la pestaña o la pantalla de esa parte esté dibujada.
    const ir = setTimeout(() => {
      const nodo = secciones.current.get(id);
      if (!nodo || !marco.current) return;
      setResaltada(id);
      marco.current.measureInWindow((_x, arriba) =>
        nodo.measureInWindow((_x2, y) => desplazable.current?.scrollTo({ y: Math.max(0, corrido.current + y - arriba - 16), animated: true })),
      );
    }, 80);
    const apagar = setTimeout(() => setResaltada(null), 2600);
    return () => {
      clearTimeout(ir);
      clearTimeout(apagar);
      setResaltada(null);
    };
  }, [parteElegida]);

  /** Devuelve si salió bien; el error queda a la vista. */
  async function intentar(f: () => Promise<unknown>): Promise<boolean> {
    setErrorAccion(null);
    let salioBien = true;
    try {
      await f();
    } catch (e) {
      salioBien = false;
      setErrorAccion(e instanceof Error ? e.message : String(e));
    } finally {
      await recargar();
    }
    return salioBien;
  }

  /** Lo del botón de abajo: mientras corre, no se puede tocar de nuevo. */
  async function avanzar(f: () => Promise<unknown>, despues?: () => void) {
    setAvanzando(true);
    const bien = await intentar(f);
    setAvanzando(false);
    if (bien) despues?.();
  }

  if (cargando && !datos) {
    return (
      <View style={{ flex: 1, backgroundColor: color.fondo }}>
        <Cargando />
      </View>
    );
  }
  if (error || !datos || !consulta) {
    return (
      <View style={{ flex: 1, backgroundColor: color.fondo, padding: 20 }}>
        <Aviso texto={error ?? 'El caso no existe o no tenés acceso.'} />
      </View>
    );
  }

  const hoy = hoyISO();
  const activos = problemas.filter((p) => p.estado !== 'descartado');
  const descartados = problemas.filter((p) => p.estado === 'descartado');
  const confirmados = activos.filter(estaConfirmado);
  const juntos = activos.length > 1 && (juntosElegido ?? vanJuntos(activos));
  const p = activos.find((x) => x.id === elegidoId) ?? confirmados[0] ?? activos[0] ?? null;
  const saberDe = (x: Problema) => (datos.respuestas ? estadoDeFaltaSaber(x, datos.respuestas) : null);
  const saber = p ? saberDe(p) : null;
  const armando = !!p && (tableroEnCurso(p, ahora) || pidiendo.includes(p.id));
  const audiosPendientes = datos.audios.some((a) => a.estado === 'pendiente' || a.estado === 'transcribiendo');
  const textoRelato = relato ?? consulta.relato ?? '';
  const sinLeer = datos.documentos.flatMap((d) => avisoDeLectura(d) ?? []);
  const hayMaterial = !!textoRelato.trim() || datos.documentos.length > 0 || datos.audios.some((a) => a.estado === 'lista');
  const escritos = p ? datos.escritos.filter((e) => e.problema_id === p.id) : [];
  const situacion: SituacionRecorrido = {
    hayMaterial,
    analizando,
    problemas: activos,
    problema: p,
    armando,
    faltan: p ? documentosPendientes(p).length + (saber?.pendientes.length ?? 0) : 0,
    escritos: escritos.length,
    presentado: escritos.some((e) => !!e.presentado_el),
  };
  // Al entrar se retoma donde quedó. Después el paso lo cambia solo el abogado.
  if (pasoElegido === null) setPaso(pasoParaRetomar(situacion));
  // Un enlace viejo o un problema recién sacado no abren un paso que todavía no corresponde.
  const paso: PasoRecorrido = pasoElegido && sePuedeAbrir(pasoElegido, situacion) ? pasoElegido : pasoParaRetomar(situacion);
  const listo = p?.tablero_estado === 'listo' && !armando;
  const propuesto = p && listo ? escritoQueSigue(p, hoy) : null;
  // Si el caso lleva alimentos y algo más, las dos demandas ya vienen elegidas.
  const sigue = p && propuesto ? caminoConLasDos(p, propuesto, hoy) : propuesto;
  const confirmado = p && listo && paso === 4 && porConfirmar?.problemaId === p.id ? porConfirmar : null;
  // Mientras se confirma siempre hay un camino, aunque falte elegir algo.
  const camino = p ? (caminos[p.id] ?? (listo ? escritoDelCamino(datos?.hojas?.find((h) => h.problema_id === p.id)) : null) ?? sigue ?? confirmado?.camino ?? null) : null;
  const eleccion = (p && elecciones[p.id]) || COMO_SIEMPRE;
  const porContestar = p && listo && saber ? preguntasPorContestar(p, saber) : { decisivas: [], otras: [] };
  const sinUsar = saber?.sinUsar ?? 0;
  const porDecidir = p && listo ? defensasDelCaso(p.estrategia, p.decisiones).filter((d) => d.por_decidir) : [];
  // Con todo contestado, o dicho que no se sabe, no queda nada para mostrar.
  const quedaContestar = porDecidir.length > 0 || sinUsar > 0 || [...porContestar.decisivas, ...porContestar.otras].some((d) => saber?.pendientes.includes(d.pregunta));
  const redaccion = buscarRedaccion(camino?.escrito);
  const faltaDecidir = porDecidir.length > 0 && !!camino && llevaDefensas(p?.estrategia, camino.escrito);
  const escritoId = escritos.find((e) => e.id === escritoElegido)?.id ?? escritos[0]?.id ?? null;
  const elegirEscrito = (id: string | null) => {
    setEscritoElegido(id);
    setParteElegida(null);
  };
  const papeles = leerPapeles(consulta.datos_papeles);
  const analizadoAt = consulta.analizado_at ? Date.parse(consulta.analizado_at) : null;
  const papelesDespues = analizadoAt !== null && datos.documentos.some((d) => Date.parse(d.created_at) > analizadoAt);
  const relatoDespues = activos.length > 0 && !analizando && (papelesDespues || relatoMasNuevo(consulta, consulta.analizado_at));
  // Los casos sin papeles siguen con las preguntas a la vista, sin pestañas.
  const conPestanas = activos.length > 0 && datos.documentos.length > 0;
  const verPapeles = !conPestanas || parte === 'papeles';
  const verPreguntas = !conPestanas || parte === 'preguntas';
  const preguntasSinContestar = activos.reduce((n, x) => n + (saberDe(x)?.pendientes.length ?? 0), 0);
  const revision = p && datos.respuestas ? puntosDeRevision({ papeles, clases: p.clases_preguntas, respuestas: datos.respuestas.filter((r) => r.problema_id === p.id), decisiones: p.decisiones }) : [];
  const sinDecidir = revision.filter((x) => !x.elegida).length;
  const puntosDelEscrito = (puntos: typeof revision) => p ? <Revision key={`r${p.id}`} puntos={puntos} onDecidir={(punto, valor) => intentar(() => guardarDecisiones(p.id, conRevision(p.decisiones, punto, valor)))} /> : null;
  const contado = [consulta.relato?.trim(), ...datos.audios.map((a) => a.transcripcion?.trim())].filter(Boolean).join('\n\n');

  function irAPaso(n: PasoRecorrido) {
    setPaso(n);
    setPorConfirmar(null);
    setParteElegida(null);
    setErrorAccion(null);
    setCasoAbierto(false);
  }

  /** Guarda lo escrito si cambió. */
  async function guardarRelato() {
    if (relato === null || relato.trim() === (consulta?.relato ?? '').trim()) return;
    await actualizarConsulta(consultaId, { relato: relato.trim() || null });
  }

  const papelesParaLeer = datos.documentos.length;
  const sacarDatos = async () => {
    if (!(await confirmarGasto(gastoDeDatos(papelesParaLeer)))) return;
    await avanzar(async () => {
      await guardarRelato();
      await analizarConsulta(consultaId);
    });
  };

  /** Todos los problemas validados van al mismo caso: lo abre el primero. */
  async function validarTodos(): Promise<Problema[]> {
    let van = activos;
    let titulo = activos[0]?.titulo;
    if (juntos) {
      // El que ya se trabajó recibe a los demás, para no perder lo hecho.
      const uno = confirmados.find((x) => x.tablero_estado) ?? confirmados[0] ?? activos[0];
      const orden = [uno, ...activos.filter((x) => x.id !== uno.id)];
      await juntarProblemas(orden, datos?.respuestas ?? []);
      titulo = juntar(orden).titulo;
      van = [uno];
      setElegidoId(uno.id);
    }
    let caso = consulta?.caso_id ?? confirmados.find((x) => x.caso_id)?.caso_id ?? null;
    for (const x of van) {
      if (estaConfirmado(x)) continue;
      if (caso) await vincularProblemaACaso(x.id, caso);
      else caso = await aceptarYAgendar(x);
    }
    if (consulta?.titulo === TITULO_PROVISORIO && titulo) await actualizarConsulta(consultaId, { titulo });
    return van;
  }
  const validar = () => avanzar(validarTodos, () => irAPaso(3));

  /** En el camino corto, decir que está bien valida y pide el análisis de una vez. */
  async function confirmarYAnalizar() {
    let van: Problema[] = [];
    await avanzar(async () => {
      van = confirmados.length && !activos.some((x) => !estaConfirmado(x)) && !juntos ? confirmados : await validarTodos();
      // La plata que ya está en el relato no se vuelve a preguntar. Si falla, se pregunta.
      for (const x of van) {
        if (!queSeEstima(x)?.alimentos || respuestaDelEstimado(x.id, datos?.respuestas) || !hablaDePlata(contado)) continue;
        try {
          const leido = estimadoDeLaIA(await leerDatosLiquidacion(x.id, 'datos_estimado'));
          await guardarRespuestas(x.id, [{ pregunta: PREGUNTA_ESTIMADO, respuesta: guardarEstimado(leido), origen: 'cliente', duda: SIN_REVISAR }]);
        } catch {
          continue;
        }
      }
    });
    if (van.length) await analizar(van.filter((x) => !x.tablero_estado));
  }

  /** La IA busca en toda la Biblioteca. Lo que el abogado sacó o sumó se respeta. */
  async function analizar(cuales: Problema[], retomar = false) {
    const van = cuales.filter((x) => !pidiendo.includes(x.id));
    // Lo que se cortó sigue desde donde estaba: ya se avisó al empezar.
    if (!retomar && !(await confirmarGasto(gastoDeAnalisis(van.map((x) => x.materia))))) return;
    const ids = van.map((x) => x.id);
    setPidiendo((ya) => [...ya, ...ids]);
    subir();
    await intentar(async () => {
      const r = await Promise.allSettled(van.map((x) => (retomar ? pedirTablero(x.id) : pedirTablero(x.id, false, MODELO_DEL_ANALISIS))));
      const fallo = r.find((y) => y.status === 'rejected');
      if (fallo) throw fallo.reason;
    });
    setPidiendo((ya) => ya.filter((id) => !ids.includes(id)));
  }

  /** Solo la conclusión, con lo que se respondió: no busca fuentes de nuevo. */
  async function actualizar(x: Problema) {
    if (!(await confirmarGasto(GASTOS.conclusion))) return;
    setActualizando(true);
    const bien = await intentar(() => actualizarConclusion(x.id));
    setActualizando(false);
    if (bien) subir();
  }

  const expediente = datos.expediente;
  const provincia = expediente?.jurisdiccion ?? consulta.jurisdiccion ?? 'otra';
  const inicioJuicio = (expediente?.tipo === 'judicial' && expediente.fecha_inicio) || '';

  /** Los datos de la liquidación del problema y la cuenta, si alcanzan para hacerla. */
  function liquidacionDe(x: Problema) {
    const r = llevaLiquidacion(x) ? respuestaDeLiquidacion(x.id, datos?.respuestas) : null;
    const d = r ? leerDeTexto(r.respuesta) : null;
    return { guardada: r, datos: d, cuenta: d ? liquidar(d, hoyISO()) : null };
  }

  const pagaHoyDe = (x: Problema) => cuotaQueYaPaga(x, datos?.respuestas?.filter((r) => r.problema_id === x.id));

  /** Los datos para estimar cuánto se puede pedir, y los montos que eligió el abogado. */
  function estimadoDe(x: Problema, solo: Monto[] | null = null) {
    const que = queSeEstima(x);
    const guardada = que ? respuestaDelEstimado(x.id, datos?.respuestas) : null;
    const d = guardada ? leerEstimado(guardada.respuesta) : null;
    const con = { hoy: hoyISO(), inicioJuicio, jurisdiccion: provincia, pagaHoy: pagaHoyDe(x) };
    return { que, guardada, elegidos: !!d && hayElegidos(d.elegidos), texto: que && d ? textoDeMontos(d, estimar(d, que, con), solo) : null, reembolso: !!d?.elegidos.reembolso, sinElegir: que && d && hayElegidos(d.elegidos) ? montosSinElegir(d, estimar(d, que, con), solo) : [] };
  }
  const estimado = (x: Problema) => {
    const { que, guardada } = estimadoDe(x);
    const gastos = separarPreguntas(x.preguntas).find(esPreguntaDeGastos);
    return que && datos?.respuestas ? <Estimado gastos={gastos ? { pregunta: gastos, respuesta: datos.respuestas.find((r) => r.problema_id === x.id && r.pregunta === gastos)?.respuesta ?? '' } : null} key={`m${x.id}`} problemaId={x.id} casoId={x.caso_id} que={que} guardada={guardada} jurisdiccion={provincia} pagaHoy={pagaHoyDe(x)} inicioJuicio={inicioJuicio} recargar={recargar} /> : null;
  };

  const permisoParaRedactar = (x: Problema, tipo: string, cuantos = 1) => confirmarGasto(gastoDeEscrito(tipo, buscarRedaccion(tipo)?.titulo ?? 'Escrito', x.materia, cuantos));

  async function redactar(x: Problema, pedido: { tipo: string; paso: string | null; eleccion: Eleccion; tanda?: 'primera' | 'segunda' }) {
    const { cuenta } = liquidacionDe(x);
    const id = await pedirRedaccion({
      problemaId: x.id,
      tipo: pedido.tipo,
      lado: x.lado ?? 'particular',
      paso: pedido.paso,
      indicaciones: indicacionesDelEscrito(x, pedido.tipo, pedido.eleccion, datos?.escritos.filter((e) => e.problema_id === x.id)),
      liquidacion: pedido.tipo !== 'demanda' ? null : cuenta ? textoDeLiquidacion(cuenta) : estimadoDe(x, montosDelEscrito(pedido.eleccion.reclamos)).texto,
      tanda: pedido.tanda,
    });
    elegirEscrito(id);
    await recargar();
  }

  /** Las dos demandas de un caso con alimentos, o null si sale un solo escrito. */
  const demandas = p && camino ? demandasDelCaso(p, camino, hoy, estimadoDe(p).reembolso) : null;
  const salen = camino?.unoSolo ? null : demandas;

  async function redactarElCamino(x: Problema, c: Camino) {
    const pedido = (reclamos: RepartoDeReclamos | null, tanda?: 'primera' | 'segunda') => redactar(x, { tipo: c.escrito, paso: c.paso, eleccion: conReclamos(eleccion, reclamos), tanda });
    if (!salen) return pedido(repartoDelEscrito(x, c, hoy));
    // La de alimentos se pide última: es la que queda abierta.
    const [alimentos, otros] = salen;
    await pedido(otros, 'primera');
    try {
      await pedido(alimentos, 'segunda');
    } catch (e) {
      throw new Error(`Ya se está redactando la demanda de ${otros.van.join(', ')}, pero la de alimentos no salió: pedila dejando solo ese reclamo. ${e instanceof Error ? e.message : ''}`.trim());
    }
  }

  // Sin la migración no hay cuadros y no se ofrece.
  const cuadro =
    p && listo && datos.cuadros && (camino?.escrito ?? 'contestacion-demanda') === 'contestacion-demanda' && (camino || p.camino === 'contestacion_demanda') ? (
      <CuadroDemanda
        key={`cuadro-${p.id}`}
        p={p}
        guardado={datos.cuadros.find((c) => c.problema_id === p.id) ?? null}
        documentos={datos.documentos}
        fuentes={datos.fuentes.filter((f) => f.problema_id === p.id)}
        ahora={ahora}
        onArmar={async (documentos) => (await confirmarGasto(GASTOS.cuadro)) && intentar(() => pedirCuadro(p.id, documentos))}
        onCambios={(cambios) => intentar(() => guardarCambiosDelCuadro(p.id, cambios))}
      />
    ) : null;

  const margen = ancha ? 28 : 16;
  const limite = fechaDelEncabezado(problemas, hoy);
  const encabezado = (
    <>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          paddingHorizontal: margen,
          paddingVertical: 12,
          backgroundColor: noche.fondo,
        }}>
        {/* En el celular el botón para volver está en el encabezado. */}
        {ancha ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => (router.canGoBack() ? router.back() : router.navigate('/clientes'))}
            style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radio.chico, borderWidth: 1, borderColor: noche.linea, backgroundColor: pressed ? noche.linea : noche.pildora })}>
            <Icono nombre="volver" tam={20} tinta="#FFFFFF" />
          </Pressable>
        ) : null}
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 0 }}>
          <Pressable accessibilityRole="link" onPress={() => router.navigate({ pathname: '/clientes/[clienteId]', params: { clienteId } })} style={{ alignSelf: 'flex-start' }}>
            <Text style={{ fontSize: 14, lineHeight: 19, color: noche.texto, textDecorationLine: 'underline' }}>{datos.cliente?.nombre}</Text>
          </Pressable>
          <Text accessibilityRole="header" numberOfLines={2} style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: '#FFFFFF' }}>
            {consulta.titulo}
          </Text>
        </View>
        {limite ? (
          <View accessible accessibilityLabel={`${limite.vencida ? 'Venció' : 'Vence'} el ${formatoLargo(limite.fecha)}. ${limite.origen}`} style={{ borderRadius: radio.chico, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: limite.vencida ? color.peligroSuave : color.urgenteSuave }}>
            <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '700', color: limite.vencida ? color.peligro : color.urgente }}>
              {limite.vencida ? 'Venció' : 'Vence'} el {formatoCorto(limite.fecha)}
            </Text>
            <Text numberOfLines={2} style={{ fontSize: 13, maxWidth: 260, color: limite.vencida ? color.peligro : color.urgente }}>{limite.para}</Text>
            {limite.porConfirmar ? <Text style={{ fontSize: 13, color: limite.vencida ? color.peligro : color.urgente }}>Plazo por confirmar</Text> : null}
          </View>
        ) : null}
        {p?.caso_id ? (
          <Boton
            titulo="Ver la carpeta"
            icono="carpeta"
            variante="secundario"
            chico
            onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: p.caso_id! } })}
          />
        ) : null}
        <Boton titulo="Ir paso a paso" variante="secundario" chico onPress={() => setVerTodo(false)} />
        {!ancha ? <Boton titulo="Ver el caso" variante="secundario" chico onPress={() => setCasoAbierto(true)} /> : null}
      </View>
      <View style={{ paddingHorizontal: margen, paddingVertical: 12, backgroundColor: color.superficie, borderBottomWidth: 1, borderBottomColor: color.borde }}>
        <Barra paso={paso} situacion={situacion} onIr={irAPaso} />
      </View>
    </>
  );

  // Con varios problemas, desde el paso 3 se elige cuál mirar.
  const selector =
    paso > 2 && confirmados.length > 1 ? (
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {confirmados.map((x) => {
          const activo = x.id === p?.id;
          return (
            <Pressable key={x.id} accessibilityRole="tab" aria-selected={activo} onPress={() => setElegidoId(x.id)} style={[estilos.opcion, activo && estilos.opcionActiva]}>
              <Text style={[estilos.opcionTexto, activo && { color: color.primario, fontWeight: '700' }]}>{x.titulo}</Text>
            </Pressable>
          );
        })}
      </View>
    ) : null;

  const cuentaLaboral = !p
    ? null
    : llevaEscenarios(p, camino?.escrito) ? (
            <Escenarios key={`e${p.id}`} p={p} liquidacion={liquidacionDe(p).datos} liquidacionRevisada={!!liquidacionDe(p).guardada && !liquidacionDe(p).guardada?.duda} jurisdiccion={provincia} inicioJuicio={inicioJuicio} onGuardar={(decisiones) => guardarDecisiones(p.id, decisiones).then(recargar)} />
          ) : llevaLiquidacion(p) ? <LiquidacionLaboral key={`l${p.id}`} problemaId={p.id} guardada={liquidacionDe(p).guardada} jurisdiccion={provincia} inicioJuicio={inicioJuicio} recargar={recargar} /> : null;

  const porRevisar = (x: Problema) => (
    <CargasPorRevisar key={`cargas-${x.id}`} cargas={cargas.lista.filter((c) => c.carga.problema_id === x.id)} onVer={(id) => setHoja({ tipo: 'carga', id, problemaId: x.id })} />
  );

  // --- La guía del paso ---
  const queMontos = p ? queSeEstima(p) : null;
  const montosEnEvaluar = !p ? null : llevaEscenarios(p, camino?.escrito) ? 'Ver cuánto se arriesga' : llevaLiquidacion(p) ? 'Cargar la liquidación' : queMontos ? 'Elegir cuánto pedir' : null;
  const conMontos = !!p && (estimadoDe(p).elegidos || !!liquidacionDe(p).cuenta);
  const estadoDelEscrito = delEscrito?.escritoId === escritoId ? delEscrito : null;
  const escritoAbierto = escritos.find((e) => e.id === escritoId) ?? null;
  const partes: Parte[] =
    paso === 1
      ? partesDeEntrevista({ conProblemas: activos.length > 0, conPapeles: conPestanas, verPreguntas, preguntas: preguntasSinContestar, hayMaterial: hayMaterial && !audiosPendientes, leyendo: analizando })
      : paso === 2
        ? partesDeProblemas({ cuantos: activos.length, porValidar: activos.filter((x) => !estaConfirmado(x)).length })
        : paso === 3
          ? partesDeReunir({ documentos: p ? documentosPendientes(p).length : 0, mandado: !!p?.mensaje_cliente_at, montos: queMontos ? 'Elegir cuánto pedir' : null, conMontos })
          : paso === 4
            ? partesDeEvaluar({
                analizado: listo,
                armando,
                preguntas: [...porContestar.decisivas, ...porContestar.otras].filter((d) => saber?.pendientes.includes(d.pregunta)).length,
                quedaContestar,
                montos: montosEnEvaluar,
                conMontos,
                hayEscrito: escritos.length > 0,
                sePuedeRedactar: !!redaccion && !!camino,
                dosDemandas: !!salen,
              })
            : partesDeActuar(estadoDelEscrito);
  // Completado el último dato, en la computadora esa pestaña ya no está.
  const tocada = paso === 5 && ancha && parteElegida?.id === 'completar' && estadoDelEscrito?.faltan === 0 ? null : (parteElegida?.id ?? null);
  const parteDeAhora = parteActual(partes, paso === 1 && conPestanas ? parte : confirmado ? 'redactar' : tocada);
  const proxima = partes[partes.findIndex((x) => x === parteDeAhora) + 1] ?? null;

  function irAParte(id: string) {
    const llevar = () => setParteElegida((antes) => ({ id, vez: (antes?.vez ?? 0) + 1 }));
    if (paso === 1 && conPestanas) {
      setParte(id as typeof parte);
      subir();
      return;
    }
    if (paso === 4 && id === 'redactar') {
      if (p && camino) confirmarCamino(p, camino);
      return;
    }
    setPorConfirmar(null);
    llevar();
  }
  function confirmarCamino(x: Problema, c: Camino) {
    setParteElegida(null);
    setPorConfirmar({ problemaId: x.id, camino: c });
    subir();
  }
  const guia = <Guia key={paso} paso={PASOS_RECORRIDO[paso - 1].titulo} partes={partes} actual={parteDeAhora?.id ?? null} onIr={irAParte} />;

  const contenido = (
    <View style={{ gap: 16, paddingBottom: 24 }}>
      <TituloDelPaso
        paso={paso}
        titulo={
          paso === 1 && activos.length > 0
            ? conPestanas && verPapeles
              ? 'Primero, lo que ya está escrito'
              : 'Esto es lo que falta preguntar'
            : paso === 2 && activos.length === 1
              ? 'Este es el problema que surge'
              : confirmado
                ? 'Lo voy a hacer así'
                : paso === 4 && listo && camino && !salen
                  ? camino.paso
                  : undefined
        }
        ayuda={
          paso === 1 && activos.length > 0
            ? conPestanas && verPapeles
              ? 'Mirá qué dice cada papel y quién lo dice. Después se pregunta solo lo que falta.'
              : 'La IA ya leyó el relato y los papeles. Respondé lo que puedas: lo que quede sin contestar se le pide al cliente en el paso 3.'
            : confirmado
              ? 'Ya está completo con lo que tiene el caso. Cambiá lo que no vaya: después la IA redacta.'
              : paso === 4 && listo
                ? 'Según la entrevista, los problemas que validaste y lo que ya reuniste.'
                : undefined
        }
      />
      {ancha ? null : guia}
      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      {selector}

      {paso === 1 ? (
        <>
          {consulta.analisis_estado === 'error' && consulta.analisis_error ? <Aviso texto={consulta.analisis_error} /> : null}
          {consulta.analisis_estado === 'generando' && !analizando ? <Aviso texto="La lectura tardó demasiado y parece haberse cortado. Podés pedirla de nuevo." /> : null}
          {analizando ? <Aviso tono="primario" texto="Leyendo los papeles y lo que contó el cliente para sacar los datos y los problemas. Tarda menos de un minuto. Esta pantalla se actualiza sola." /> : null}
          {!analizando && consulta.analisis_estado === 'listo' && activos.length === 0 ? (
            <Aviso texto="No surgió ningún problema jurídico del relato. Sumá más datos y probá de nuevo, o definilo vos." />
          ) : null}
          {relatoDespues ? (
            <Caja tono="amarillo">
              <Parrafo>{papelesDespues ? 'Subiste papeles' : 'Cambiaste el relato'} después de que la IA leyera el caso. Si lo vuelve a leer, los problemas que ya validaste no se tocan.</Parrafo>
              <View style={{ flexDirection: 'row' }}>
                <Boton titulo="Leerlo de nuevo" variante="secundario" chico cargando={avanzando} onPress={sacarDatos} />
              </View>
            </Caja>
          ) : null}
          {activos.map(porRevisar)}
          {conPestanas ? (
            <Pestanas
              items={[
                { id: 'papeles', titulo: '1. Los papeles' },
                { id: 'preguntas', titulo: '2. Las preguntas', cuenta: preguntasSinContestar },
              ]}
              valor={parte}
              onCambio={setParte}
            />
          ) : null}
          {verPreguntas ? (
            <Seccion de="preguntas"><LoQueFaltaPreguntar
              problemas={activos}
              estadoDe={saberDe}
              onContarTodo={(x) => setHoja({ tipo: 'contar', problemaId: x.id })}
              recargar={recargar}
              onError={setErrorAccion}
            /></Seccion>
          ) : null}
          {verPapeles && !analizando ? <LosPapeles consultaId={consultaId} documentos={datos.documentos} papeles={papeles} leido={activos.length > 0} recargar={recargar} /> : null}
          {analizando || !verPapeles ? null : (
            <ProvinciaDelCaso
              consulta={consulta}
              delExpediente={datos.delExpediente}
              onCambio={(jurisdiccion) => intentar(() => actualizarConsulta(consultaId, { jurisdiccion }))}
            />
          )}
          {analizando || !verPapeles ? null : (
            <CargarRelato
              consulta={consulta}
              audios={datos.audios}
              texto={textoRelato}
              onTexto={setRelato}
              onGuardarTexto={() => intentar(guardarRelato)}
              recargar={recargar}
            />
          )}
          {confirmados.length === 0 && !analizando && verPapeles ? (
            <View style={{ alignItems: 'flex-start' }}>
              <BotonBorrar
                titulo="Borrar este caso"
                onConfirmar={async () => {
                  if (await intentar(() => borrarConsulta(consultaId))) router.back();
                }}
              />
            </View>
          ) : null}
        </>
      ) : null}

      {paso === 2 ? (
        <>
          {activos.length > 1 ? (
            <Seccion de="juntar"><Caja>
              <Selector
                etiqueta="¿Cómo los trabajamos?"
                opciones={[
                  { valor: 'juntos', etiqueta: 'Juntos, en un solo escrito' },
                  { valor: 'separados', etiqueta: 'Cada uno por separado' },
                ]}
                valor={juntos ? 'juntos' : 'separados'}
                onCambio={(v) => v && setJuntos(v === 'juntos')}
              />
              <Parrafo>
                {juntos
                  ? 'Se hace un solo análisis y un solo escrito con todos los reclamos. Conviene cuando son contra la misma parte.'
                  : 'Cada uno tiene su análisis y su escrito. Conviene cuando son contra partes distintas o van por caminos distintos.'}
              </Parrafo>
            </Caja></Seccion>
          ) : null}
          <Seccion de={['leer', 'validar']}>{activos.map((x) => (
            <TarjetaConfirmar
              key={x.id}
              p={x}
              onDescartar={async () => {
                await intentar(() => cambiarEstadoProblema(x.id, 'descartado'));
              }}
              onRestaurar={async () => {}}
              recargar={recargar}
            />
          ))}</Seccion>
          {agregando ? (
            <Caja titulo="Agregar un problema">
              <ProblemaSinIA
                consulta={{ id: consulta.id, titulo: '', relato: null }}
                onCreado={async () => {
                  await recargar();
                  setAgregando(false);
                }}
              />
            </Caja>
          ) : null}
          <View style={estilos.fila}>
            <Boton titulo={agregando ? 'Cancelar' : 'Agregar un problema'} variante="suave" chico onPress={() => setAgregando(!agregando)} />
            {descartados.length > 0 ? (
              <Boton titulo={verDescartados ? 'Ocultar los que sacaste' : `Ver los que sacaste (${descartados.length})`} variante="suave" chico onPress={() => setVerDescartados(!verDescartados)} />
            ) : null}
          </View>
          {verDescartados
            ? descartados.map((x) => (
                <TarjetaConfirmar
                  key={x.id}
                  p={x}
                  onDescartar={async () => {}}
                  onRestaurar={async () => {
                    await intentar(() => cambiarEstadoProblema(x.id, 'propuesto'));
                  }}
                  recargar={recargar}
                />
              ))
            : null}
          <TextoSuave>{LEYENDA_IA}</TextoSuave>
        </>
      ) : null}

      {p && paso === 3 ? (
        <>
          {porRevisar(p)}
          <Reunir
            key={p.id}
            p={p}
            saber={saber}
            accion={intentar}
            onPedir={() => setHoja({ tipo: 'cliente', problemaId: p.id })}
            onContesto={() => setHoja({ tipo: 'contar', deCliente: true, problemaId: p.id })}
            onVerPreguntas={() => irAPaso(1)}
            onSubirPapel={() => setHoja({ tipo: 'documento', problemaId: p.id })}
            recargar={recargar}
            onError={setErrorAccion}
          />
          {queMontos ? <Seccion de="montos">{estimado(p)}</Seccion> : null}
        </>
      ) : null}

      {p && paso === 4 ? (
        <>
          {pidiendo.includes(p.id) && !tableroEnCurso(p, ahora) ? <Aviso tono="primario" texto="Empezando el análisis…" /> : null}
          {armando || errorDelTablero(p, ahora) ? <EstadoDelArmado p={p} ahora={ahora} pidiendo={pidiendo.includes(p.id)} onReintentar={() => analizar([p], true)} /> : null}
          {!p.tablero_estado && !armando ? (
            <Seccion de="analizar"><Caja titulo="Todo listo para analizar">
              <Parrafo>
                La IA elige las voces, busca normas y fallos en la Biblioteca y te dice qué conviene hacer, con los mejores argumentos, el mayor riesgo y cómo cubrirlo. Tarda unos minutos.
              </Parrafo>
              {situacion.faltan > 0 ? <TextoSuave>{situacion.faltan === 1 ? 'Queda 1 dato o documento' : `Quedan ${situacion.faltan} datos o documentos`} sin reunir. Podés analizar igual y volver a hacerlo cuando lleguen.</TextoSuave> : null}
            </Caja></Seccion>
          ) : null}
          {listo && !confirmado ? <QueCambio cambios={p.cambios} /> : null}
          {armando ? null : puntosDelEscrito(revision)}
          {listo && !confirmado && quedaContestar ? (
            <Seccion de="saber"><Decisivas
              key={`d${p.id}`}
              p={p}
              {...porContestar}
              porDecidir={porDecidir}
              onDecidirDefensa={(titulo, va) => intentar(() => guardarDecisiones(p.id, conDecision(p.decisiones, titulo, va)))}
              respuestas={(datos.respuestas ?? []).filter((r) => r.problema_id === p.id)}
              sinUsar={sinUsar}
              actualizando={actualizando}
              onActualizar={() => actualizar(p)}
              onContarTodo={() => setHoja({ tipo: 'contar', problemaId: p.id })}
              recargar={recargar}
              onError={setErrorAccion}
            /></Seccion>
          ) : null}
          {listo && ((confirmado && sinUsar > 0) || relatoMasNuevo(consulta, p.tablero_at)) ? (
            <Caja tono="amarillo">
              <Parrafo>Hay datos nuevos que este análisis no tuvo en cuenta.</Parrafo>
              <View style={estilos.fila}>
                {confirmado && sinUsar > 0 && !relatoMasNuevo(consulta, p.tablero_at) ? <Boton titulo="Actualizar la conclusión" chico cargando={actualizando} onPress={() => actualizar(p)} /> : null}
                <Boton titulo="Analizar de nuevo" variante="secundario" chico onPress={() => analizar([p])} />
              </View>
            </Caja>
          ) : null}
          {listo && sinLeer.length > 0 ? (
            <Caja titulo="El análisis no leyó todo" detalle="Controlá esas partes en el original. Si cambian algo, subí una copia más clara o contalo en el relato, y analizá de nuevo." tono="amarillo">
              {sinLeer.map((x) => (
                <Parrafo key={x}>{x}</Parrafo>
              ))}
            </Caja>
          ) : null}
          {listo && !confirmado && montosEnEvaluar ? (
            <Seccion de="montos">
          {cuentaLaboral}
          {estimado(p)}
            </Seccion>
          ) : null}
          {confirmado && camino ? (
            <Confirmar
              key={`c${p.id}`}
              p={p}
              cliente={datos.cliente?.nombre ?? null}
              consulta={consulta}
              delExpediente={datos.delExpediente}
              camino={camino}
              demandas={demandas}
              fuentes={datos.fuentes.filter((f) => f.problema_id === p.id)}
              hoy={hoy}
              liquidacion={llevaLiquidacion(p) && camino.escrito === 'demanda' ? (liquidacionDe(p).cuenta ? 'cargada' : 'falta') : null}
              montos={camino.escrito === 'demanda' && estimadoDe(p).que ? (estimadoDe(p).elegidos ? 'elegidos' : 'falta') : null}
              montosSinElegir={camino.escrito === 'demanda' ? estimadoDe(p, salen ? null : montosDelEscrito(repartoDelEscrito(p, camino, hoy) ?? undefined)).sinElegir : []}
              faltan={situacion.faltan}
              eleccion={eleccion}
              onEleccion={(e) => setElecciones({ ...elecciones, [p.id]: e })}
              onCamino={(c) => setCaminos({ ...caminos, [p.id]: c })}
              onElegirOpcion={(cual, opcion) => intentar(() => guardarDecisiones(p.id, { ...p.decisiones, [cual]: opcion }))}
              onSacarDefensa={(titulo, sacada) => intentar(() => guardarDecisiones(p.id, conDefensa(p.decisiones, titulo, sacada)))}
              onDecidirDefensa={(titulo, va) => intentar(() => guardarDecisiones(p.id, conDecision(p.decisiones, titulo, va)))}
              onProvincia={(jurisdiccion) => intentar(() => actualizarConsulta(consultaId, { jurisdiccion }))}
              onReanalizar={() => {
                setPorConfirmar(null);
                analizar([p]);
              }}
              onVerLoQueFalta={() => irAPaso(3)}
              onVerMontos={() => irAParte('montos')}
              cuadro={cuadro}
            />
          ) : listo ? (
            <Seccion de="elegir">
            {salen && camino ? <QueVasAPresentar demandas={salen} onCambiar={() => confirmarCamino(p, camino)} /> : null}
            <Evaluar
              cuadro={cuadro}
              charla={<HablarDelAnalisis key={`h${p.id}`} p={p} recargar={recargar} onReanalizar={() => analizar([p])} />}
              key={p.id}
              p={p}
              fuentes={datos.fuentes.filter((f) => f.problema_id === p.id)}
              voces={datos.voces.filter((v) => v.problema_id === p.id)}
              hoy={hoy}
              camino={camino}
              onCamino={(c) => {
                setCaminos({ ...caminos, [p.id]: c });
                subir();
              }}
              onElegirOpcion={(cual, opcion) => {
                const { [p.id]: _, ...otros } = caminos;
                setCaminos(otros);
                const { [cual]: __, ...decisiones } = p.decisiones ?? {};
                intentar(() => guardarDecisiones(p.id, opcion ? { ...decisiones, [cual]: opcion } : decisiones));
              }}
              onSacarDefensa={(titulo, sacada) => intentar(() => guardarDecisiones(p.id, conDefensa(p.decisiones, titulo, sacada)))}
              onReanalizar={() => analizar([p])}
              accion={intentar}
              recargar={recargar}
            />
            </Seccion>
          ) : null}
        </>
      ) : null}

      {p && paso === 5 ? (
        <>
          <Borradores escritos={escritos} elegido={escritoId} onElegir={elegirEscrito} />
          {escritoId ? (
            <Escrito
              provincia={provincia}
              key={escritoId}
              escritoId={escritoId}
              parte={tocada}
              onParte={(id) => setParteElegida({ id, vez: 0 })}
              onEstado={setDelEscrito}
              p={p}
              fuentes={datos.fuentes.filter((f) => f.problema_id === p.id)}
              clienteId={clienteId}
              egreso={liquidacionDe(p).datos?.egreso}
              liquidacion={liquidacionDe(p).cuenta}
              onVolverARedactar={async (pedido) => {
                if (await permisoParaRedactar(p, pedido.tipo)) await redactar(p, pedido);
              }}
              onBorrado={() => {
                elegirEscrito(null);
                recargar();
                if (escritos.length === 1) irAPaso(4);
              }}
              onQuePaso={async (texto) => {
                const bien = await intentar(() => guardarRespuestas(p.id, [{ pregunta: null, respuesta: `Novedad del ${formatoCorto(hoy)}, después de presentar el escrito: ${texto}`.slice(0, 5000), origen: 'otra_persona' }]));
                if (!bien) return;
                const { [p.id]: _, ...otros } = caminos;
                setCaminos(otros);
                irAPaso(4);
                await analizar([p]);
              }}
              recargarCaso={recargar}
            />
          ) : (
            <Caja titulo="Todavía no hay ningún escrito">
              <Parrafo>Elegí en «Evaluar» qué conviene hacer y la IA lo prepara.</Parrafo>
            </Caja>
          )}
        </>
      ) : null}
    </View>
  );

  // Lo que sigue: un solo botón destacado por paso.
  const sinAnalizar = confirmados.filter((x) => !x.tablero_estado);
  const porValidar = activos.filter((x) => !estaConfirmado(x)).length;
  const pedible = !!p && situacion.faltan > 0 && !p.mensaje_cliente_at;
  type Siguiente = { titulo: string; nota?: string; deshabilitado?: boolean; onPress: () => void };
  const siguiente: Siguiente | null =
    paso === 1
      ? conPestanas && verPapeles && preguntasSinContestar > 0
        ? {
            titulo: preguntasSinContestar === 1 ? 'Seguir con la pregunta' : `Seguir con las ${preguntasSinContestar} preguntas`,
            onPress: () => {
              setParte('preguntas');
              subir();
            },
          }
      : activos.length > 0
        ? { titulo: 'Ver los problemas', onPress: () => irAPaso(2) }
        : {
            titulo: datos.documentos.length ? 'Sacar los datos de los papeles y el relato' : 'Sacar los datos del relato',
            deshabilitado: !hayMaterial || audiosPendientes || analizando,
            nota: analizando ? 'Leyendo el relato…' : audiosPendientes ? 'Esperá a que terminen de pasarse los audios a texto.' : hayMaterial ? undefined : 'Primero subí un papel o cargá lo que contó el cliente.',
            onPress: sacarDatos,
          }
      : paso === 2
        ? porValidar > 0 || juntos
          ? { titulo: juntos ? `Validar los ${activos.length} juntos` : porValidar === 1 ? 'Validar el problema' : `Validar los ${porValidar} problemas`, onPress: validar }
          : { titulo: 'Ver qué hay que reunir', onPress: () => irAPaso(3) }
        : paso === 3
          ? pedible
            ? { titulo: 'Preparar el mensaje para el cliente', onPress: () => setHoja({ tipo: 'cliente', problemaId: p.id }) }
            : { titulo: 'Seguir', onPress: () => irAPaso(4) }
          : paso === 4
            ? sinAnalizar.length > 0 && !armando && !p?.tablero_estado
              ? { titulo: 'Analizar el caso', onPress: () => analizar(sinAnalizar) }
              : listo && p
                ? confirmado && camino
                  ? {
                      titulo: salen ? 'Redactar las dos demandas' : 'Redactar',
                      nota: faltaDecidir ? 'Decidí arriba si planteás la defensa que admite deber algo.' : `${sinDecidir ? `${sinDecidir === 1 ? 'Queda 1 punto' : `Quedan ${sinDecidir} puntos`} sin decidir: ${sinDecidir === 1 ? 'va marcado' : 'van marcados'} en el escrito. ` : ''}Tarda de uno a cuatro minutos.`,
                      deshabilitado: !redaccion || actualizando || faltaDecidir,
                      onPress: async () => {
                        if (await permisoParaRedactar(p, camino.escrito, salen?.length)) await avanzar(() => redactarElCamino(p, camino), () => irAPaso(5));
                      },
                    }
                  : redaccion && camino
                    ? {
                        titulo: salen ? 'Preparar las dos demandas' : `Preparar: ${enMinuscula(redaccion.titulo)}`,
                        nota: escritos.length > 0 ? 'Los que ya hiciste quedan en «Actuar».' : undefined,
                        deshabilitado: actualizando,
                        onPress: () => confirmarCamino(p, camino),
                      }
                    : { titulo: 'Preparar el escrito', deshabilitado: true, nota: 'Elegí primero cómo seguir.', onPress: () => {} }
                : null
            : !estadoDelEscrito || estadoDelEscrito.presentado
              ? null
              : proxima
                ? { titulo: `Seguir: ${enMinuscula(proxima.titulo)}`, onPress: () => irAParte(proxima.id) }
                : estadoDelEscrito.faltan
                  ? { titulo: enMinuscula(partes[0].titulo).replace(/^c/, 'C'), onPress: () => irAParte('completar') }
                  : null;
  const ahoraDice = paso === 5 && escritoAbierto?.estado === 'generando' ? 'esperá: la IA está redactando. Podés salir, sigue sola.' : parteDeAhora?.ahora || null;
  const pie =
    siguiente || ahoraDice ? (
      <PieDelPaso
        ahora={ahoraDice}
        nota={siguiente?.nota}
        margen={margen}
        otro={
          paso === 3 && pedible ? (
            <Boton titulo="Seguir sin enviar" variante="suave" chico={!ancha} onPress={() => irAPaso(4)} />
          ) : confirmado ? (
            <Boton titulo="Volver a Evaluar" variante="suave" chico={!ancha} deshabilitado={avanzando} onPress={() => irAPaso(4)} />
          ) : null
        }>
        {siguiente ? <Boton titulo={siguiente.titulo} cargando={avanzando} deshabilitado={siguiente.deshabilitado} onPress={siguiente.onPress} /> : null}
      </PieDelPaso>
    ) : null;

  const costado = <CasoAlCostado cliente={datos.cliente?.nombre ?? null} relato={contado} problemas={activos} problema={p} />;
  const deLaHoja = hoja ? activos.find((x) => x.id === hoja.problemaId) : undefined;
  const saberDeLaHoja = deLaHoja ? saberDe(deLaHoja) : null;

  const laHoja =
    hoja && deLaHoja && saberDeLaHoja ? (
        <HojaDelCaso
          key={`${hoja.tipo}-${hoja.problemaId}`}
          inicial={hoja}
          onCerrar={() => setHoja(null)}
          p={deLaHoja}
          estado={saberDeLaHoja}
          documentos={documentosPendientes(deLaHoja).filter((d) => !loConsigueElAbogado(d))}
          telefono={datos.cliente?.telefono ?? null}
          respuestas={(datos.respuestas ?? []).filter((r) => r.problema_id === deLaHoja.id)}
          cargas={cargas.lista.filter((c) => c.carga.problema_id === deLaHoja.id)}
          onReintentarCarga={cargas.reintentar}
          recargar={recargar}
        />
    ) : null;

  if (!verTodo) {
    return (
      <>
        <Stack.Screen options={{ title: 'Caso', headerShown: false }} />
        <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: color.superficie }}>
          <CaminoCorto
            key={p?.id ?? 'nuevo'}
            datos={datos}
            clienteId={clienteId}
            ahora={ahora}
            papeles={papeles}
            texto={textoRelato}
            contado={contado}
            onTexto={setRelato}
            onGuardarTexto={() => intentar(guardarRelato)}
            hayMaterial={hayMaterial}
            audiosPendientes={audiosPendientes}
            analizando={analizando}
            onLeer={sacarDatos}
            activos={activos}
            p={p}
            juntos={juntos}
            onJuntos={setJuntos}
            onDescartar={(id) => intentar(() => cambiarEstadoProblema(id, 'descartado'))}
            onConfirmar={confirmarYAnalizar}
            provincia={provincia}
            onProvincia={(jurisdiccion) => intentar(() => actualizarConsulta(consultaId, { jurisdiccion }))}
            inicioJuicio={inicioJuicio}
            saber={saber}
            listo={listo}
            armando={armando}
            pidiendo={!!p && pidiendo.includes(p.id)}
            onReintentar={() => p && analizar([p], true)}
            que={queMontos?.alimentos && dejaLosAlimentos(p!) && !camino?.reclamos?.some((r) => /aliment/i.test(r)) ? (queMontos.compensacion ? { ...queMontos, alimentos: false } : null) : queMontos}
            guardada={p ? estimadoDe(p).guardada : null}
            liquidacion={listo && !queMontos && montosEnEvaluar ? { titulo: p && llevaEscenarios(p, camino?.escrito) ? '¿Cuánto se arriesga?' : '¿Cuánto reclamamos?', contenido: cuentaLaboral, hecha: conMontos, total: (p && liquidacionDe(p).cuenta?.total) || null } : null}
            camino={camino}
            salen={salen}
            redaccion={redaccion ?? null}
            onCamino={(c) => p && setCaminos({ ...caminos, [p.id]: c })}
            onElegirOpcion={(paso, opcion) => p && opcion && intentar(() => guardarDecisiones(p.id, { ...p.decisiones, [paso]: opcion }))}
            porDecidir={porDecidir}
            onDecidirDefensa={(titulo, va) => intentar(() => guardarDecisiones(p!.id, conDecision(p!.decisiones, titulo, va)))}
            faltaDecidir={faltaDecidir}
            sinUsar={sinUsar}
            actualizando={actualizando}
            onActualizar={() => p && actualizar(p)}
            sinDecidir={sinDecidir}
            puntosDelEscrito={puntosDelEscrito(revision.filter((x) => x.motivo !== 'sin_confirmar' || x.elegida))}
            onRedactar={async () => {
              if (p && camino && (await permisoParaRedactar(p, camino.escrito, salen?.length))) await avanzar(() => redactarElCamino(p, camino));
            }}
            onOtroProblema={setElegidoId}
            onPedirPapeles={() => p && setHoja({ tipo: 'cliente', problemaId: p.id })}
            avanzando={avanzando}
            error={errorAccion}
            recargar={recargar}
            onTodo={(n, id) => {
              if (id) setEscritoElegido(id);
              irAPaso(n ?? pasoParaRetomar(situacion));
              setVerTodo(true);
            }}
            onSalir={() => (router.canGoBack() ? router.back() : router.navigate('/clientes'))}
          />
        </SafeAreaView>
        {laHoja}
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Caso', headerShown: !ancha }} />
      <View style={{ flex: 1, backgroundColor: color.fondo }}>
        {encabezado}
        <View style={{ flex: 1, flexDirection: 'row' }}>
          {ancha ? (
            <ScrollView accessibilityLabel="El caso" style={{ width: 350, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ padding: margen, paddingRight: 0 }}>
              <View style={{ gap: 14 }}>
                {guia}
                {costado}
              </View>
            </ScrollView>
          ) : null}
          <View
            ref={(nodo) => {
              marco.current = nodo;
            }}
            collapsable={false} style={{ flex: 1, minWidth: 0 }}>
            <ScrollView
              ref={desplazable}
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: margen, maxWidth: 1180 }}
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={50}
              onScroll={(e) => {
                corrido.current = e.nativeEvent.contentOffset.y;
              }}>
              <ProveedorDeSecciones value={contexto}>{contenido}</ProveedorDeSecciones>
            </ScrollView>
          </View>
        </View>
        {pie}
      </View>
      {laHoja}
      <Modal visible={casoAbierto && !ancha} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setCasoAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: color.fondo }}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
            <Boton titulo="Volver" variante="secundario" onPress={() => setCasoAbierto(false)} />
            {costado}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

/** En un caso con alimentos y algo más: qué va en cada demanda, antes de tocar nada. */
function QueVasAPresentar({ demandas, onCambiar }: { demandas: RepartoDeReclamos[]; onCambiar: () => void }) {
  return (
    <Caja titulo="Vas a presentar dos demandas" detalle="Los alimentos van aparte porque no se acumulan a otra pretensión (CCyC, art. 543).">
      {demandas.map((d, i) => (
        <Parrafo key={d.van.join()}>
          {i + 1}. {d.van.join(', ')}
        </Parrafo>
      ))}
      <View style={{ flexDirection: 'row' }}>
        <BotonSuave texto="Cambiar qué lleva cada una" onPress={onCambiar} />
      </View>
    </Caja>
  );
}
