// Redactar un escrito desde el tablero: el abogado elige el tipo y el lado,
// suma indicaciones si quiere, y recién al confirmar el servidor redacta el
// proyecto (consume IA) con los hechos del problema y las fuentes del tablero.
// Después se edita, se exporta a Word o PDF, o se copia.
import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PanelDocumento } from '@/components/CitaVerificable';
import { Presentar } from '@/components/Presentar';
import { Item, Seccion } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, BotonBorrar, Boton, Campo, Cargando, Columnas, Pantalla, Selector, Tarjeta, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { nombreCorto } from '@/lib/citas';
import { borrarEscritoProblema, guardarEscritoProblema, obtenerEscritoProblema, obtenerTablero, pedirRedaccion } from '@/lib/datos';
import { descargarPdf, descargarWord } from '@/lib/escritos/exportar';
import {
  AVISO_PROYECTO,
  buscarRedaccion,
  faltantesEnTexto,
  fuentesParaRedactar,
  NOMBRE_LADO,
  redaccionesDelLado,
  type Lado,
} from '@/lib/redaccion';
import { NOMBRE_POSICION, type FuenteProblema, type Problema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

type Params = { clienteId: string; consultaId: string; problemaId: string; tipo?: string; paso?: string; escritoId?: string };

export default function Redactar() {
  const { clienteId, consultaId, problemaId, tipo: tipoParam, paso, escritoId } = useLocalSearchParams<Params>();
  const tablero = useCarga(() => obtenerTablero(consultaId), consultaId);
  const p = tablero.datos?.problemas.find((x) => x.id === problemaId) ?? null;
  const fuentes = tablero.datos?.fuentes.filter((f) => f.problema_id === problemaId) ?? [];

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
      problemaId={problemaId}
      problemaTitulo={p.titulo}
      ladoInicial={p.lado ?? 'particular'}
      tipoInicial={tipoParam ?? null}
      paso={paso ?? null}
      fuentes={fuentes}
      onCreado={(id) =>
        router.replace({
          pathname: '/clientes/[clienteId]/consultas/[consultaId]/redactar',
          params: { clienteId, consultaId, problemaId, escritoId: id },
        })
      }
    />
  );
}

