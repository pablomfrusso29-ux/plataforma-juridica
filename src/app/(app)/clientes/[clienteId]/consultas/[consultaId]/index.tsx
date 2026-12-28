// El recorrido de la consulta, en una sola pantalla: entrevista, problema, lo
// que falta, análisis y estrategia. Cada paso tiene un título grande y, abajo,
// un solo botón destacado con lo que sigue. En el análisis, el documento de la
// fuente se ve al lado; en celular se abre encima. Se completa a medida que el
// servidor avanza, sin bloquear la pantalla.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnalizarConIA, QUE_ES_PROFUNDO } from '@/components/AnalizarConIA';
import { MatrizArgumentos } from '@/components/Argumentos';
import { AgregarPaso } from '@/components/consulta/AgregarPaso';
import { BarraPasos, TituloDelPaso } from '@/components/consulta/BarraPasos';
import { DocumentosAPedir } from '@/components/consulta/DocumentosAPedir';
import { PasoEntrevista, TextoDelRelato } from '@/components/consulta/PasoEntrevista';
import { TarjetaConfirmar } from '@/components/consulta/PasoProblema';
import { BuscarPorVoces } from '@/components/BuscarPorVoces';
import { PanelDocumento } from '@/components/CitaVerificable';
import { ProblemaSinIA } from '@/components/ProblemaSinIA';
import { SeccionFaltaSaber, useCargasDeRespuestas } from '@/components/Respuestas';
import {
  AccionesDeFuente,
  ContenidoApartado,
  EstadoDelArmado,
  MenuApartados,
  type AccionesFuente,
} from '@/components/Tablero';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Cargando, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import {
  agregarFuenteAlArgumento,
  actualizarConsulta,
  agregarFuenteAlCaso,
  agregarTarea,
  agregarVencimiento,
  agregarVencimientoCalculado,
  analizarConsulta,
  borrarArgumento,
  borrarConsulta,
  cambiarEstadoProblema,
  cotejarFuente,
  aprobarSugeridos,
  crearArgumentos,
  decidirFuente,
  guardarArgumento,
  proponerArgumentos,
  guardarDecisiones,
  listarDocumentos,
  listarEntrevistas,
  obtenerTablero,
  pedirTablero,
  quitarFuenteDelArgumento,
  vincularProblemaACaso,
} from '@/lib/datos';
import { porBloquesDe } from '@/lib/escritos/por-bloques';
import { formatoLargo, hoyISO } from '@/lib/fechas';
import { escritoQueSigue, fechaDelEncabezado, paraAgendar } from '@/lib/que-hacer';
import {
  APARTADOS_DEL_ANALISIS,
  cuantoFalta,
  documentosPendientes,
  estaConfirmado,
  pasoParaRetomar,
  pasoPedido,
  relatoMasNuevo,
  type PasoRecorrido,
  type SituacionRecorrido,
} from '@/lib/recorrido';
import { buscarRedaccion } from '@/lib/redaccion';
import {
  avisoPlazoCorto,
  cuentaDeApartado,
  errorDelTablero,
  LEYENDA_IA,
  MINUTOS_REINTENTO,
  NOMBRE_SEMAFORO,
  plazoCortoPorConfirmar,
  proximoVencimiento,
  resumenCorto,
  semaforo,
  tableroEnCurso,
  type Apartado,
} from '@/lib/tablero';
import { filtroVigente, fuentesVisibles, pasaElFiltro, SIN_FILTRO, type FiltroFuentes } from '@/lib/filtroFuentes';
import { trabajaPorVoces } from '@/lib/porVoces';
import { estadoDeFaltaSaber } from '@/lib/respuestas';
import { type FuenteProblema, type ModeloAnalisis, type Problema } from '@/lib/tipos';
import { aceptarYAgendar, useAgendarPlazos } from '@/lib/useAgendarPlazos';
import { useCarga } from '@/lib/useCarga';

const ANCHO_RELATO = 360;

