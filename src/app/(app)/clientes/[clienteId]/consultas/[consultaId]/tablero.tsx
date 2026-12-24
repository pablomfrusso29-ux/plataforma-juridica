// Tablero de análisis: una columna por problema en escritorio y acordeón en
// celular, con nueve secciones fijas que se completan a medida que el
// servidor avanza («Buscando fallos…»), sin bloquear la pantalla.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PanelDocumento } from '@/components/CitaVerificable';
import { ColumnaProblema, TituloProblema, type AccionesFuente } from '@/components/Tablero';
import { color, fuenteTitulo, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, TextoSuave } from '@/components/ui';
import {
  aceptarProblema,
  agregarFuenteAlCaso,
  analizarConsulta,
  cambiarEstadoProblema,
  decidirFuente,
  obtenerTablero,
  pedirTablero,
  vincularProblemaACaso,
} from '@/lib/datos';
import { formatoLargo, hoyISO } from '@/lib/fechas';
import {
  errorDelTablero,
  LEYENDA_IA,
  MINUTOS_REINTENTO,
  NOMBRE_SEMAFORO,
  proximoVencimiento,
  resumenCorto,
  semaforo,
  tableroEnCurso,
  type Semaforo,
} from '@/lib/tablero';
import type { FuenteProblema, Problema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

const ANCHO_COLUMNAS = 1000;
const ANCHO_COLUMNA = 400;
/** Ancho del documento abierto al lado del tablero, en escritorio. */
const ANCHO_DOCUMENTO = 640;

const COLOR_SEMAFORO: Record<Semaforo, string> = {
  rojo: color.urgenteFuerte,
  amarillo: '#B45309',
  verde: color.ok,
};

export default function TableroAnalisis() {
  const { clienteId, consultaId } = useLocalSearchParams<{ clienteId: string; consultaId: string }>();
  const { datos, error, cargando, recargar } = useCarga(() => obtenerTablero(consultaId), consultaId);
  const { width } = useWindowDimensions();
  const columnas = width >= ANCHO_COLUMNAS;
  const [ahora, setAhora] = useState(() => Date.now());
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [verDescartados, setVerDescartados] = useState(false);
  const [reanalizando, setReanalizando] = useState(false);
  const [vistaId, setVistaId] = useState<string | null>(null);
  const pedidos = useRef(new Set<string>());
  /** Problemas con un pedido de armado en camino, para no mandarlo dos veces. */
  const enCamino = useRef(new Set<string>());
  const [pidiendo, setPidiendo] = useState<string[]>([]);

  const consulta = datos?.consulta;
  const analizando =
    consulta?.analisis_estado === 'generando' &&
    !!consulta.analisis_iniciado_at &&
    ahora - new Date(consulta.analisis_iniciado_at).getTime() < MINUTOS_REINTENTO * 60_000;
  const problemas = useMemo(() => datos?.problemas ?? [], [datos]);
  const enCurso =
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

  // Pedir el tablero de cada problema nuevo (una sola vez por problema).
  useEffect(() => {
    if (analizando) return;
    for (const p of problemas) {
      if (p.estado === 'descartado' || p.tablero_estado || pedidos.current.has(p.id)) continue;
      pedidos.current.add(p.id);
      pedirTablero(p.id)
        .catch((e) => setErrorAccion(e instanceof Error ? e.message : String(e)))
        .finally(() => recargar());
    }
  }, [problemas, analizando, recargar]);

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

  async function armar(problemaId: string) {
    if (enCamino.current.has(problemaId)) return;
    enCamino.current.add(problemaId);
    setPidiendo([...enCamino.current]);
    await accion(() => pedirTablero(problemaId));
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
  // La fuente abierta se lee de los datos frescos (puede cambiar su decisión).
  const vista: FuenteProblema | null = datos.fuentes.find((f) => f.id === vistaId) ?? null;
  const conPanel = columnas && !!vista;
  const anchoPanel = Math.min(ANCHO_DOCUMENTO, Math.round(width * 0.46));
  const anchoTablero = conPanel ? width - anchoPanel : width;

  function acciones(p: Problema): AccionesFuente {
    return {
      casoId: p.caso_id ?? consulta?.caso_id ?? null,
      onDecidir: (f, decision) => accion(() => decidirFuente(f.id, decision)),
      onAgregarAlCaso: async (f, casoId) => {
        const nuevo = await agregarFuenteAlCaso(f, casoId);
        await decidirFuente(f.id, 'aceptada');
        await recargar();
        return nuevo;
      },
      onError: setErrorAccion,
      onVer: (f) => setVistaId(f.id),
      vistaId,
    };
  }

  function botonesProblema(p: Problema) {
    const casoDeConsulta = consulta?.caso_id ?? null;
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {p.estado === 'aceptado' && p.caso_id ? (
          <Boton
            titulo="Ver el caso"
            chico
            onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: p.caso_id! } })}
          />
        ) : p.estado === 'propuesto' ? (
          <Boton
            titulo={casoDeConsulta ? 'Aceptar y vincular al caso' : 'Aceptar problema'}
            chico
            onPress={() =>
              accion(async () => {
                if (casoDeConsulta) {
                  await vincularProblemaACaso(p.id, casoDeConsulta);
                } else {
                  const casoId = await aceptarProblema(p.id);
                  router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId } });
                }
              })
            }
          />
        ) : null}
        {p.estado !== 'descartado' ? (
          <Boton
            titulo="Pasar a escrito"
            variante="secundario"
            chico
            deshabilitado={p.tablero_estado !== 'listo'}
            onPress={() =>
              router.push({
                pathname: '/clientes/[clienteId]/consultas/[consultaId]/escrito',
                params: { clienteId, consultaId, problemaId: p.id },
              })
            }
          />
        ) : null}
        {!tableroEnCurso(p, ahora) && !errorDelTablero(p, ahora) && p.estado !== 'descartado' ? (
          <Boton
            titulo="Reanalizar"
            variante="texto"
            chico
            cargando={pidiendo.includes(p.id)}
            onPress={() => armar(p.id)}
          />
        ) : null}
        {p.estado === 'propuesto' ? (
          <Boton titulo="Descartar" variante="texto" chico onPress={() => accion(() => cambiarEstadoProblema(p.id, 'descartado'))} />
        ) : null}
        {p.estado === 'descartado' ? (
          <Boton titulo="Volver a proponer" variante="texto" chico onPress={() => accion(() => cambiarEstadoProblema(p.id, 'propuesto'))} />
        ) : null}
      </View>
    );
  }

  function columna(p: Problema, i: number, conTitulo: boolean) {
    return (
      <ColumnaProblema
        p={p}
        fuentes={datos!.fuentes.filter((f) => f.problema_id === p.id)}
        voces={datos!.voces.filter((v) => v.problema_id === p.id)}
        ahora={ahora}
        acciones={acciones(p)}
        onReintentar={() => armar(p.id)}
        pidiendo={pidiendo.includes(p.id)}
        redaccion={{
          escritos: datos!.escritos.filter((e) => e.problema_id === p.id),
          onRedactar: (tipo, paso) =>
            router.push({
              pathname: '/clientes/[clienteId]/consultas/[consultaId]/redactar',
              params: { clienteId, consultaId, problemaId: p.id, tipo, ...(paso ? { paso } : {}) },
            }),
          onAbrir: (e) =>
            router.push({
              pathname: '/clientes/[clienteId]/consultas/[consultaId]/redactar',
              params: { clienteId, consultaId, problemaId: p.id, escritoId: e.id },
            }),
        }}
        encabezado={
          <View style={{ gap: 10 }}>
            {conTitulo ? <TituloProblema p={p} numero={i + 1} /> : null}
            {botonesProblema(p)}
          </View>
        }
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.fondo, flexDirection: 'row' }}>
      <Stack.Screen options={{ title: 'Tablero de análisis' }} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: columnas ? 1400 : 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, gap: 14 }}>
          {/* Encabezado */}
          <View style={{ gap: 8 }}>
            {datos.cliente ? <TextoSuave>{datos.cliente.nombre}</TextoSuave> : null}
            <Text style={{ fontFamily: fuenteTitulo, fontSize: 28, lineHeight: 32, color: color.texto }}>{consulta.titulo}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <View
                accessibilityLabel={`Urgencia: ${NOMBRE_SEMAFORO[luz]}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: COLOR_SEMAFORO[luz] }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: COLOR_SEMAFORO[luz] }} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: COLOR_SEMAFORO[luz] }}>{NOMBRE_SEMAFORO[luz]}</Text>
              </View>
              {venc ? (
                <Etiqueta texto={`Próximo vencimiento: ${formatoLargo(venc.fecha)} · ${venc.regla.fuente.norma}`} tono="urgente" />
              ) : (
                <TextoSuave chico>Sin vencimiento calculado</TextoSuave>
              )}
            </View>
            {resumen.map((l, i) => (
              <Text key={i} selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
                {l}
              </Text>
            ))}
          </View>

          <View style={{ backgroundColor: color.primarioSuave, borderRadius: radio.chico, padding: 10 }}>
            <Text style={{ fontSize: 13, color: color.primario, fontWeight: '600' }}>{LEYENDA_IA}</Text>
          </View>

          {/* Barra de acciones */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Boton
              titulo="Generar informe"
              chico
              deshabilitado={activos.length === 0}
              onPress={() => router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/informe', params: { clienteId, consultaId } })}
            />
            <Boton
              titulo="Reanalizar"
              variante="secundario"
              chico
              cargando={reanalizando}
              deshabilitado={analizando}
              onPress={async () => {
                setReanalizando(true);
                pedidos.current.clear();
                await accion(() => analizarConsulta(consultaId));
                setReanalizando(false);
              }}
            />
            <Boton
              titulo="Ver la consulta"
              variante="texto"
              chico
              onPress={() => router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId } })}
            />
          </View>
          <TextoSuave chico>Reanalizar conserva los problemas y las fuentes que ya aceptaste o descartaste.</TextoSuave>

          {errorAccion ? <Aviso texto={errorAccion} /> : null}
          {analizando ? <Aviso tono="primario" texto="Analizando el relato y separando los problemas jurídicos…" /> : null}
          {consulta.analisis_estado === 'error' && consulta.analisis_error ? <Aviso texto={consulta.analisis_error} /> : null}
          {!analizando && consulta.analisis_estado === 'listo' && activos.length === 0 ? (
            <TextoSuave>No surgió ningún problema jurídico del relato. Sumá más datos y reanalizá.</TextoSuave>
          ) : null}

          {/* Problemas */}
          {columnas ? (
            <ScrollView horizontal contentContainerStyle={{ gap: 16, paddingBottom: 8 }}>
              {activos.map((p, i) => (
                <View
                  key={p.id}
                  style={{
                    width:
                      activos.length === 1
                        ? Math.min(760, anchoTablero - 40)
                        : activos.length === 2 && !conPanel
                          ? Math.max(ANCHO_COLUMNA, (Math.min(anchoTablero, 1400) - 56) / 2)
                          : ANCHO_COLUMNA,
                    borderWidth: 1,
                    borderColor: color.borde,
                    borderTopWidth: 4,
                    borderTopColor: p.urgencia === 'alta' ? color.urgenteFuerte : color.primario,
                    borderRadius: radio.medio,
                    padding: 16,
                  }}>
                  {columna(p, i, true)}
                </View>
              ))}
            </ScrollView>
          ) : (
            activos.map((p, i) => {
              const ver = abierto === p.id || (abierto === null && i === 0);
              return (
                <View
                  key={p.id}
                  style={{ borderWidth: 1, borderColor: color.borde, borderLeftWidth: 4, borderLeftColor: p.urgencia === 'alta' ? color.urgenteFuerte : color.primario, borderRadius: radio.medio }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: ver }}
                    onPress={() => setAbierto(ver ? '' : p.id)}
                    style={({ pressed }) => [{ padding: 14, flexDirection: 'row', gap: 8 }, pressed && { backgroundColor: color.neutroSuave }]}>
                    <View style={{ flex: 1 }}>
                      <TituloProblema p={p} numero={i + 1} />
                    </View>
                    <Text style={{ fontSize: 20, color: color.primario }}>{ver ? '▾' : '▸'}</Text>
                  </Pressable>
                  {ver ? <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>{columna(p, i, false)}</View> : null}
                </View>
              );
            })
          )}

          {descartados.length > 0 ? (
            <Boton
              titulo={verDescartados ? 'Ocultar problemas descartados' : `Ver problemas descartados (${descartados.length})`}
              variante="texto"
              chico
              onPress={() => setVerDescartados(!verDescartados)}
            />
          ) : null}
          {verDescartados
            ? descartados.map((p, i) => (
                <View key={p.id} style={{ gap: 8, opacity: 0.8 }}>
                  <TituloProblema p={p} numero={activos.length + i + 1} />
                  {botonesProblema(p)}
                </View>
              ))
            : null}

          <TextoSuave chico>{LEYENDA_IA}</TextoSuave>
        </View>
      </ScrollView>

      {/* Documento de la fuente: al lado en escritorio, encima en celular. */}
      {conPanel && vista ? (
        <View style={{ width: anchoPanel, borderLeftWidth: 1, borderColor: color.borde }} accessibilityLiveRegion="polite">
          <PanelDocumento key={vista.id} f={vista} onCerrar={() => setVistaId(null)} />
        </View>
      ) : null}
      {!columnas ? (
        <Modal visible={!!vista} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setVistaId(null)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: color.fondo }}>
            {vista ? <PanelDocumento key={vista.id} f={vista} onCerrar={() => setVistaId(null)} textoCerrar="Volver a las citas" /> : null}
          </SafeAreaView>
        </Modal>
      ) : null}
    </View>
  );
}