function Pedido({
  problemaId,
  problemaTitulo,
  ladoInicial,
  tipoInicial,
  paso,
  fuentes,
  onCreado,
}: {
  problemaId: string;
  problemaTitulo: string;
  ladoInicial: Lado;
  tipoInicial: string | null;
  paso: string | null;
  fuentes: FuenteProblema[];
  onCreado: (id: string) => void;
}) {
  const [lado, setLado] = useState<Lado>(ladoInicial);
  const [tipo, setTipo] = useState<string | null>(tipoInicial);
  const [indicaciones, setIndicaciones] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const opciones = redaccionesDelLado(lado);
  const elegido = buscarRedaccion(tipo);
  const citables = fuentesParaRedactar(fuentes);
  const sinCotejar = citables.filter((f) => f.cotejada_el === null).length;

  return (
    <Pantalla arriba={false} doble sobre={problemaTitulo} titulo={elegido ? elegido.titulo : 'Elegí el escrito'}>
      <Stack.Screen options={{ title: 'Redactar escrito' }} />
      <Columnas
        proporcion={1.6}
        izquierda={
          <Tarjeta style={{ gap: 18 }}>
            <Selector
              etiqueta="El cliente es"
              opciones={(['particular', 'administracion'] as const).map((l) => ({ valor: l, etiqueta: NOMBRE_LADO[l] }))}
              valor={lado}
              onCambio={(v) => {
                if (!v) return;
                setLado(v);
                if (tipo && !redaccionesDelLado(v).some((r) => r.id === tipo)) setTipo(null);
              }}
            />
            <Selector
              etiqueta="Escrito"
              opciones={opciones.map((r) => ({ valor: r.id, etiqueta: r.titulo }))}
              valor={tipo}
              onCambio={setTipo}
            />
            <Campo
              etiqueta="Indicaciones para la redacción (opcional)"
              value={indicaciones}
              onChangeText={setIndicaciones}
              placeholder="Por ejemplo: pedir también la suspensión del acto; tono conciliador."
              multiline
            />
            {error ? <Aviso texto={error} /> : null}
            <Boton
              titulo={elegido ? elegido.boton.replace(/^Redactar/, 'Redactar proyecto de') : 'Elegí un escrito'}
              deshabilitado={!elegido}
              cargando={enviando}
              onPress={async () => {
                if (!elegido) return;
                setEnviando(true);
                setError(null);
                try {
                  onCreado(await pedirRedaccion({ problemaId, tipo: elegido.id, lado, paso, indicaciones }));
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
        }
        derecha={
          <>
            {paso ? (
              <Seccion titulo="Paso de la estrategia">
                <Text style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>{paso}</Text>
              </Seccion>
            ) : null}
            <Seccion titulo={citables.length ? `Fuentes que va a citar (${citables.length})` : 'Fuentes que va a citar'}>
              <TextoSuave>
                {citables.length
                  ? 'Solo las del tablero que no descartaste, con su pasaje verificado.'
                  : 'El tablero no tiene fuentes: el proyecto va a dejar los fundamentos para completar.'}
              </TextoSuave>
              {sinCotejar > 0 ? (
                <Aviso texto={`Falta cotejar ${sinCotejar} de ${citables.length}. Conviene hacerlo en el análisis antes de presentar el escrito.`} />
              ) : null}
              {citables.map((f) => (
                <Item key={f.id}>
                  <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{nombreCorto(f.titulo).corto}</Text>
                  <TextoSuave chico>
                    {NOMBRE_POSICION[f.posicion]}
                    {f.cotejada_el === undefined ? '' : f.cotejada_el ? ' · Cotejada' : ' · Sin cotejar'}
                  </TextoSuave>
                </Item>
              ))}
            </Seccion>
          </>
        }
      />
    </Pantalla>
  );
}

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
  const { datos: e, error, cargando, recargar } = useCarga(() => obtenerEscritoProblema(escritoId), escritoId);
  const [texto, setTexto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [vista, setVista] = useState<FuenteProblema | null>(null);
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

  const actual = texto ?? e.texto ?? '';
  // En la web el campo no crece solo: se calcula el alto por renglones.
  const porRenglon = !ancho ? 34 : vista ? 60 : 85;
  const renglones = actual.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / porRenglon)), 0);
  const faltan = faltantesEnTexto(actual);
  const citadas = fuentes.filter((f) => e.fuentes_ids.includes(f.id));

  const conCambios = texto !== null && texto !== e.texto;

  async function guardar() {
    await guardarEscritoProblema(escritoId, { texto: actual });
    await recargar();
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
        <Aviso tono="primario" texto="Redactando el proyecto con los hechos y las fuentes del tablero… Tarda alrededor de un minuto." />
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
              {e.presentado_el ? null : <TextoSuave chico>{AVISO_PROYECTO}</TextoSuave>}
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
            </Tarjeta>
          }
          derecha={
            vista && ancho ? (
              <Tarjeta style={{ padding: 0, overflow: 'hidden', height: Math.max(480, height - 190) }}>
                <PanelDocumento key={vista.id} f={vista} onCerrar={() => setVista(null)} textoCerrar="Cerrar" />
              </Tarjeta>
            ) : (
              <>
                {!e.presentado_el && (faltan.length || e.faltantes.length) ? (
                  <Seccion titulo="Para completar antes de presentar">
                    <TextoSuave chico>
                      {faltan.length} {faltan.length === 1 ? 'marca' : 'marcas'} «[completar: …]» en el texto
                    </TextoSuave>
                    {(e.faltantes.length ? e.faltantes : faltan).map((x, i) => (
                      <Item key={i}>
                        <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>{x}</Text>
                      </Item>
                    ))}
                  </Seccion>
                ) : null}
                <Seccion titulo={`Fuentes citadas (${citadas.length})`}>
                  {citadas.length === 0 ? <TextoSuave>El proyecto no cita fuentes del tablero.</TextoSuave> : null}
                  {citadas.map((f) => (
                    <Item key={f.id}>
                      <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{nombreCorto(f.titulo).corto}</Text>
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
        {e.estado !== 'generando' ? (
          <Boton
            titulo="Volver a redactar"
            variante="secundario"
            chico
            onPress={() =>
              router.setParams({ escritoId: '', tipo: e.tipo, ...(e.paso ? { paso: e.paso } : {}) })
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
