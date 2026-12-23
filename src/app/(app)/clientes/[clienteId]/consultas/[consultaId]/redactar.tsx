// Redactar un escrito desde el tablero: el abogado elige el tipo y el lado,
// suma indicaciones si quiere, y recién al confirmar el servidor redacta el
// proyecto (consume IA) con los hechos del problema y las fuentes del tablero.
// Después se edita, se exporta a Word o PDF, o se copia.
import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MARCA_SUAVE, PanelDocumento } from '@/components/CitaVerificable';
import { color, fuenteTitulo, radio } from '@/components/tema';
import { Aviso, BotonBorrar, Boton, Campo, Cargando, Pantalla, Selector, TextoSuave, estilos } from '@/components/ui';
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
import { NOMBRE_POSICION, type FuenteProblema } from '@/lib/tipos';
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
    <Proyecto key={escritoId} escritoId={escritoId} fuentes={fuentes} problemaTitulo={p.titulo} />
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

  return (
    <Pantalla arriba={false}>
      <Stack.Screen options={{ title: 'Redactar escrito' }} />
      <View style={{ gap: 4 }}>
        <TextoSuave>{problemaTitulo}</TextoSuave>
        <Text style={{ fontFamily: fuenteTitulo, fontSize: 26, lineHeight: 30, color: color.texto }}>
          {elegido ? elegido.titulo : 'Elegí el escrito'}
        </Text>
      </View>
      {paso ? (
        <View style={{ backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 12, gap: 4 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: color.textoSuave }}>PASO DE LA ESTRATEGIA</Text>
          <Text style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>{paso}</Text>
        </View>
      ) : null}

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
      <Selector etiqueta="Escrito" opciones={opciones.map((r) => ({ valor: r.id, etiqueta: r.titulo }))} valor={tipo} onCambio={setTipo} />
      <Campo
        etiqueta="Indicaciones para la redacción (opcional)"
        value={indicaciones}
        onChangeText={setIndicaciones}
        placeholder="Por ejemplo: pedir también la suspensión del acto; tono conciliador."
        multiline
      />
      <TextoSuave chico>
        {citables.length
          ? `Va a citar solo las ${citables.length} fuentes del tablero que no descartaste, con su pasaje verificado.`
          : 'El tablero no tiene fuentes: el proyecto va a dejar los fundamentos para completar.'}{' '}
        Los datos que falten quedan marcados «[completar: …]». Usa un análisis del cupo del mes.
      </TextoSuave>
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
    </Pantalla>
  );
}

function Proyecto({ escritoId, fuentes, problemaTitulo }: { escritoId: string; fuentes: FuenteProblema[]; problemaTitulo: string }) {
  const { datos: e, error, cargando, recargar } = useCarga(() => obtenerEscritoProblema(escritoId), escritoId);
  const [texto, setTexto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [vista, setVista] = useState<FuenteProblema | null>(null);
  const { width } = useWindowDimensions();
  const ancho = width >= 1000;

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
  const faltan = faltantesEnTexto(actual);
  const citadas = fuentes.filter((f) => e.fuentes_ids.includes(f.id));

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
    <Pantalla arriba={false}>
      <Stack.Screen options={{ title: 'Proyecto de escrito' }} />
      <View style={{ gap: 4 }}>
        <TextoSuave>
          {problemaTitulo} · {NOMBRE_LADO[e.lado]}
        </TextoSuave>
        <Text style={{ fontFamily: fuenteTitulo, fontSize: 26, lineHeight: 30, color: color.texto }}>{e.titulo}</Text>
      </View>

      {e.estado === 'generando' ? (
        <Aviso tono="primario" texto="Redactando el proyecto con los hechos y las fuentes del tablero… Tarda alrededor de un minuto." />
      ) : null}
      {e.estado === 'error' ? <Aviso texto={e.error ?? 'No se pudo redactar.'} /> : null}

      {e.estado === 'listo' ? (
        <>
          <View style={{ backgroundColor: color.primarioSuave, borderRadius: radio.chico, padding: 10 }}>
            <Text style={{ fontSize: 13, color: color.primario, fontWeight: '600' }}>{AVISO_PROYECTO}</Text>
          </View>

          {faltan.length || e.faltantes.length ? (
            <View style={{ backgroundColor: MARCA_SUAVE, borderRadius: radio.chico, padding: 12, gap: 6, borderWidth: 1, borderColor: '#EADB8A' }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: color.texto }}>
                Para completar antes de presentar ({faltan.length} {faltan.length === 1 ? 'marca' : 'marcas'} en el texto)
              </Text>
              {(e.faltantes.length ? e.faltantes : faltan).map((x, i) => (
                <Text key={i} style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
                  • {x}
                </Text>
              ))}
            </View>
          ) : null}

          <View style={[estilos.fila, { gap: 6 }]}>
            <Boton
              titulo="Guardar cambios"
              chico
              deshabilitado={texto === null || texto === e.texto}
              onPress={() =>
                hacer(async () => {
                  await guardarEscritoProblema(e.id, { texto: actual });
                  await recargar();
                  setTexto(null);
                }, 'Guardado')
              }
            />
            <Boton titulo="Word" variante="secundario" chico onPress={() => hacer(() => descargarWord(e.titulo, '', actual))} />
            <Boton titulo="PDF" variante="secundario" chico onPress={() => hacer(() => descargarPdf(e.titulo, '', actual))} />
            <Boton
              titulo="Copiar"
              variante="texto"
              chico
              onPress={() => hacer(() => Clipboard.setStringAsync(actual).then(() => undefined), 'Copiado')}
            />
          </View>
          {aviso ? <TextoSuave chico>{aviso}</TextoSuave> : null}
          {errorAccion ? <Aviso texto={errorAccion} /> : null}

          <TextInput
            value={actual}
            onChangeText={setTexto}
            multiline
            accessibilityLabel="Texto del escrito"
            style={{
              minHeight: Math.max(420, Math.ceil(actual.length / (ancho ? 95 : 38)) * 24 + 40),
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

          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', letterSpacing: 0.6, color: color.primario, textTransform: 'uppercase' }}>
              Fuentes citadas ({citadas.length})
            </Text>
            {citadas.length === 0 ? <TextoSuave>El proyecto no cita fuentes del tablero.</TextoSuave> : null}
            {citadas.map((f) => (
              <View key={f.id} style={{ borderWidth: 1, borderColor: color.borde, borderRadius: radio.chico, padding: 10, gap: 4 }}>
                <TextoSuave chico>{NOMBRE_POSICION[f.posicion]}</TextoSuave>
                <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{f.cita || f.titulo}</Text>
                <Boton titulo="Ver documento" variante="texto" chico onPress={() => setVista(f)} />
              </View>
            ))}
          </View>
        </>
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

      <Modal visible={!!vista} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setVista(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: color.fondo }}>
          {vista ? <PanelDocumento key={vista.id} f={vista} onCerrar={() => setVista(null)} textoCerrar="Volver al escrito" /> : null}
        </SafeAreaView>
      </Modal>
    </Pantalla>
  );
}
