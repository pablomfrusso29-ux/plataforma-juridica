// Tablero de análisis, estilo «Mesa de trabajo»: un apartado por vez, con el
// menú al costado y el documento de la fuente al lado. En celular el menú es
// una tira arriba y el documento se abre encima. Cada apartado se completa a
// medida que el servidor avanza («Buscando fallos…»), sin bloquear la pantalla.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnalizarConIA, QUE_ES_PROFUNDO } from '@/components/AnalizarConIA';
import { MatrizArgumentos } from '@/components/Argumentos';
import { BuscarPorVoces } from '@/components/BuscarPorVoces';
import { PanelDocumento } from '@/components/CitaVerificable';
import { ProblemaSinIA } from '@/components/ProblemaSinIA';
import { SeccionFaltaSaber, useCargasDeRespuestas } from '@/components/Respuestas';
import {
  AccionesDeFuente,
  ContenidoApartado,
  EstadoDelArmado,
  MenuApartados,
  TituloProblema,
  type AccionesFuente,
} from '@/components/Tablero';
import { color, noche, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, TextoSuave, useEscritorio } from '@/components/ui';
import {
  agregarFuenteAlArgumento,
  agregarFuenteAlCaso,
  agregarVencimiento,
  agregarVencimientoCalculado,
  analizarConsulta,
  borrarArgumento,
  cambiarEstadoProblema,
  cotejarFuente,
  aprobarSugeridos,
  crearArgumentos,
  decidirFuente,
  guardarArgumento,
  proponerArgumentos,
  guardarDecisiones,
  obtenerTablero,
  pedirTablero,
  quitarFuenteDelArgumento,
  vincularProblemaACaso,
} from '@/lib/datos';
import { formatoLargo, hoyISO } from '@/lib/fechas';
import { fechaDelEncabezado, paraAgendar } from '@/lib/que-hacer';
import {
  APARTADOS,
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

const ANCHO_MENU = 220;

export default function TableroAnalisis() {
  const { clienteId, consultaId, apartado: pedido, problemaId: problemaPedido } = useLocalSearchParams<{
    clienteId: string;
    consultaId: string;
    apartado?: string;
    problemaId?: string;
  }>();
  const { datos, error, cargando, recargar } = useCarga(() => obtenerTablero(consultaId), consultaId);
  /** Entran el menú, el contenido y el documento lado a lado. */
  const ancha = useEscritorio();
  const insets = useSafeAreaInsets();
  const [ahora, setAhora] = useState(() => Date.now());
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [apartadoElegido, setApartado] = useState<Apartado | null>(() => APARTADOS.find((a) => a.id === pedido)?.id ?? null);
  const [elegidoId, setElegidoId] = useState<string | null>(problemaPedido ?? null);
  const [verDescartados, setVerDescartados] = useState(false);
  const [reanalizando, setReanalizando] = useState(false);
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

  async function accion(f: () => Promise<unknown>) {
    setErrorAccion(null);
    try {
      await f();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    } finally {
      await recargar();
    }
  }

  /** Con soloElegidas la IA lee solo lo marcado; en false busca todo; sin indicar, retoma lo que se cortó. */
  async function armar(problemaId: string, soloElegidas?: boolean, modelo?: ModeloAnalisis) {
    if (enCamino.current.has(problemaId)) return;
    enCamino.current.add(problemaId);
    setPidiendo([...enCamino.current]);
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
  // Sin análisis todavía, se empieza por elegir las fuentes.
  const apartado = apartadoElegido ?? (p && !p.tablero_estado ? 'fuentes' : 'hacer');
  // La fuente abierta se lee de los datos frescos (puede cambiar su decisión).
  // En escritorio, si no se eligió ninguna, se muestra la primera de la lista.
  // La matriz de argumentos usa todo el ancho.
  const vista: FuenteProblema | null =
    ancha && apartado === 'argumentos'
      ? null
      : (fuentes.find((f) => f.id === vistaId) ?? (ancha ? (visibles.find((f) => pasaElFiltro(f, filtroVigente(filtro, visibles))) ?? visibles[0] ?? null) : null));
  const conMatriz = datos.argumentos !== null;
  const argumentos = p ? (datos.argumentos ?? []).filter((a) => a.problema_id === p.id) : [];
  const saber = p && datos.respuestas ? estadoDeFaltaSaber(p, datos.respuestas) : null;
  // Se muestra también sin preguntas: siempre se puede sumar un dato.
  const visible = (a: Apartado) => (a === 'argumentos' ? conMatriz : a === 'saber' ? !!saber : true);
  const siguienteOrden = Math.max(0, ...argumentos.map((a) => a.orden)) + 1;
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

  function botonesProblema(p: Problema) {
    const casoDeConsulta = consulta?.caso_id ?? null;
    const conAnalisis = !!p.tablero_estado && !tableroEnCurso(p, ahora) && !errorDelTablero(p, ahora) && p.estado !== 'descartado';
    return (
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {p.estado === 'aceptado' && p.caso_id ? (
            <Boton
              titulo="Ver el caso"
              variante="secundario"
              chico
              onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: p.caso_id! } })}
            />
          ) : p.estado === 'propuesto' ? (
            <Boton
              titulo={casoDeConsulta ? 'Sumar al caso' : 'Abrir caso'}
              chico
              onPress={() =>
                accion(async () => {
                  if (casoDeConsulta) {
                    await vincularProblemaACaso(p.id, casoDeConsulta);
                  } else {
                    const casoId = await aceptarYAgendar(p);
                    router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId } });
                  }
                })
              }
            />
          ) : null}
          {p.estado !== 'descartado' ? (
            <Boton
              titulo="Redactar escrito"
              variante="secundario"
              chico
              deshabilitado={tableroEnCurso(p, ahora)}
              onPress={() => paraRedactar({ problemaId: p.id })}
            />
          ) : null}
          {conAnalisis ? (
            <>
              <Boton
                titulo="Reanalizar"
                variante="texto"
                chico
                cargando={pidiendo.includes(p.id)}
                onPress={() => armar(p.id, porVoces(p), 'haiku')}
              />
              <Boton
                titulo="Análisis profundo"
                variante="texto"
                chico
                deshabilitado={pidiendo.includes(p.id)}
                onPress={() => armar(p.id, porVoces(p), 'sonnet')}
              />
            </>
          ) : null}
          {p.estado === 'propuesto' ? (
            <Boton titulo="Descartar" variante="texto" chico onPress={() => accion(() => cambiarEstadoProblema(p.id, 'descartado'))} />
          ) : null}
          {p.estado === 'descartado' ? (
            <Boton titulo="Volver a proponer" variante="texto" chico onPress={() => accion(() => cambiarEstadoProblema(p.id, 'propuesto'))} />
          ) : null}
        </View>
        {conAnalisis ? <TextoSuave chico>{QUE_ES_PROFUNDO}</TextoSuave> : null}
      </View>
    );
  }

  const irAConsulta = () =>
    router.dismissTo({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId } });

  const paraRedactar = (params: Record<string, string>) =>
    router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/redactar', params: { clienteId, consultaId, ...params } });

  const reanalizarTodo = async () => {
    setReanalizando(true);
    await accion(() => analizarConsulta(consultaId));
    setReanalizando(false);
  };

  function elegirApartado(a: Apartado) {
    setApartado(a);
    const inicio = ancha ? 0 : altoEncabezado.current;
    if (ancha || bajada.current > inicio) desplazable.current?.scrollTo({ y: inicio, animated: false });
  }

  const textoAnalizar = consulta.analisis_estado ? 'Reanalizar la consulta' : 'Analizar la consulta con IA';
  const generarInforme = (
    <Boton
      titulo="Generar informe"
      chico
      deshabilitado={activos.length === 0}
      onPress={() => router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/informe', params: { clienteId, consultaId } })}
    />
  );

  const urgente = luz !== 'verde';
  // Si el plazo de la norma ya venció, el que indicó la notificación o, si no hay, el que venció.
  const limite = venc ? null : fechaDelEncabezado(problemas, hoy);
  const fechaVisible = venc?.fecha ?? limite?.fecha ?? null;
  const textoVence = !fechaVisible
    ? 'Sin vencimiento calculado'
    : fechaVisible === hoy
      ? `Vence hoy, ${formatoLargo(hoy).toLowerCase()}`
      : `${fechaVisible < hoy ? 'Venció' : 'Vence'} el ${formatoLargo(fechaVisible).toLowerCase()}`;
  const encabezado = (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 12,
        columnGap: 24,
        paddingHorizontal: 20,
        paddingVertical: 14,
        paddingTop: 14 + (ancha ? insets.top : 0),
        backgroundColor: color.superficie,
        borderBottomWidth: 1,
        borderBottomColor: color.borde,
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
      {generarInforme}
    </View>
  );

  // Con varios problemas se elige cuál mirar; con uno solo, el selector no aparece.
  const selectorProblemas =
    activos.length > 1 ? (
      <View style={{ gap: 2 }}>
        <Text style={{ fontSize: 14, color: noche.texto, paddingHorizontal: 14, paddingBottom: 4 }}>Problemas</Text>
        {activos.map((x, i) => {
          const activo = x.id === p?.id;
          return (
            <Pressable
              key={x.id}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              onPress={() => {
                setElegidoId(x.id);
                setVistaId(null);
                setFiltro(SIN_FILTRO);
                elegirApartado(apartado);
              }}
              style={({ pressed }) => ({
                minHeight: 44,
                justifyContent: 'center',
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 6,
                backgroundColor: activo || pressed ? noche.linea : 'transparent',
              })}>
              <Text style={{ fontSize: 15, lineHeight: 20, fontWeight: activo ? '700' : '500', color: '#FFFFFF' }}>
                {i + 1}. {x.titulo}
              </Text>
            </Pressable>
          );
        })}
      </View>
    ) : null;

  const menu = p ? (
    <MenuApartados apartado={apartado} onCambio={elegirApartado} apartados={APARTADOS.filter((a) => visible(a.id))}
      cuenta={(a) => cuentaDeApartado(a, p, fuentes, hoy, argumentos.length, saber?.pendientes.length)} enTira={!ancha} />
  ) : null;

  const avisos = (
    <>
      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      {analizando ? <Aviso tono="primario" texto="Analizando el relato y separando los problemas jurídicos…" /> : null}
      {consulta.analisis_estado === 'error' && consulta.analisis_error ? <Aviso texto={consulta.analisis_error} /> : null}
      {!analizando && consulta.analisis_estado === 'listo' && activos.length === 0 ? (
        <TextoSuave>No surgió ningún problema jurídico del relato. Sumá más datos y reanalizá.</TextoSuave>
      ) : null}
    </>
  );

  // En celular el título y los botones del problema van solo en el primer apartado, para no empujar el resto.
  const conProblema = ancha || apartado === 'hacer';
  const panel = { backgroundColor: color.superficie, borderWidth: 1, borderColor: color.borde, borderRadius: radio.chico, overflow: 'hidden' } as const;

  const contenido = (
    <View style={{ gap: 12, paddingBottom: ancha ? 0 : 40 }}>
      {avisos}
      {p ? (
        <View style={panel}>
          {conProblema ? (
            <View style={{ padding: 20, gap: 12, borderBottomWidth: 1, borderBottomColor: color.linea }}>
              {/* Con un solo problema, la urgencia ya está en el encabezado. */}
              <TituloProblema p={p} conUrgencia={activos.length > 1} />
              {botonesProblema(p)}
            </View>
          ) : null}
          {tableroEnCurso(p, ahora) || errorDelTablero(p, ahora) ? (
            <View style={{ padding: 20, paddingBottom: 4 }}>
              <EstadoDelArmado p={p} ahora={ahora} pidiendo={pidiendo.includes(p.id)} onReintentar={() => armar(p.id)} />
            </View>
          ) : null}
          <Text accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26, fontWeight: '700', color: color.texto, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10 }}>
            {APARTADOS.find((a) => a.id === apartado)?.titulo}
          </Text>
          {/* La matriz queda armada aunque se mire otro apartado: así no se pierde lo que se está escribiendo. */}
          {conMatriz ? (
            <View key={`matriz-${p.id}`} style={{ display: apartado === 'argumentos' ? 'flex' : 'none' }}>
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
          {/* También queda montado, para no perder una respuesta a medio escribir. */}
          {saber ? (
            <View key={`saber-${p.id}`} style={{ display: apartado === 'saber' ? 'flex' : 'none' }}>
              <SeccionFaltaSaber
                p={p}
                estado={saber}
                telefono={datos.cliente?.telefono ?? null}
                respuestas={(datos.respuestas ?? []).filter((r) => r.problema_id === p.id)}
                cargas={cargas.lista.filter((c) => c.carga.problema_id === p.id)}
                onReintentarCarga={cargas.reintentar}
                recargar={recargar}
                armando={tableroEnCurso(p, ahora) || pidiendo.includes(p.id)}
                onReanalizar={async () => {
                  elegirApartado('hacer');
                  await armar(p.id, porVoces(p), 'haiku');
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
          {apartado === 'argumentos' || apartado === 'saber' ? null : (
            <ContenidoApartado
              // Al cambiar de problema no quedan datos cargados del anterior.
              key={p.id}
              apartado={apartado}
              p={p}
              resumen={resumen}
              fuentes={fuentes}
              voces={datos.voces.filter((v) => v.problema_id === p.id)}
              ahora={ahora}
              acciones={acciones(p)}
              datosSueltos={saber?.sueltas ?? null}
              onReintentar={() => armar(p.id)}
              filtro={filtro}
              onFiltro={(f) => {
                setFiltro(f);
                // El documento de al lado acompaña al filtro si el que estaba abierto quedó afuera.
                if (vista && !pasaElFiltro(vista, f)) setVistaId(null);
              }}
              redaccion={{
                escritos: datos.escritos.filter((e) => e.problema_id === p.id),
                onRedactar: (tipo, paso) => paraRedactar({ problemaId: p.id, tipo, ...(paso ? { paso } : {}) }),
                onAbrir: (e) => paraRedactar({ problemaId: p.id, escritoId: e.id }),
              }}
              pasos={{
                agendados: p.caso_id ? datos.agendados.filter((v) => v.caso_id === p.caso_id).map((v) => v.titulo) : null,
                onAgendar: (x) =>
                  accion(async () => {
                    const { titulo, fecha, calculado } = paraAgendar(x, p, hoy);
                    if (calculado) await agregarVencimientoCalculado({ caso_id: p.caso_id!, titulo, fecha, ...calculado });
                    else await agregarVencimiento({ caso_id: p.caso_id!, titulo, fecha });
                  }),
                onElegir:
                  p.decisiones === undefined
                    ? null
                    : (paso, opcion) =>
                        accion(() => {
                          const { [paso]: _, ...otras } = p.decisiones ?? {};
                          return guardarDecisiones(p.id, opcion ? { ...otras, [paso]: opcion } : otras);
                        }),
              }}
            />
          )}
          {apartado === 'fuentes' ? (
            <AnalizarConIA
              fuentes={fuentes}
              armando={tableroEnCurso(p, ahora) || pidiendo.includes(p.id)}
              margen={20}
              onAnalizar={async (modelo) => {
                elegirApartado('hacer');
                await armar(p.id, true, modelo);
              }}
              onBuscarTodo={async () => {
                elegirApartado('hacer');
                await armar(p.id, false, 'haiku');
              }}
            />
          ) : null}
        </View>
      ) : null}
      {/* Sin problemas todavía: se define a mano, sin IA. */}
      {!p && !analizando ? (
        <View style={[panel, { padding: 20, gap: 14 }]}>
          <Text accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26, fontWeight: '700', color: color.texto }}>
            Definí el problema
          </Text>
          <ProblemaSinIA
            consulta={consulta}
            onCreado={async (id) => {
              setElegidoId(id);
              await recargar();
            }}
          />
        </View>
      ) : null}

      {descartados.length > 0 ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Boton
            titulo={verDescartados ? 'Ocultar problemas descartados' : `Ver problemas descartados (${descartados.length})`}
            variante="texto"
            chico
            onPress={() => setVerDescartados(!verDescartados)}
          />
        </View>
      ) : null}
      {verDescartados
        ? descartados.map((x) => (
            <View key={x.id} style={[panel, { padding: 20, gap: 8 }]}>
              <TituloProblema p={x} />
              {botonesProblema(x)}
            </View>
          ))
        : null}
      {!ancha ? (
        <View style={{ gap: 4, alignItems: 'flex-start' }}>
          <Boton titulo={textoAnalizar} variante="texto" chico cargando={reanalizando} deshabilitado={analizando} onPress={reanalizarTodo} />
          <Text style={{ paddingHorizontal: 12, fontSize: 14, lineHeight: 20, color: color.textoSuave }}>{LEYENDA_IA}</Text>
        </View>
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

  if (!ancha) {
    return (
      <>
        <Stack.Screen options={{ title: 'Tablero de análisis', headerShown: true }} />
        <View style={{ flex: 1, backgroundColor: color.fondo }}>
          <ScrollView
            ref={desplazable}
            stickyHeaderIndices={[1]}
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
            <View style={{ backgroundColor: noche.fondo }}>
              {selectorProblemas ? <View style={{ padding: 8, paddingBottom: 0 }}>{selectorProblemas}</View> : null}
              {menu}
            </View>
            <View style={{ padding: 12 }}>{contenido}</View>
          </ScrollView>
        </View>
        <Modal visible={!!vista} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setVistaId(null)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: color.superficie }}>{documento(() => setVistaId(null))}</SafeAreaView>
        </Modal>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Tablero de análisis', headerShown: false }} />
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: color.fondo }}>
        <ScrollView
          style={{ width: ANCHO_MENU, flexGrow: 0, flexShrink: 0, backgroundColor: noche.fondo }}
          contentContainerStyle={{ flexGrow: 1, padding: 12, paddingTop: 12 + insets.top, gap: 18 }}>
          <Pressable accessibilityRole="link" onPress={irAConsulta} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#FFFFFF' }}>← Consulta</Text>
          </Pressable>
          {selectorProblemas}
          {menu}
          <View style={{ borderTopWidth: 1, borderTopColor: noche.linea, paddingTop: 12, gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              disabled={analizando || reanalizando}
              accessibilityState={{ disabled: analizando || reanalizando, busy: reanalizando }}
              onPress={reanalizarTodo}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, opacity: pressed || analizando || reanalizando ? 0.6 : 1 })}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: '#FFFFFF' }}>{reanalizando ? 'Analizando…' : textoAnalizar}</Text>
            </Pressable>
            <Text style={{ paddingHorizontal: 14, fontSize: 13, lineHeight: 19, color: noche.texto }}>
              Conserva los problemas y las fuentes que ya decidiste, las citas cotejadas, tus argumentos y tus respuestas.
            </Text>
            <Text style={{ paddingHorizontal: 14, fontSize: 13, lineHeight: 19, color: noche.texto }}>{LEYENDA_IA}</Text>
          </View>
        </ScrollView>
        <View style={{ flex: 1 }}>
          {encabezado}
          <View style={{ flex: 1, flexDirection: 'row', gap: 16, padding: 16 }}>
            <ScrollView ref={desplazable} style={{ flex: 1, maxWidth: vista || apartado === 'argumentos' ? undefined : 900 }} keyboardShouldPersistTaps="handled">
              {contenido}
            </ScrollView>
            {vista ? (
              <View style={[panel, { flex: 1.25 }]} accessibilityLiveRegion="polite">
                {documento()}
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </>
  );
}