export default function RecorridoConsulta() {
  const { clienteId, consultaId, paso: pasoDeLaDireccion, apartado: pedido, problemaId: problemaPedido } = useLocalSearchParams<{
    clienteId: string;
    consultaId: string;
    paso?: string;
    apartado?: string;
    problemaId?: string;
  }>();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [tablero, audios, documentos] = await Promise.all([
      obtenerTablero(consultaId),
      listarEntrevistas({ consultaId }),
      listarDocumentos(consultaId),
    ]);
    return tablero && { ...tablero, audios, documentos };
  }, consultaId);
  /** Entran el menú, el contenido y el documento lado a lado. */
  const ancha = useEscritorio();
  const [ahora, setAhora] = useState(() => Date.now());
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [pasoElegido, setPaso] = useState<PasoRecorrido | null>(() => pasoPedido(pasoDeLaDireccion, pedido));
  const [apartado, setApartado] = useState<Apartado>(() => APARTADOS_DEL_ANALISIS.find((a) => a.id === pedido)?.id ?? 'fuentes');
  const [relatoAbierto, setRelatoAbierto] = useState(false);
  /** Se está pidiendo separar los problemas o confirmar uno. */
  const [avanzando, setAvanzando] = useState(false);
  const [elegidoId, setElegidoId] = useState<string | null>(problemaPedido ?? null);
  const [agregandoProblema, setAgregandoProblema] = useState(false);
  const [verDescartados, setVerDescartados] = useState(false);
  const [vistaId, setVistaId] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroFuentes>(SIN_FILTRO);
  const desplazable = useRef<ScrollViewInstance>(null);
  /** En celular: cuánto se bajó y el alto del encabezado, para volver al inicio del apartado. */
  const bajada = useRef(0);
  const altoEncabezado = useRef(0);
  /** Problemas con un pedido de armado en camino, para no mandarlo dos veces. */
  const enCamino = useRef(new Set<string>());
  const [pidiendo, setPidiendo] = useState<string[]>([]);

  const consulta = datos?.consulta;
  const problemas = useMemo(() => datos?.problemas ?? [], [datos]);
  useAgendarPlazos(problemas, (casoId) => (datos?.agendados ?? []).filter((v) => v.caso_id === casoId).map((v) => v.titulo), recargar, setErrorAccion);
  const analizando =
    consulta?.analisis_estado === 'generando' &&
    !!consulta.analisis_iniciado_at &&
    ahora - new Date(consulta.analisis_iniciado_at).getTime() < MINUTOS_REINTENTO * 60_000;
  const cargas = useCargasDeRespuestas(datos?.cargas, ahora, recargar);
  const enCurso =
    cargas.enCurso ||
    (datos?.audios ?? []).some((a) => a.estado === 'transcribiendo' || a.resumen_estado === 'generando') ||
    analizando || problemas.some((p) => tableroEnCurso(p, ahora)) || (datos?.escritos ?? []).some((e) => e.estado === 'generando');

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
  }, [pasoElegido]);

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

  async function accion(f: () => Promise<unknown>) {
    await intentar(f);
  }

  /** Con soloElegidas la IA lee solo lo marcado; en false busca todo; sin indicar, retoma lo que se cortó. */
  async function armar(problemaId: string, soloElegidas?: boolean, modelo?: ModeloAnalisis) {
    if (enCamino.current.has(problemaId)) return;
    enCamino.current.add(problemaId);
    setPidiendo([...enCamino.current]);
    // El avance se muestra arriba.
    desplazable.current?.scrollTo({ y: 0, animated: false });
    await accion(() => pedirTablero(problemaId, soloElegidas, modelo));
    enCamino.current.delete(problemaId);
    setPidiendo([...enCamino.current]);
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
        <Aviso texto={error ?? 'La consulta no existe o no tenés acceso.'} />
      </View>
    );
  }

  const hoy = hoyISO();
  const activos = problemas.filter((p) => p.estado !== 'descartado');
  const descartados = problemas.filter((p) => p.estado === 'descartado');
  const luz = semaforo(problemas, hoy);
  const venc = proximoVencimiento(problemas, hoy);
  const resumen = resumenCorto(consulta.analisis_resumen);
  const p = activos.find((x) => x.id === elegidoId) ?? activos[0] ?? null;
  const fuentes = p ? datos.fuentes.filter((f) => f.problema_id === p.id) : [];
  const visibles = fuentesVisibles(fuentes);
  const conMatriz = datos.argumentos !== null;
  const argumentos = p ? (datos.argumentos ?? []).filter((a) => a.problema_id === p.id) : [];
  const saber = p && datos.respuestas ? estadoDeFaltaSaber(p, datos.respuestas) : null;
  const siguienteOrden = Math.max(0, ...argumentos.map((a) => a.orden)) + 1;
  const docsPendientes = p ? documentosPendientes(p) : [];
  const armando = !!p && (tableroEnCurso(p, ahora) || pidiendo.includes(p.id));
  const audiosPendientes = datos.audios.some((a) => a.estado === 'pendiente' || a.estado === 'transcribiendo');
  const hayMaterial = !!consulta.relato?.trim() || datos.documentos.length > 0 || datos.audios.some((a) => a.estado === 'lista');
  const situacion: SituacionRecorrido = {
    hayMaterial,
    analizando,
    problemas: activos,
    problema: p,
    armando,
    faltan: docsPendientes.length + (saber?.pendientes.length ?? 0),
  };
  // Al entrar se retoma donde quedó. Después el paso lo cambia solo el abogado.
  if (pasoElegido === null) setPaso(pasoParaRetomar(situacion));
  // Un enlace viejo o un problema recién descartado no abren un paso que todavía no corresponde.
  const paso: PasoRecorrido = pasoElegido && pasoElegido > 2 && !estaConfirmado(p) ? (activos.length ? 2 : 1) : (pasoElegido ?? 1);
  // La fuente abierta se lee de los datos frescos (puede cambiar su decisión).
  // En escritorio, si no se eligió ninguna, se muestra la primera de la lista.
  // Los demás apartados usan todo el ancho.
  const vista: FuenteProblema | null =
    paso !== 4 || (ancha && apartado !== 'fuentes')
      ? null
      : (fuentes.find((f) => f.id === vistaId) ?? (ancha ? (visibles.find((f) => pasaElFiltro(f, filtroVigente(filtro, visibles))) ?? visibles[0] ?? null) : null));
  const corto = venc ? plazoCortoPorConfirmar(problemas.find((x) => x.id === venc.problemaId)!) : null;

  function acciones(p: Problema): AccionesFuente {
    return {
      casoId: p.caso_id ?? consulta?.caso_id ?? null,
      onDecidir: (f, decision) => accion(() => decidirFuente(f, decision)),
      onAgregarAlCaso: async (f, casoId) => {
        const nuevo = await agregarFuenteAlCaso(f, casoId);
        await decidirFuente(f, 'aceptada');
        await recargar();
        return nuevo;
      },
      onVer: (f) => setVistaId(f.id),
      vistaId: vista?.id ?? null,
      argumentos: conMatriz ? argumentos : null,
      onCotejar: (f, cotejada) => accion(() => cotejarFuente(f, cotejada)),
      onAgregarAlArgumento: (f, argumentoId, papel, titulo) =>
        accion(async () => {
          const id = argumentoId ?? (await crearArgumentos(p.id, [{ titulo }], siguienteOrden))[0];
          await agregarFuenteAlArgumento(id, f.id, papel);
        }),
      onQuitarDelArgumento: (f, argumentoId) => accion(() => quitarFuenteDelArgumento(argumentoId, f.id)),
    };
  }

  /** Si eligió fuentes por voces, al reanalizar la IA sigue leyendo solo las elegidas. */
  function porVoces(x: Problema) {
    return trabajaPorVoces((datos?.fuentes ?? []).filter((f) => f.problema_id === x.id));
  }

  async function confirmar(x: Problema) {
    setAvanzando(true);
    const casoDeConsulta = consulta?.caso_id ?? null;
    const bien = await intentar(() => (casoDeConsulta ? vincularProblemaACaso(x.id, casoDeConsulta) : aceptarYAgendar(x)));
    setAvanzando(false);
    // Con varios, primero se revisan todos y se sigue por el primero.
    if (!bien || !activos.every((y) => y.id === x.id || estaConfirmado(y))) return;
    setElegidoId(activos[0].id);
    irAPaso(3);
  }

  async function buscarProblemas() {
    setAvanzando(true);
    const bien = await intentar(() => analizarConsulta(consultaId));
    setAvanzando(false);
    if (bien) irAPaso(2);
  }

  function irAPaso(n: PasoRecorrido) {
    setPaso(n);
    setRelatoAbierto(false);
    setVistaId(null);
  }

  const verCaso = (casoId: string) => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId } });

  const paraRedactar = (params: Record<string, string>) =>
    router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/redactar', params: { clienteId, consultaId, ...params } });

  function elegirApartado(a: Apartado) {
    setApartado(a);
    const inicio = ancha ? 0 : altoEncabezado.current;
    if (ancha || bajada.current > inicio) desplazable.current?.scrollTo({ y: inicio, animated: false });
  }

  const urgente = luz !== 'verde';
  // Si el plazo de la norma ya venció, el que indicó la notificación o, si no hay, el que venció.
  const limite = venc ? null : fechaDelEncabezado(problemas, hoy);
  const fechaVisible = venc?.fecha ?? limite?.fecha ?? null;
  const textoVence = !fechaVisible
    ? 'Sin vencimiento calculado'
    : fechaVisible === hoy
      ? `Vence hoy, ${formatoLargo(hoy).toLowerCase()}`
      : `${fechaVisible < hoy ? 'Venció' : 'Vence'} el ${formatoLargo(fechaVisible).toLowerCase()}`;
  const margen = ancha ? 24 : 16;
  const encabezado = (
    <View style={{ gap: 14, paddingHorizontal: margen, paddingVertical: 14, backgroundColor: color.superficie, borderBottomWidth: 1, borderBottomColor: color.borde }}>
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 12,
        columnGap: 24,
      }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 300, gap: 2 }}>
        {datos.cliente ? <Text style={{ fontSize: 14, color: color.textoSuave }}>{datos.cliente.nombre}</Text> : null}
        <Text accessibilityRole="header" style={{ fontSize: ancha ? 24 : 21, lineHeight: ancha ? 30 : 27, fontWeight: '700', color: color.texto }}>
          {consulta.titulo}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel={
          venc
            ? `Urgencia: ${NOMBRE_SEMAFORO[luz]}. ${textoVence}, ${venc.regla.fuente.norma}. ${corto ? avisoPlazoCorto(corto, hoy) : ''}`
            : `Urgencia: ${NOMBRE_SEMAFORO[luz]}. ${textoVence}. ${limite?.origen ?? ''}`
        }
        style={{
          maxWidth: '100%',
          borderRadius: 6,
          paddingHorizontal: 14,
          paddingVertical: 8,
          backgroundColor: urgente ? color.urgenteSuave : color.fondo,
        }}>
        <Text style={{ fontSize: 14, lineHeight: 19, color: urgente ? color.urgente : color.texto }}>
          {NOMBRE_SEMAFORO[luz]}
          {corto || limite?.porConfirmar ? ' · Plazo por confirmar' : ''}
          {venc ? ` · ${venc.regla.fuente.norma}` : limite?.regla ? ` · ${limite.regla.norma}` : ''}
        </Text>
        <Text style={{ fontSize: fechaVisible ? 20 : 16, lineHeight: 25, fontWeight: '700', color: urgente ? color.urgente : color.texto }}>
          {textoVence}
        </Text>
        {corto ? (
          <Text style={{ maxWidth: 420, fontSize: 14, lineHeight: 19, fontWeight: '600', color: color.urgente }}>{avisoPlazoCorto(corto, hoy)}</Text>
        ) : null}
      </View>
      {paso > 1 ? (
        <Boton titulo={relatoAbierto && ancha ? 'Cerrar relato' : 'Ver relato'} variante="secundario" chico onPress={() => setRelatoAbierto(!relatoAbierto)} />
      ) : null}
    </View>
    <BarraPasos paso={paso} situacion={situacion} onIr={irAPaso} />
    </View>
  );

  // Con varios problemas, desde el paso 3 se elige cuál mirar.
  const confirmados = activos.filter(estaConfirmado);
  const selectorProblemas =
    paso > 2 && confirmados.length > 1 ? (
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {confirmados.map((x) => {
          const activo = x.id === p?.id;
          return (
            <Pressable
              key={x.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: activo }}
              aria-selected={activo}
              onPress={() => {
                setElegidoId(x.id);
                setVistaId(null);
                setFiltro(SIN_FILTRO);
              }}
              style={[estilos.opcion, activo && estilos.opcionActiva]}>
              <Text style={[estilos.opcionTexto, activo && { color: color.primario, fontWeight: '700' }]}>{x.titulo}</Text>
            </Pressable>
          );
        })}
      </View>
    ) : null;

  const menu =
    p && paso === 4 ? (
      <MenuApartados
        apartado={apartado}
        onCambio={elegirApartado}
        apartados={APARTADOS_DEL_ANALISIS.filter((a) => a.id !== 'argumentos' || conMatriz)}
        cuenta={(a) => cuentaDeApartado(a, p, fuentes, hoy, argumentos.length)}
        enTira
      />
    ) : null;

  const panel = { backgroundColor: color.superficie, borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, overflow: 'hidden' } as const;
  const enAnalisis = paso === 4;
  const conAnalisis = !!p?.tablero_estado && !armando && !errorDelTablero(p, ahora);
  const relatoDespues = relatoMasNuevo(consulta, consulta.analizado_at);

  const contenidoApartado = (x: Problema, cual: Apartado) => (
    <ContenidoApartado
      // Al cambiar de problema no quedan datos cargados del anterior.
      key={`${x.id}-${cual}`}
      apartado={cual}
      p={x}
      resumen={resumen}
      fuentes={fuentes}
      voces={datos.voces.filter((v) => v.problema_id === x.id)}
      ahora={ahora}
      acciones={acciones(x)}
      datosSueltos={saber?.sueltas ?? null}
      onReintentar={() => armar(x.id)}
      filtro={filtro}
      onFiltro={(f) => {
        setFiltro(f);
        // El documento de al lado acompaña al filtro si el que estaba abierto quedó afuera.
        if (vista && !pasaElFiltro(vista, f)) setVistaId(null);
      }}
      redaccion={{
        escritos: datos.escritos.filter((e) => e.problema_id === x.id),
        onRedactar: (tipo, paso) => paraRedactar({ problemaId: x.id, tipo, ...(paso ? { paso } : {}) }),
        onAbrir: (e) => paraRedactar({ problemaId: x.id, escritoId: e.id }),
      }}
      pasos={{
        agendados: x.caso_id ? [...datos.agendados, ...datos.tareas].filter((v) => v.caso_id === x.caso_id).map((v) => v.titulo) : null,
        onAgendar: (cual) =>
          accion(async () => {
            const v = paraAgendar(cual, x, hoy);
            if (v.fecha === null) return agregarTarea(x.caso_id!, v.titulo);
            const { titulo, fecha, calculado } = v;
            if (calculado) await agregarVencimientoCalculado({ caso_id: x.caso_id!, titulo, fecha, ...calculado });
            else await agregarVencimiento({ caso_id: x.caso_id!, titulo, fecha });
          }),
        onElegir:
          x.decisiones === undefined
            ? null
            : (paso, opcion) =>
                accion(() => {
                  const { [paso]: _, ...otras } = x.decisiones ?? {};
                  return guardarDecisiones(x.id, opcion ? { ...otras, [paso]: opcion } : otras);
                }),
      }}
    />
  );

  const botonesReanalizar =
    p && conAnalisis ? (
      <View style={{ gap: 4 }}>
        <View style={estilos.fila}>
          <Boton titulo="Reanalizar" variante="secundario" chico onPress={() => armar(p.id, porVoces(p), 'haiku')} />
          <Boton titulo="Análisis profundo" variante="texto" chico onPress={() => armar(p.id, porVoces(p), 'sonnet')} />
        </View>
        <TextoSuave chico>{QUE_ES_PROFUNDO}</TextoSuave>
      </View>
    ) : null;

  const contenido = (
    <View style={{ gap: 16, paddingBottom: 24 }}>
      <TituloDelPaso paso={paso} />
      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      {selectorProblemas}

      {paso === 1 ? (
        <>
          {relatoDespues && activos.length > 0 && !analizando ? (
            <View style={[estilos.aviso, estilos.fila, { justifyContent: 'space-between', backgroundColor: color.urgenteSuave, borderColor: color.urgenteBorde }]}>
              <Text style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240, fontSize: 15, lineHeight: 21, color: color.urgente }}>
                Cambiaste el relato después de buscar los problemas. Fijate si aparece alguno nuevo: los que ya confirmaste no se tocan.
              </Text>
              <Boton titulo="Buscar de nuevo" variante="secundario" chico cargando={avanzando} onPress={buscarProblemas} />
            </View>
          ) : null}
          <PasoEntrevista
            consulta={consulta}
            audios={datos.audios}
            documentos={datos.documentos}
            onGuardarRelato={async (relato) => {
              await accion(() => actualizarConsulta(consultaId, { relato }));
            }}
            recargar={recargar}
          />
          <View style={{ gap: 4, alignItems: 'flex-start' }}>
            <BotonBorrar
              titulo="Borrar consulta"
              onConfirmar={async () => {
                try {
                  await borrarConsulta(consultaId);
                  router.back();
                } catch (e) {
                  setErrorAccion(e instanceof Error ? e.message : String(e));
                }
              }}
            />
            <TextoSuave chico>Borra sus audios y el análisis. Los casos que ya abriste desde ella quedan.</TextoSuave>
          </View>
        </>
      ) : null}

      {paso === 2 ? (
        <>
          {analizando ? <Aviso tono="primario" texto="Buscando los problemas jurídicos en lo que contó el cliente. Esta pantalla se actualiza sola." /> : null}
          {consulta.analisis_estado === 'error' && consulta.analisis_error ? <Aviso texto={consulta.analisis_error} /> : null}
          {consulta.analisis_estado === 'generando' && !analizando ? (
            <Aviso texto="La búsqueda tardó demasiado y parece haberse cortado. Podés pedirla de nuevo." />
          ) : null}
          {!analizando && consulta.analisis_estado === 'listo' && activos.length === 0 ? (
            <TextoSuave>No surgió ningún problema jurídico del relato. Sumá más datos en la entrevista o definilo vos.</TextoSuave>
          ) : null}
          {activos.map((x) => (
            <TarjetaConfirmar
              key={x.id}
              p={x}
              unico={activos.length === 1}
              onConfirmar={() => confirmar(x)}
              onDescartar={async () => {
                await accion(() => cambiarEstadoProblema(x.id, 'descartado'));
              }}
              onRestaurar={async () => {}}
              onVerCaso={verCaso}
              recargar={recargar}
            />
          ))}
          {!analizando && (activos.length === 0 || agregandoProblema) ? (
            <View style={[panel, { padding: 20, gap: 14 }]}>
              <Text accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26, fontWeight: '700', color: color.texto }}>
                {activos.length ? 'Agregar otro problema' : 'Definí el problema'}
              </Text>
              <ProblemaSinIA
                consulta={activos.length ? { id: consulta.id, titulo: '', relato: null } : consulta}
                onCreado={async (id) => {
                  setElegidoId(id);
                  await recargar();
                  setAgregandoProblema(false);
                }}
              />
            </View>
          ) : null}
          {!analizando ? (
            <View style={estilos.fila}>
              {activos.length > 0 ? (
                <Boton titulo={agregandoProblema ? 'Cancelar' : '+ Agregar otro problema'} variante="texto" chico onPress={() => setAgregandoProblema(!agregandoProblema)} />
              ) : null}
              {hayMaterial && !audiosPendientes ? (
                <Boton titulo={consulta.analisis_estado ? 'Volver a buscar con IA' : 'Buscar con IA'} variante="texto" chico cargando={avanzando} onPress={buscarProblemas} />
              ) : null}
              {descartados.length > 0 ? (
                <Boton
                  titulo={verDescartados ? 'Ocultar descartados' : `Ver descartados (${descartados.length})`}
                  variante="texto"
                  chico
                  onPress={() => setVerDescartados(!verDescartados)}
                />
              ) : null}
            </View>
          ) : null}
          {verDescartados
            ? descartados.map((x) => (
                <TarjetaConfirmar
                  key={x.id}
                  p={x}
                  unico={false}
                  onConfirmar={async () => {}}
                  onDescartar={async () => {}}
                  onRestaurar={async () => {
                    await accion(() => cambiarEstadoProblema(x.id, 'propuesto'));
                  }}
                  onVerCaso={verCaso}
                  recargar={recargar}
                />
              ))
            : null}
          <TextoSuave chico>
            {activos.length > 1 ? 'Cada problema sigue su propio recorrido. ' : ''}
            {consulta.caso_id ? 'Al confirmarlo se suma al caso.' : 'Al confirmarlo se abre su caso.'} {LEYENDA_IA}
          </TextoSuave>
        </>
      ) : null}

      {p && paso === 3 ? <DocumentosAPedir key={p.id} p={p} accion={accion} /> : null}
      {/* Queda montado en los demás pasos, para no perder una respuesta a medio escribir. */}
      {p && saber ? (
        <View key={`saber-${p.id}`} style={[panel, { paddingTop: 16, gap: 10, display: paso === 3 ? 'flex' : 'none' }]}>
          <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto, paddingHorizontal: 20 }}>
            Datos
          </Text>
          <SeccionFaltaSaber
            p={p}
            estado={saber}
            documentos={docsPendientes}
            telefono={datos.cliente?.telefono ?? null}
            respuestas={(datos.respuestas ?? []).filter((r) => r.problema_id === p.id)}
            cargas={cargas.lista.filter((c) => c.carga.problema_id === p.id)}
            onReintentarCarga={cargas.reintentar}
            recargar={recargar}
            armando={armando}
            onReanalizar={async () => {
              irAPaso(4);
              await armar(p.id, porVoces(p), 'haiku');
            }}
          />
        </View>
      ) : null}

      {p && (paso === 4 || paso === 5) && (armando || errorDelTablero(p, ahora)) ? (
        <EstadoDelArmado p={p} ahora={ahora} pidiendo={pidiendo.includes(p.id)} onReintentar={() => armar(p.id)} />
      ) : null}
      {p && enAnalisis && conAnalisis && relatoMasNuevo(consulta, p.tablero_at) ? (
        <Aviso texto="Cambiaste el relato después de este análisis. Conviene reanalizar." />
      ) : null}
      {p && enAnalisis && situacion.faltan > 0 && !armando ? (
        <View style={[estilos.aviso, estilos.fila, { justifyContent: 'space-between', backgroundColor: color.urgenteSuave, borderColor: color.urgenteBorde }]}>
          <Text style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240, fontSize: 15, lineHeight: 21, color: color.urgente }}>
            <Text style={{ fontWeight: '700' }}>{cuantoFalta(situacion.faltan)} {situacion.faltan === 1 ? 'dato o documento' : 'datos o documentos'}.</Text> Cuando lleguen, cargalos y reanalizá.
          </Text>
          <Boton titulo="Ver qué falta" variante="secundario" chico onPress={() => irAPaso(3)} />
        </View>
      ) : null}
      {/* Queda montado en los demás pasos, para no perder lo elegido. */}
      {p && estaConfirmado(p) ? (
        <View style={[panel, { display: enAnalisis ? 'flex' : 'none' }]}>
          {ancha ? menu : null}
          {/* La matriz queda armada aunque se mire otro apartado: así no se pierde lo que se está escribiendo. */}
          {conMatriz ? (
            <View key={`matriz-${p.id}`} style={{ display: enAnalisis && apartado === 'argumentos' ? 'flex' : 'none' }}>
              <MatrizArgumentos
                p={p}
                argumentos={argumentos}
                fuentes={fuentes}
                acciones={{
                  onCrear: (textos, proponer) =>
                    accion(async () => {
                      const ids = await crearArgumentos(p.id, textos, siguienteOrden);
                      if (!proponer) return;
                      // Se ven enseguida; el título y el fundamento llegan unos segundos después.
                      await recargar();
                      await proponerArgumentos(p.id, ids);
                    }),
                  onProponer: (ids) => accion(() => proponerArgumentos(p.id, ids)),
                  onAprobar: (id, quedan) => accion(() => aprobarSugeridos(id, quedan)),
                  onGuardar: async (id, cambios) => {
                    await guardarArgumento(id, cambios);
                    await recargar();
                  },
                  onBorrar: (id) => accion(() => borrarArgumento(id)),
                  onVer: (f) => {
                    if (ancha) {
                      // Sin filtro, así la fuente se ve en la lista.
                      setFiltro(SIN_FILTRO);
                      elegirApartado('fuentes');
                    }
                    setVistaId(f.id);
                  },
                  onBuscarFuente: () => elegirApartado('fuentes'),
                }}
              />
            </View>
          ) : null}
          {/* Queda montado para no perder los resultados al mirar otro apartado. */}
          <View key={`voces-${p.id}`} style={{ display: apartado === 'fuentes' ? 'flex' : 'none' }}>
            <BuscarPorVoces
              problemaId={p.id}
              guardadas={datos.voces.filter((v) => v.problema_id === p.id)}
              fuentes={fuentes}
              sinAnalisis={!p.tablero_estado}
              margen={20}
              recargar={recargar}
            />
          </View>
          {apartado === 'argumentos' ? null : (
            <View style={{ paddingTop: apartado === 'fuentes' ? 0 : 20 }}>{contenidoApartado(p, apartado)}</View>
          )}
          {apartado === 'fuentes' ? (
            <AnalizarConIA
              fuentes={fuentes}
              armando={armando}
              margen={20}
              onAnalizar={(modelo) => armar(p.id, true, modelo)}
              onBuscarTodo={() => armar(p.id, false, 'haiku')}
            />
          ) : null}
        </View>
      ) : null}
      {enAnalisis ? botonesReanalizar : null}

      {p && paso === 5 ? (
        <>
          {p.tablero_estado || armando ? (
            <View style={[panel, { paddingTop: 20 }]}>{contenidoApartado(p, 'hacer')}</View>
          ) : (
            <View style={[panel, { padding: 20, gap: 10, alignItems: 'flex-start' }]}>
              <Text style={{ fontSize: 16, lineHeight: 23, color: color.texto }}>
                Todavía no hiciste el análisis, así que no hay caminos propuestos. Podés hacerlo o armar los pasos vos.
              </Text>
              <Boton titulo="Ir al análisis" variante="secundario" chico onPress={() => irAPaso(4)} />
            </View>
          )}
          <AgregarPaso
            key={p.id}
            sinDemanda={!!p.caso_id && porBloquesDe(p).length > 0}
            tareas={p.caso_id ? datos.tareas.filter((t) => t.caso_id === p.caso_id).map((t) => t.titulo) : null}
            onRedactar={(tipo) => paraRedactar({ problemaId: p.id, tipo })}
            onTarea={async (titulo) => {
              await accion(() => agregarTarea(p.caso_id!, titulo));
            }}
          />
          <View style={estilos.fila}>
            {p.caso_id ? <Boton titulo="Ver el caso" variante="secundario" chico onPress={() => verCaso(p.caso_id!)} /> : null}
            <Boton
              titulo="Generar informe"
              variante="secundario"
              chico
              onPress={() => router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/informe', params: { clienteId, consultaId } })}
            />
          </View>
        </>
      ) : null}
    </View>
  );

  const documento = (cerrar?: () => void) =>
    vista && p ? (
      <PanelDocumento
        key={vista.id}
        f={vista}
        onCerrar={cerrar}
        textoCerrar="Volver"
        acciones={<AccionesDeFuente f={vista} acciones={acciones(p)} />}
      />
    ) : null;

  // Lo que sigue: un solo botón destacado por paso.
  const escrito = p && conAnalisis ? escritoQueSigue(p, hoy) : null;
  const redaccion = escrito ? buscarRedaccion(escrito.escrito) : undefined;
  /** Los que ya están preparados para este tema: reemplazan a la demanda general. */
  const preparados = p ? porBloquesDe(p) : [];
  const propuesto = activos.length === 1 && !estaConfirmado(activos[0]) ? activos[0] : null;
  const siguiente: { titulo: string; nota?: string; deshabilitado?: boolean; secundario?: boolean; onPress: () => void } | null =
    paso === 1
      ? activos.length > 0 || analizando
        ? { titulo: 'Ver el problema jurídico', onPress: () => irAPaso(2) }
        : {
            titulo: 'Buscar el problema jurídico',
            deshabilitado: !hayMaterial || audiosPendientes,
            nota: audiosPendientes ? 'Esperá a que terminen de pasarse los audios a texto.' : hayMaterial ? undefined : 'Primero cargá lo que contó el cliente.',
            onPress: buscarProblemas,
          }
      : paso === 2
        ? propuesto
          ? { titulo: 'Confirmar y ver qué falta', onPress: () => confirmar(propuesto) }
          : activos.length > 0
            ? { titulo: 'Ver qué falta', deshabilitado: confirmados.length === 0, nota: confirmados.length ? undefined : 'Confirmá al menos un problema.', onPress: () => {
                if (!estaConfirmado(p)) setElegidoId(confirmados[0].id);
                irAPaso(3);
              } }
            : null
        : paso === 3
          ? {
              titulo: p?.tablero_estado ? 'Ver el análisis' : situacion.faltan ? 'Analizar con lo que tengo' : 'Analizar el caso',
              nota: situacion.faltan ? `${cuantoFalta(situacion.faltan)}. Podés avanzar igual y sumarlo después.` : undefined,
              onPress: () => irAPaso(4),
            }
          : paso === 4
            ? p?.tablero_estado || armando
              ? { titulo: 'Elegir la estrategia', onPress: () => irAPaso(5) }
              : { titulo: 'Seguir sin analizar', secundario: true, onPress: () => irAPaso(5) }
            : preparados.length > 0 && p?.caso_id && (!redaccion || redaccion.id === 'demanda')
              ? {
                  titulo: preparados.length === 1 ? preparados[0].boton : 'Elegir el escrito',
                  onPress: () =>
                    preparados.length === 1
                      ? router.push({ pathname: preparados[0].ruta, params: { clienteId, casoId: p.caso_id! } })
                      : paraRedactar({ problemaId: p.id }),
                }
            : redaccion && p
              ? { titulo: redaccion.boton, onPress: () => paraRedactar({ problemaId: p.id, tipo: redaccion.id, paso: escrito!.paso }) }
              : null;
  const pie = siguiente ? (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 8,
        columnGap: 20,
        paddingHorizontal: margen,
        paddingVertical: 12,
        backgroundColor: color.superficie,
        borderTopWidth: 1,
        borderTopColor: color.borde,
      }}>
      {siguiente.nota ? <TextoSuave>{siguiente.nota}</TextoSuave> : null}
      {paso === 1 && hayMaterial && activos.length === 0 && !analizando ? <Boton titulo="Seguir sin IA" variante="texto" onPress={() => irAPaso(2)} /> : null}
      <View style={ancha ? undefined : { width: '100%' }}>
        <Boton titulo={siguiente.titulo} variante={siguiente.secundario ? 'secundario' : 'primario'} cargando={avanzando} deshabilitado={siguiente.deshabilitado} onPress={siguiente.onPress} />
      </View>
    </View>
  ) : null;

  const relato = (
    <View style={{ gap: 16 }}>
      <View style={[estilos.fila, { justifyContent: 'space-between' }]}>
        <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>
          Lo que contó
        </Text>
        <Boton titulo="Cerrar" variante="texto" chico onPress={() => setRelatoAbierto(false)} />
      </View>
      <TextoDelRelato relato={consulta.relato} />
      {datos.audios.length > 0 ? <TextoSuave>Los audios transcriptos están en el paso 1.</TextoSuave> : null}
      <View style={{ alignItems: 'flex-start' }}>
        <Boton titulo="Corregir el relato" variante="secundario" chico onPress={() => irAPaso(1)} />
      </View>
    </View>
  );

  if (!ancha) {
    return (
      <>
        <Stack.Screen options={{ title: 'Consulta' }} />
        <View style={{ flex: 1, backgroundColor: color.fondo }}>
          <ScrollView
            ref={desplazable}
            style={{ flex: 1 }}
            stickyHeaderIndices={menu ? [1] : undefined}
            scrollEventThrottle={32}
            onScroll={(e) => {
              bajada.current = e.nativeEvent.contentOffset.y;
            }}
            keyboardShouldPersistTaps="handled">
            <View
              onLayout={(e) => {
                altoEncabezado.current = e.nativeEvent.layout.height;
              }}>
              {encabezado}
            </View>
            <View>{menu}</View>
            <View style={{ padding: margen }}>{contenido}</View>
          </ScrollView>
          {pie}
        </View>
        <Modal visible={!!vista} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setVistaId(null)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: color.superficie }}>{documento(() => setVistaId(null))}</SafeAreaView>
        </Modal>
        <Modal visible={relatoAbierto} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setRelatoAbierto(false)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: color.superficie }}>
            <ScrollView contentContainerStyle={{ padding: 20 }}>{relato}</ScrollView>
          </SafeAreaView>
        </Modal>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Consulta' }} />
      <View style={{ flex: 1, backgroundColor: color.fondo }}>
        {encabezado}
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <ScrollView ref={desplazable} style={{ flex: 1 }} contentContainerStyle={{ padding: margen, maxWidth: vista || enAnalisis ? undefined : 1240 }} keyboardShouldPersistTaps="handled">
            {contenido}
          </ScrollView>
          {vista ? (
            <View style={[panel, { flex: 1.1, marginVertical: 16, marginRight: 16 }]} accessibilityLiveRegion="polite">
              {documento()}
            </View>
          ) : null}
          {relatoAbierto ? (
            <ScrollView
              accessibilityLabel="Relato del cliente"
              style={{ width: ANCHO_RELATO, flexGrow: 0, flexShrink: 0, backgroundColor: color.superficie, borderLeftWidth: 1, borderLeftColor: color.borde }}
              contentContainerStyle={{ padding: 20 }}>
              {relato}
            </ScrollView>
          ) : null}
        </View>
        {pie}
      </View>
    </>
  );
}
