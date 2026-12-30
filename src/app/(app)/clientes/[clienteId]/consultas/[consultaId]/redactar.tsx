// Redactar un escrito desde el tablero: el abogado elige el tipo y el lado,
// tilda qué argumentos suyos van, suma indicaciones si quiere, y recién al
// confirmar el servidor redacta el proyecto (consume IA) con los hechos del
// problema, esos argumentos y las fuentes del tablero.
// Después se edita, se exporta a Word o PDF, o se copia.
import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PanelDocumento } from '@/components/CitaVerificable';
import { ElegirArgumentos } from '@/components/ElegirArgumentos';
import { ElegirPorBloques } from '@/components/escritos/ElegirPorBloques';
import { LeerEscrito } from '@/components/LeerEscrito';
import { Presentar } from '@/components/Presentar';
import { Desplegable, Enlace, Item, Seccion } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, BotonBorrar, Boton, Campo, Cargando, Columnas, Pantalla, Selector, Subtitulo, Tarjeta, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { fuentesDelPedido, pedidoDeArgumentos, seleccionInicial, type Seleccion } from '@/lib/argumentos';
import { nombreConFecha } from '@/lib/citas';
import { useAuth } from '@/lib/auth';
import {
  borrarEscritoProblema,
  crearDesdePlantilla,
  datosParaCompletar,
  guardarEscritoProblema,
  obtenerEscritoProblema,
  obtenerTablero,
  pedirRedaccion,
} from '@/lib/datos';
import { ESCRITOS, type Escrito } from '@/lib/escritos/catalogo';
import { completarDatos, conMarcas, DONDE_SE_CARGA, NOMBRE_DATO, pendientesDelTexto, type DatoDelEscrito } from '@/lib/escritos/completar';
import { PLANTILLAS_REEMPLAZADAS, porBloquesDe } from '@/lib/escritos/por-bloques';
import { descargarPdf, descargarWord } from '@/lib/escritos/exportar';
import {
  AVISO_PROYECTO,
  buscarRedaccion,
  fuentesParaRedactar,
  NOMBRE_LADO,
  redaccionesDelLado,
  type Lado,
} from '@/lib/redaccion';
import { hoyISO } from '@/lib/fechas';
import { escritoQueSigue, fechasDelEscrito } from '@/lib/que-hacer';
import { armarEscrito, escritoDelProblema, fechaDDMMAAAA } from '@/lib/tablero';
import { NOMBRE_POSICION, type Argumento, type FuenteProblema, type PedidoArgumentos, type Problema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

type Params = { clienteId: string; consultaId: string; problemaId: string; tipo?: string; paso?: string; escritoId?: string; con?: string };

export default function Redactar() {
  const { clienteId, consultaId, problemaId, tipo: tipoParam, paso, escritoId, con } = useLocalSearchParams<Params>();
  const tablero = useCarga(() => obtenerTablero(consultaId), consultaId);
  const p = tablero.datos?.problemas.find((x) => x.id === problemaId) ?? null;
  const fuentes = tablero.datos?.fuentes.filter((f) => f.problema_id === problemaId) ?? [];
  const argumentos = tablero.datos?.argumentos?.filter((a) => a.problema_id === problemaId) ?? [];

  if (tablero.cargando && !tablero.datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (tablero.error || !p) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={tablero.error ?? 'El problema no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }
  return escritoId ? (
    <Proyecto key={escritoId} escritoId={escritoId} fuentes={fuentes} problema={p} clienteId={clienteId} />
  ) : (
    <Pedido
      clienteId={clienteId}
      problema={p}
      ladoInicial={p.lado ?? 'particular'}
      tipoInicial={tipoParam ?? null}
      paso={paso ?? null}
      fuentes={fuentes}
      argumentos={argumentos}
      anterior={pedidoAnterior(con)}
      onCreado={(id) =>
        router.replace({
          pathname: '/clientes/[clienteId]/consultas/[consultaId]/redactar',
          params: { clienteId, consultaId, problemaId, escritoId: id },
        })
      }
    />
  );
}

/** «Volver a redactar» trae lo que se había elegido. */
function pedidoAnterior(con: string | undefined): PedidoArgumentos | null {
  if (!con) return null;
  try {
    const x = JSON.parse(con) as PedidoArgumentos;
    return Array.isArray(x?.lista) ? x : null;
  } catch {
    return null;
  }
}

function Pedido({
  clienteId,
  problema,
  ladoInicial,
  tipoInicial,
  paso: pasoPedido,
  fuentes,
  argumentos,
  anterior,
  onCreado,
}: {
  clienteId: string;
  problema: Problema;
  ladoInicial: Lado;
  tipoInicial: string | null;
  paso: string | null;
  fuentes: FuenteProblema[];
  argumentos: Argumento[];
  anterior: PedidoArgumentos | null;
  onCreado: (id: string) => void;
}) {
  // Sin caso no hay de dónde tomar los datos del escrito por bloques.
  const porBloques = problema.caso_id ? porBloquesDe(problema) : [];
  /** Con un escrito preparado para el tema, la demanda general no se ofrece. */
  const opcionesDe = (l: Lado) => redaccionesDelLado(l).filter((r) => porBloques.length === 0 || r.id !== 'demanda');
  const [otro, setOtro] = useState(false);
  const [lado, setLado] = useState<Lado>(ladoInicial);
  // Si no se llegó desde un paso, se sugiere el escrito que toca según el análisis y lo ya decidido.
  const [sugerencia] = useState(() => (tipoInicial ? null : escritoQueSigue(problema, hoyISO())));
  const sugerido = sugerencia && opcionesDe(lado).some((r) => r.id === sugerencia.escrito) ? sugerencia : null;
  const [tipo, setTipo] = useState<string | null>(opcionesDe(lado).find((r) => r.id === tipoInicial)?.id ?? sugerido?.escrito ?? null);
  const opciones = opcionesDe(lado);
  // Lo demás queda a un toque, salvo que se haya pedido otro escrito.
  const verOtros = porBloques.length === 0 || otro || (!!tipoInicial && tipo === tipoInicial);
  const [indicaciones, setIndicaciones] = useState('');
  const [cambiada, setCambiada] = useState<Seleccion | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const elegido = buscarRedaccion(tipo);
  const paso = pasoPedido ?? (sugerido && tipo === sugerido.escrito ? sugerido.paso : null);
  const fechas = tipo ? fechasDelEscrito(problema, tipo, hoyISO()) : [];
  const vencida = fechas.length > 0 && fechas.every((f) => f.vencida) ? fechas.reduce((a, b) => (b.fecha > a.fecha ? b : a)) : null;
  const seleccion = cambiada ?? seleccionInicial(argumentos, fuentes, anterior);
  const pedido = pedidoDeArgumentos(seleccion, argumentos);
  const conArgumentos = pedido?.lista.length ?? 0;
  const citables = fuentesDelPedido(fuentesParaRedactar(fuentes), argumentos, pedido);
  const sinCotejar = citables.filter((f) => f.cotejada_el === null).length;
  const sugerida = escritoDelProblema(problema);
  const plantillas = (sugerida ? [sugerida, ...ESCRITOS.filter((x) => x !== sugerida)] : ESCRITOS).filter(
    (x) => porBloques.length === 0 || !PLANTILLAS_REEMPLAZADAS.includes(x.id),
  );

  async function usarPlantilla(x: Escrito) {
    setEnviando(true);
    setError(null);
    try {
      const texto = conMarcas(armarEscrito(x, problema, fuentes, hoyISO()));
      onCreado(await crearDesdePlantilla({ problema_id: problema.id, tipo: x.id, titulo: x.titulo, lado, paso, texto }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setEnviando(false);
    }
  }

  return (
    <Pantalla arriba={false} doble sobre={problema.titulo} titulo={elegido ? elegido.titulo : 'Elegí el escrito'}>
      <Stack.Screen options={{ title: 'Redactar escrito' }} />
      <Columnas
        proporcion={1.6}
        izquierda={
          <>
          {problema.caso_id ? <ElegirPorBloques escritos={porBloques} clienteId={clienteId} casoId={problema.caso_id} /> : null}
          {verOtros ? (
          <Tarjeta style={{ gap: 18 }}>
            {porBloques.length > 0 ? <Subtitulo>Otro escrito, con IA</Subtitulo> : null}
            <Selector
              etiqueta="El cliente es"
              opciones={(['particular', 'administracion'] as const).map((l) => ({ valor: l, etiqueta: NOMBRE_LADO[l] }))}
              valor={lado}
              onCambio={(v) => {
                if (!v) return;
                setLado(v);
                if (tipo && !opcionesDe(v).some((r) => r.id === tipo)) setTipo(null);
              }}
            />
            <Selector
              etiqueta="Escrito"
              opciones={opciones.map((r) => ({ valor: r.id, etiqueta: r.titulo }))}
              valor={tipo}
              onCambio={setTipo}
            />
            {sugerido && tipo === sugerido.escrito ? (
              <TextoSuave chico>Sugerido por lo que sigue en «Qué hacer»: {sugerido.paso}. Podés elegir otro.</TextoSuave>
            ) : null}
            {argumentos.length > 0 ? (
              <ElegirArgumentos argumentos={argumentos} fuentes={fuentes} seleccion={seleccion} onCambio={setCambiada} />
            ) : (
              <TextoSuave chico>Si escribís tus argumentos en el análisis, acá elegís con cuáles se arma el escrito.</TextoSuave>
            )}
            <Campo
              etiqueta="Indicaciones para la redacción (opcional)"
              value={indicaciones}
              onChangeText={setIndicaciones}
              placeholder="Por ejemplo: pedir también la suspensión del acto; tono conciliador."
              multiline
            />
            {vencida ? (
              <Aviso
                texto={`El plazo calculado para este escrito venció el ${fechaDDMMAAAA(vencida.fecha)}. El proyecto no va a decir que se presenta en término: confirmalo con la notificación antes de presentarlo.`}
              />
            ) : null}
            {error ? <Aviso texto={error} /> : null}
            <Boton
              titulo={
                !elegido
                  ? 'Elegí un escrito'
                  : conArgumentos > 0
                    ? `Redactar con ${conArgumentos === 1 ? '1 argumento' : `${conArgumentos} argumentos`}`
                    : elegido.boton.replace(/^Redactar/, 'Redactar proyecto de')
              }
              deshabilitado={!elegido}
              cargando={enviando}
              onPress={async () => {
                if (!elegido) return;
                setEnviando(true);
                setError(null);
                try {
                  onCreado(await pedirRedaccion({ problemaId: problema.id, tipo: elegido.id, lado, paso, indicaciones, argumentos: pedido, fechas }));
                } catch (e) {
                  setError(e instanceof Error ? e.message : String(e));
                  setEnviando(false);
                }
              }}
            />
            <TextoSuave chico>
              Los datos que falten quedan marcados «[completar: …]». Usa un análisis del cupo del mes.
            </TextoSuave>
          </Tarjeta>
          ) : (
            <View style={{ alignItems: 'flex-start' }}>
              <Boton titulo="Necesito otro escrito" variante="texto" chico onPress={() => setOtro(true)} />
            </View>
          )}
          </>
        }
        derecha={
          verOtros ? (
          <>
            <Seccion titulo={porBloques.length > 0 ? 'Otro escrito, sin IA' : 'Sin IA'}>
              <TextoSuave>
                Empezá desde una plantilla con los hechos y las citas del análisis. No usa el cupo.
              </TextoSuave>
              <Desplegable titulo="Elegir una plantilla">
                {(cerrar) => (
                  <>
                    {plantillas.map((x) => (
                      <Pressable
                        key={x.id}
                        accessibilityRole="button"
                        disabled={enviando}
                        onPress={() => usarPlantilla(x)}
                        style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
                        <Text style={{ fontSize: 15, lineHeight: 21, color: color.primario }}>
                          {x.titulo}
                          {x === sugerida ? ' (sugerida)' : ''}
                        </Text>
                      </Pressable>
                    ))}
                    <Boton titulo="Cancelar" variante="texto" chico onPress={cerrar} />
                  </>
                )}
              </Desplegable>
            </Seccion>
            {paso ? (
              <Seccion titulo="Paso de la estrategia">
                <Text style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>{paso}</Text>
              </Seccion>
            ) : null}
            <Seccion titulo={citables.length ? `Fuentes que puede citar (${citables.length})` : 'Fuentes que puede citar'}>
              <TextoSuave>
                {citables.length
                  ? pedido && !pedido.otras_fuentes
                    ? 'Solo las de los argumentos que tildaste.'
                    : 'Solo las del tablero que no descartaste, con su pasaje verificado.'
                  : 'El tablero no tiene fuentes: el proyecto va a dejar los fundamentos para completar.'}
              </TextoSuave>
              {sinCotejar > 0 ? (
                <Aviso texto={`Falta cotejar ${sinCotejar} de ${citables.length}. Conviene hacerlo en el análisis antes de presentar el escrito.`} />
              ) : null}
              {citables.map((f) => (
                <Item key={f.id}>
                  <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{nombreConFecha(f)}</Text>
                  <TextoSuave chico>
                    {NOMBRE_POSICION[f.posicion]}
                    {f.cotejada_el === undefined ? '' : f.cotejada_el ? ' · Cotejada' : ' · Sin cotejar'}
                  </TextoSuave>
                </Item>
              ))}
            </Seccion>
          </>
          ) : null
        }
      />
    </Pantalla>
  );
}

/** Con qué empieza cada aviso que el servidor guarda con el escrito. */
const CONFIRMAR = 'Confirmá: ';
const AFUERA = 'Quedó afuera: ';
const sinPrefijo = (x: string, prefijo: string) => x.charAt(prefijo.length).toUpperCase() + x.slice(prefijo.length + 1);

function Proyecto({
  escritoId,
  fuentes,
  problema,
  clienteId,
}: {
  escritoId: string;
  fuentes: FuenteProblema[];
  problema: Problema;
  clienteId: string;
}) {
  const { sesion } = useAuth();
  const { datos: e, error, cargando, recargar } = useCarga(() => obtenerEscritoProblema(escritoId), escritoId);
  // Lo ya cargado se completa acá, sin pasar por la IA. Si no se puede leer, quedan las marcas.
  const { datos: cargados, recargar: releerCargados } = useCarga(
    async () => (sesion ? datosParaCompletar(clienteId, problema.caso_id, sesion.user.id) : null),
    `${clienteId}-${problema.caso_id}`,
  );
  const [texto, setTexto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [vista, setVista] = useState<FuenteProblema | null>(null);
  const [modo, setModo] = useState<'leer' | 'editar'>('leer');
  const { height } = useWindowDimensions();
  const ancho = useEscritorio();

  // Mientras el servidor redacta, consultar cada 4 segundos.
  useEffect(() => {
    if (e?.estado !== 'generando') return;
    const t = setInterval(recargar, 4000);
    return () => clearInterval(t);
  }, [e?.estado, recargar]);

  if (cargando && !e) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !e) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'El escrito no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  // Lo presentado se muestra tal como se presentó.
  const completado = completarDatos(texto ?? e.texto ?? '', (!e.presentado_el && cargados) || {});
  // Mientras se escribe no se toca el texto: cambiaría debajo del cursor.
  const actual = texto ?? completado.texto;
  // En la web el campo no crece solo: se calcula el alto por renglones.
  const porRenglon = !ancho ? 34 : vista ? 60 : 85;
  const renglones = actual.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / porRenglon)), 0);
  const faltan = pendientesDelTexto(actual);
  const sinCargar = e.presentado_el ? [] : completado.sinCargar;
  // El servidor avisa aparte las citas que no pudo verificar y lo que falta de los argumentos.
  const avisosDelServidor = e.faltantes.filter((x) => x.startsWith('La IA marcó una cita') || x.startsWith('Revisá los argumentos'));
  const aConfirmar = e.faltantes.filter((x) => x.startsWith(CONFIRMAR)).map((x) => sinPrefijo(x, CONFIRMAR));
  const afuera = e.faltantes.filter((x) => x.startsWith(AFUERA)).map((x) => sinPrefijo(x, AFUERA));
  const citadas = fuentes.filter((f) => e.fuentes_ids.includes(f.id));

  const conCambios = actual !== (e.texto ?? '');

  async function guardar() {
    await guardarEscritoProblema(escritoId, { texto: actual });
    await Promise.all([recargar(), releerCargados()]);
    setTexto(null);
  }

  async function hacer(f: () => Promise<void>, ok?: string) {
    setErrorAccion(null);
    setAviso(null);
    try {
      await f();
      if (ok) setAviso(ok);
    } catch (err) {
      setErrorAccion(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <Pantalla arriba={false} doble sobre={`${problema.titulo} · ${NOMBRE_LADO[e.lado]}`} titulo={e.titulo}>
      <Stack.Screen options={{ title: 'Proyecto de escrito' }} />

      {e.estado === 'generando' ? (
        <Aviso tono="primario" texto="Redactando el proyecto con los hechos y las fuentes del tablero… Tarda de uno a cuatro minutos, según el largo. Podés salir de esta pantalla: sigue sola." />
      ) : null}
      {e.estado === 'error' ? <Aviso texto={e.error ?? 'No se pudo redactar.'} /> : null}

      {e.estado === 'listo' ? (
        <Columnas
          proporcion={vista && ancho ? 1 : 1.8}
          izquierda={
            <Tarjeta style={{ gap: 12 }}>
              <View style={[estilos.fila, { gap: 6 }]}>
                {e.presentado_el ? null : (
                  <Boton titulo="Guardar cambios" chico deshabilitado={!conCambios} onPress={() => hacer(guardar, 'Guardado')} />
                )}
                <Boton titulo="Word" variante="secundario" chico onPress={() => hacer(() => descargarWord(e.titulo, '', actual))} />
                <Boton titulo="PDF" variante="secundario" chico onPress={() => hacer(() => descargarPdf(e.titulo, '', actual))} />
                <Boton
                  titulo="Copiar"
                  variante="secundario"
                  chico
                  onPress={() => hacer(() => Clipboard.setStringAsync(actual).then(() => undefined), 'Copiado')}
                />
                {aviso ? <TextoSuave chico>{aviso}</TextoSuave> : null}
              </View>
              {errorAccion ? <Aviso texto={errorAccion} /> : null}
              <Presentar
                origen="proyecto"
                escrito={e}
                clienteId={clienteId}
                casoId={problema.caso_id}
                consultaId={problema.consulta_id}
                paso={e.paso}
                faltan={faltan.length}
                antes={async () => {
                  if (conCambios) await guardar();
                }}
                onCambio={recargar}
              />
              {e.presentado_el || !e.modelo ? null : <TextoSuave chico>{AVISO_PROYECTO}</TextoSuave>}
              {texto === null && completado.completadas > 0 ? (
                <Aviso
                  tono="primario"
                  texto={`${completado.completadas === 1 ? 'Se completó 1 dato' : `Se completaron ${completado.completadas} datos`} con lo que ya tenías cargado. Revisalos antes de presentar.`}
                />
              ) : null}
              {e.modelo ? (
                <Selector
                  opciones={[
                    { valor: 'leer', etiqueta: 'Leer' },
                    { valor: 'editar', etiqueta: 'Editar' },
                  ]}
                  valor={modo}
                  onCambio={(v) => v && setModo(v)}
                />
              ) : null}
              {e.modelo && modo === 'leer' ? (
                <LeerEscrito texto={actual} citadas={citadas} argumentos={e.argumentos} onVer={setVista} />
              ) : (
                <TextInput
                  value={actual}
                  onChangeText={setTexto}
                  editable={!e.presentado_el}
                  multiline
                  accessibilityLabel="Texto del escrito"
                  style={{
                    minHeight: Math.max(420, renglones * 24 + 60),
                    borderWidth: 1,
                    borderColor: color.bordeFuerte,
                    borderRadius: radio.chico,
                    padding: 16,
                    fontSize: 16,
                    lineHeight: 24,
                    color: color.texto,
                    backgroundColor: color.superficie,
                    textAlignVertical: 'top',
                  }}
                />
              )}
            </Tarjeta>
          }
          derecha={
            vista && ancho ? (
              <Tarjeta style={{ padding: 0, overflow: 'hidden', height: Math.max(480, height - 190) }}>
                <PanelDocumento key={vista.id} f={vista} onCerrar={() => setVista(null)} textoCerrar="Cerrar" />
              </Tarjeta>
            ) : (
              <>
                {!e.presentado_el && aConfirmar.length > 0 ? (
                  <Seccion titulo="Confirmá antes de presentar">
                    {aConfirmar.map((x, i) => (
                      <Aviso key={i} texto={x} />
                    ))}
                  </Seccion>
                ) : null}
                {afuera.length > 0 ? (
                  <Seccion titulo="Fuentes que quedaron afuera">
                    {afuera.map((x, i) => (
                      <Item key={i}>
                        <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>{x}</Text>
                      </Item>
                    ))}
                  </Seccion>
                ) : null}
                {!e.presentado_el && (faltan.length > 0 || avisosDelServidor.length > 0) ? (
                  <Seccion titulo="Para completar antes de presentar">
                    <TextoSuave chico>Están marcados «[completar: …]» en el texto.</TextoSuave>
                    {[...faltan, ...avisosDelServidor].map((x, i) => (
                      <Item key={i}>
                        <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>{x}</Text>
                      </Item>
                    ))}
                  </Seccion>
                ) : null}
                {sinCargar.length > 0 ? <CargarUnaVez faltan={sinCargar} clienteId={clienteId} casoId={problema.caso_id} /> : null}
                <Seccion titulo={`Fuentes citadas (${citadas.length})`}>
                  {citadas.length === 0 ? <TextoSuave>{e.modelo ? 'El proyecto no cita fuentes del tablero.' : 'En una plantilla, las citas van dentro del texto.'}</TextoSuave> : null}
                  {citadas.map((f) => (
                    <Item key={f.id}>
                      <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{nombreConFecha(f)}</Text>
                      <TextoSuave chico>{NOMBRE_POSICION[f.posicion]}</TextoSuave>
                      <Boton titulo="Ver documento" variante="texto" chico onPress={() => setVista(f)} />
                    </Item>
                  ))}
                </Seccion>
              </>
            )
          }
        />
      ) : null}

      <View style={[estilos.fila, { gap: 6 }]}>
        {e.estado !== 'generando' && (e.modelo || e.estado === 'error') ? (
          <Boton
            titulo="Volver a redactar"
            variante="secundario"
            chico
            onPress={() =>
              router.setParams({
                escritoId: '',
                tipo: e.tipo,
                ...(e.paso ? { paso: e.paso } : {}),
                con: e.argumentos
                  ? JSON.stringify({
                      otras_fuentes: e.argumentos.otras_fuentes,
                      lista: e.argumentos.lista.map(({ id, contesta }) => ({ id, contesta })),
                    })
                  : '',
              })
            }
          />
        ) : null}
        <BotonBorrar
          titulo="Borrar proyecto"
          onConfirmar={() =>
            hacer(async () => {
              await borrarEscritoProblema(e.id);
              router.back();
            })
          }
        />
      </View>

      <Modal visible={!!vista && !ancho} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setVista(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: color.superficie }}>
          {vista ? <PanelDocumento key={vista.id} f={vista} onCerrar={() => setVista(null)} textoCerrar="Volver al escrito" /> : null}
        </SafeAreaView>
      </Modal>
    </Pantalla>
  );
}

/** Lo que, si se carga, se completa solo en este y en los próximos escritos. */
function CargarUnaVez({ faltan, clienteId, casoId }: { faltan: DatoDelEscrito[]; clienteId: string; casoId: string | null }) {
  const de = (donde: 'cliente' | 'expediente' | 'cuenta') => faltan.filter((d) => DONDE_SE_CARGA[d] === donde).map((d) => NOMBRE_DATO[d]);
  const cuenta = de('cuenta');
  const cliente = de('cliente');
  const expediente = casoId ? de('expediente') : [];
  if (cuenta.length + cliente.length + expediente.length === 0) return null;
  return (
    <Seccion titulo="Cargalos una vez">
      <TextoSuave>Se completan solos en todos los escritos.</TextoSuave>
      {cuenta.length > 0 ? (
        <Item>
          <TextoSuave>{cuenta.join(', ')}</TextoSuave>
          <Enlace texto="Ir a Cuenta" onPress={() => router.push('/cuenta')} />
        </Item>
      ) : null}
      {cliente.length > 0 ? (
        <Item>
          <TextoSuave>{cliente.join(', ')}</TextoSuave>
          <Enlace texto="Editar el cliente" onPress={() => router.push({ pathname: '/clientes/[clienteId]/editar', params: { clienteId } })} />
        </Item>
      ) : null}
      {casoId && expediente.length > 0 ? (
        <Item>
          <TextoSuave>{expediente.join(', ')}</TextoSuave>
          <Enlace
            texto="Ver los expedientes del caso"
            onPress={() =>
              router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId, vista: 'actuaciones' } })
            }
          />
        </Item>
      ) : null}
    </Seccion>
  );
}
