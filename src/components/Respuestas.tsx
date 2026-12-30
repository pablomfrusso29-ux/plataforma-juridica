// «Falta saber» del tablero: responder una pregunta, contar todo junto (texto o
// audio) o subir un documento para que el servidor ubique las respuestas, revisar
// lo que encontró y reanalizar.
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/lib/auth';
import { envioPara, esCasoProtegido, medioDelCaso } from '@/lib/avisosCliente';
import {
  borrarRespuesta,
  casoParaPreguntar,
  corregirRespuesta,
  crearCarga,
  dejarDeEsperarAlCliente,
  descartarCarga,
  guardarMedioDeAviso,
  guardarMensajeAlCliente,
  guardarRespuestas,
  impulsarCarga,
  MAX_BYTES_AUDIO,
  listarDocumentos,
  MAX_BYTES_DOCUMENTO,
  mimeDeAudio,
  MIMES_DOCUMENTO,
  prepararPreguntasAlCliente,
  subirDocumento,
  subirEntrevista,
} from '@/lib/datos';
import { fechaDeInstante, formatoCorto, hoyISO } from '@/lib/fechas';
import { armarMensaje, enlaceDeWhatsApp, faltaPrepararPreguntas, numeroDeWhatsApp, preguntasParaElCliente } from '@/lib/mensajeCliente';
import { avisoSinLeer, choque, contar, pasoDeCarga, sinRespuestaEnCarga, type EstadoFaltaSaber, type PasoDeCarga } from '@/lib/respuestas';
import {
  NOMBRE_ORIGEN,
  opciones,
  type CargaRespuestas,
  type DocumentoConsulta,
  type OrigenRespuesta,
  type Problema,
  type RespuestaProblema,
} from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

import { ElegirMedio } from './AvisarCliente';
import { Grabador, sePuedeGrabar, type Grabacion } from './Grabador';
import { color, radio } from './tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Casilla, Etiqueta, Selector, TextoSuave, estilos, useEscritorio } from './ui';

const MARGEN = 20;
const MAX_TEXTO = 40_000;

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

export type CargaConPaso = { carga: CargaRespuestas; paso: PasoDeCarga };

/**
 * Las cargas sin revisar, cada una con su paso. La que espera un pedido al
 * servidor lo manda sola (una vez por etapa), también al volver a la pantalla.
 */
export function useCargasDeRespuestas(cargas: CargaRespuestas[] | undefined, ahora: number, recargar: () => Promise<void>) {
  const pedidas = useRef(new Set<string>());
  const [fallas, setFallas] = useState<Record<string, string>>({});
  const etapa = (c: CargaRespuestas) => `${c.id}-${c.entrevista_id && c.entrevistas?.estado !== 'lista' ? 'audio' : 'reparto'}`;

  const lista = useMemo<CargaConPaso[]>(
    () =>
      (cargas ?? []).map((carga) => {
        const paso = pasoDeCarga(carga, ahora);
        const falla = fallas[etapa(carga)];
        return { carga, paso: paso.tipo === 'pendiente' && falla ? { tipo: 'error', mensaje: falla } : paso };
      }),
    [cargas, ahora, fallas],
  );

  async function impulsar(c: CargaRespuestas) {
    const clave = etapa(c);
    try {
      await impulsarCarga(c);
    } catch (e) {
      setFallas((x) => ({ ...x, [clave]: mensajeDe(e) }));
    }
    await recargar();
  }

  useEffect(() => {
    for (const { carga, paso } of lista) {
      if (paso.tipo !== 'pendiente' || pedidas.current.has(etapa(carga))) continue;
      pedidas.current.add(etapa(carga));
      impulsar(carga);
    }
  });

  return {
    lista,
    enCurso: lista.some((x) => x.paso.tipo === 'pendiente' || x.paso.tipo === 'trabajando'),
    reintentar: async (c: CargaRespuestas) => {
      setFallas(({ [etapa(c)]: _, ...otras }) => otras);
      await impulsar(c);
    },
  };
}

type Hoja = { tipo: 'cargar' } | { tipo: 'contar'; deCliente?: boolean } | { tipo: 'cliente' } | { tipo: 'documento' } | { tipo: 'carga'; id: string } | { tipo: 'reanalizar' };

export function SeccionFaltaSaber({
  p,
  estado,
  documentos,
  telefono,
  respuestas,
  cargas,
  onReintentarCarga,
  recargar,
  armando,
  onReanalizar,
}: {
  p: Problema;
  estado: EstadoFaltaSaber;
  /** Los que hay que pedirle y no llegaron: van en el mismo mensaje. */
  documentos: string[];
  /** El del cliente. */
  telefono: string | null;
  /** Las de este problema. */
  respuestas: RespuestaProblema[];
  cargas: CargaConPaso[];
  onReintentarCarga: (c: CargaRespuestas) => Promise<void>;
  recargar: () => Promise<void>;
  armando: boolean;
  onReanalizar: () => Promise<void>;
}) {
  /** Pregunta o dato suelto (por su id) que se está respondiendo. */
  const [abierta, setAbierta] = useState<string | null>(null);
  const [hoja, setHoja] = useState<Hoja | null>(null);
  const { pendientes, respondidas, sueltas, total, sinUsar } = estado;
  const hechas = respondidas.length;

  const alternar = (clave: string) => setAbierta(abierta === clave ? null : clave);
  const terminar = async () => {
    await recargar();
    setAbierta(null);
  };
  const formulario = (pregunta: string | null, respuesta: RespuestaProblema | null) => (
    <FormularioRespuesta
      inicial={respuesta}
      onGuardar={async (texto, origen) => {
        if (respuesta && !pregunta) await corregirRespuesta(respuesta.id, { respuesta: texto, origen });
        else await guardarRespuestas(p.id, [{ pregunta, respuesta: texto, origen }]);
        await terminar();
      }}
      onNoSeSabe={
        pregunta
          ? async () => {
              await guardarRespuestas(p.id, [{ pregunta, respuesta: '', origen: null, sin_dato: true }]);
              await terminar();
            }
          : undefined
      }
      onQuitar={
        respuesta
          ? async () => {
              await borrarRespuesta(respuesta.id);
              await terminar();
            }
          : undefined
      }
      onCancelar={() => setAbierta(null)}
    />
  );

  return (
    <View style={{ gap: 14, paddingBottom: 8 }}>
      <View style={{ paddingHorizontal: MARGEN, gap: 10 }}>
        <View style={[estilos.fila, { justifyContent: 'space-between' }]}>
          <TextoSuave>{total ? `Respondiste ${hechas} de ${total}.` : p.sin_ia ? 'No hay preguntas pendientes. Podés sumar datos.' : 'No quedaron preguntas de este análisis. Podés sumar datos.'}</TextoSuave>
          <View style={estilos.fila}>
            {pendientes.length || documentos.length ? (
              <Boton titulo="Pedírselo al cliente" chico variante="secundario" onPress={() => setHoja({ tipo: 'cliente' })} />
            ) : null}
            <Boton titulo="Cargar respuestas" chico variante="secundario" onPress={() => setHoja({ tipo: 'cargar' })} />
          </View>
        </View>
        {total ? (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Preguntas respondidas"
            accessibilityValue={{ min: 0, max: total, now: hechas }}
            style={{ height: 6, borderRadius: 3, backgroundColor: color.neutroSuave, overflow: 'hidden' }}>
            <View style={{ height: 6, width: `${(hechas / total) * 100}%`, backgroundColor: color.primario }} />
          </View>
        ) : null}
        {cargas.map(({ carga, paso }) => (
          <Franja
            key={carga.id}
            titulo={
              paso.tipo === 'revisar'
                ? paso.cantidad
                  ? contar(paso.cantidad, 'dato para revisar', 'datos para revisar')
                  : 'No se encontraron respuestas nuevas'
                : paso.tipo === 'error'
                  ? carga.documento_id
                    ? 'No se pudo leer el documento'
                    : 'No se pudieron repartir las respuestas'
                  : paso.mensaje
            }
            texto={
              paso.tipo === 'revisar'
                ? 'Nada se guarda sin tu confirmación.'
                : paso.tipo === 'error'
                  ? paso.mensaje
                  : 'Podés seguir con otra cosa: queda guardado acá.'
            }
            ocupada={paso.tipo === 'pendiente' || paso.tipo === 'trabajando'}
            boton={<Boton titulo={paso.tipo === 'revisar' && paso.cantidad ? 'Revisar' : 'Ver'} chico variante="secundario" onPress={() => setHoja({ tipo: 'carga', id: carga.id })} />}
          />
        ))}
        {p.mensaje_cliente_at && pendientes.length ? (
          <Franja
            titulo={`Le preguntaste al cliente el ${formatoCorto(fechaDeInstante(p.mensaje_cliente_at))}`}
            texto="Cuando te conteste, pegá el mensaje o subí el audio."
            boton={<Boton titulo="Ya me contestó" chico variante="secundario" onPress={() => setHoja({ tipo: 'contar', deCliente: true })} />}
          />
        ) : null}
        {sinUsar ? (
          <Franja
            titulo={`${contar(sinUsar, 'respuesta', 'respuestas')} sin usar en el análisis`}
            texto={armando ? 'Se está reanalizando. Las que cargues ahora quedan para la próxima.' : 'Cargá todas las que tengas y reanalizá una sola vez.'}
            urgente
            boton={<Boton titulo="Reanalizar" chico deshabilitado={armando} onPress={() => setHoja({ tipo: 'reanalizar' })} />}
          />
        ) : null}
      </View>

      {pendientes.length ? (
        <View>
          <Grupo>Pendientes</Grupo>
          {pendientes.map((q) => (
            <Renglon key={q} pregunta={q} boton="Responder" abierta={abierta === q} onAbrir={() => alternar(q)}>
              {abierta === q ? formulario(q, null) : null}
            </Renglon>
          ))}
        </View>
      ) : null}

      {respondidas.length || sueltas.length ? (
        <View>
          <Grupo>Respondidas</Grupo>
          {respondidas.map(({ pregunta, respuesta }) => (
            <Renglon
              key={pregunta}
              pregunta={pregunta}
              hecha
              respuesta={respuesta}
              boton={respuesta ? 'Cambiar' : 'Escribir respuesta'}
              abierta={abierta === pregunta}
              onAbrir={() => alternar(pregunta)}>
              {abierta === pregunta ? formulario(pregunta, respuesta) : null}
            </Renglon>
          ))}
          {sueltas.map((r) => (
            <Renglon
              key={r.id}
              pregunta={r.pregunta ?? 'Dato que no estaba en las preguntas'}
              hecha
              respuesta={r}
              boton="Cambiar"
              abierta={abierta === r.id}
              onAbrir={() => alternar(r.id)}>
              {abierta === r.id ? formulario(null, r) : null}
            </Renglon>
          ))}
        </View>
      ) : null}

      {hoja ? (
        <HojaRespuestas
          hoja={hoja}
          p={p}
          estado={estado}
          documentos={documentos}
          telefono={telefono}
          respuestas={respuestas}
          cargas={cargas}
          onReintentarCarga={onReintentarCarga}
          recargar={recargar}
          onReanalizar={() => {
            setHoja(null);
            return onReanalizar();
          }}
          onCambio={setHoja}
        />
      ) : null}
    </View>
  );
}

/**
 * El recorrido del caso muestra las preguntas a su manera y abre solo la hoja:
 * el mensaje para el cliente, contar todo junto o revisar lo que se repartió.
 */
export function HojaDelCaso({
  inicial,
  onCerrar,
  ...resto
}: {
  inicial: { tipo: 'cliente' } | { tipo: 'documento' } | { tipo: 'contar'; deCliente?: boolean } | { tipo: 'carga'; id: string };
  onCerrar: () => void;
  p: Problema;
  estado: EstadoFaltaSaber;
  documentos: string[];
  telefono: string | null;
  respuestas: RespuestaProblema[];
  cargas: CargaConPaso[];
  onReintentarCarga: (c: CargaRespuestas) => Promise<void>;
  recargar: () => Promise<void>;
}) {
  const [hoja, setHoja] = useState<Hoja>(inicial);
  return (
    <HojaRespuestas
      {...resto}
      hoja={hoja}
      onReanalizar={async () => onCerrar()}
      onCambio={(h) => {
        // «Volver» lleva al menú de cargas, que acá no hace falta.
        if (!h || h.tipo === 'cargar') onCerrar();
        else setHoja(h);
      }}
    />
  );
}

/** Lo que falta revisar de un audio o un texto con respuestas. */
export function CargasPorRevisar({ cargas, onVer }: { cargas: CargaConPaso[]; onVer: (id: string) => void }) {
  return cargas.map(({ carga, paso }) => (
    <Franja
      key={carga.id}
      titulo={
        paso.tipo === 'revisar'
          ? paso.cantidad
            ? contar(paso.cantidad, 'respuesta para revisar', 'respuestas para revisar')
            : 'No se encontraron respuestas nuevas'
          : paso.tipo === 'error'
            ? 'No se pudieron sacar las respuestas'
            : paso.mensaje
      }
      texto={paso.tipo === 'revisar' ? 'Nada se guarda sin tu confirmación.' : paso.tipo === 'error' ? paso.mensaje : 'Podés seguir con otra cosa.'}
      ocupada={paso.tipo === 'pendiente' || paso.tipo === 'trabajando'}
      boton={<Boton titulo={paso.tipo === 'revisar' && paso.cantidad ? 'Revisar' : 'Ver'} chico variante="secundario" onPress={() => onVer(carga.id)} />}
    />
  ));
}

function Grupo({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={{ fontSize: 15, fontWeight: '700', color: color.textoSuave, paddingHorizontal: MARGEN, paddingBottom: 8 }}>
      {children}
    </Text>
  );
}

function Franja({
  titulo,
  texto,
  boton,
  urgente,
  ocupada,
}: {
  titulo: string;
  texto: string;
  boton: ReactNode;
  urgente?: boolean;
  ocupada?: boolean;
}) {
  return (
    <View
      style={[
        estilos.aviso,
        estilos.fila,
        { justifyContent: 'space-between', gap: 12 },
        urgente
          ? { backgroundColor: color.urgenteSuave, borderColor: color.urgenteBorde }
          : { backgroundColor: color.primarioSuave, borderColor: color.primarioBorde },
      ]}>
      {ocupada ? <ActivityIndicator color={color.primario} size="small" /> : null}
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, gap: 2 }} accessibilityLiveRegion="polite">
        <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>{titulo}</Text>
        <Text style={{ fontSize: 14, lineHeight: 20, color: color.neutroTexto }}>{texto}</Text>
      </View>
      {boton}
    </View>
  );
}

function Renglon({
  pregunta,
  respuesta,
  hecha,
  boton,
  abierta,
  onAbrir,
  children,
}: {
  pregunta: string;
  /** Null si se tildó sin escribir qué se averiguó. */
  respuesta?: RespuestaProblema | null;
  hecha?: boolean;
  boton: string;
  abierta: boolean;
  onAbrir: () => void;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: color.linea, paddingHorizontal: MARGEN, paddingVertical: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, columnGap: 16, alignItems: 'flex-start' }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220, gap: 6 }}>
          <Text style={{ fontSize: 16, lineHeight: 23, fontWeight: hecha ? '400' : '600', color: hecha ? color.textoSuave : color.texto }}>{pregunta}</Text>
          {respuesta ? (
            <>
              <Text selectable style={{ fontSize: 16, lineHeight: 23, fontWeight: '600', color: color.texto }}>
                {respuesta.sin_dato ? 'No se pudo saber.' : respuesta.respuesta}
              </Text>
              <View style={[estilos.fila, { gap: 6 }]}>
                {respuesta.origen ? <Etiqueta texto={NOMBRE_ORIGEN[respuesta.origen]} tono={respuesta.origen === 'documento' ? 'ok' : 'neutro'} /> : null}
                <Etiqueta texto={respuesta.usada_el ? 'Usada en el análisis' : 'Sin usar'} tono={respuesta.usada_el ? 'neutro' : 'primario'} />
              </View>
              <Pasaje {...respuesta} />
              {respuesta.duda ? <Duda titulo="Sin aclarar">{respuesta.duda}</Duda> : null}
            </>
          ) : hecha ? (
            <TextoSuave>La tildaste como averiguada, sin escribir la respuesta. Para que el análisis la use, escribila.</TextoSuave>
          ) : null}
        </View>
        <Boton titulo={abierta ? 'Cerrar' : boton} accesible={`${abierta ? 'Cerrar' : boton}: ${pregunta}`} variante="texto" chico onPress={onAbrir} />
      </View>
      {children}
    </View>
  );
}

function Duda({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Text style={{ fontSize: 15, lineHeight: 21, color: color.urgente }}>
      <Text style={{ fontWeight: '700' }}>{titulo}: </Text>
      {children}
    </Text>
  );
}

function Pasaje({ pasaje, ubicacion, origen }: Pick<RespuestaProblema, 'pasaje' | 'ubicacion' | 'origen'>) {
  if (!pasaje) return null;
  return (
    <TextoSuave>
      «{pasaje}»{ubicacion ? ` · ${origen === 'documento' ? '' : 'Audio, '}${ubicacion}` : ''}
    </TextoSuave>
  );
}

function FormularioRespuesta({
  inicial,
  onGuardar,
  onNoSeSabe,
  onQuitar,
  onCancelar,
}: {
  inicial: RespuestaProblema | null;
  onGuardar: (texto: string, origen: OrigenRespuesta) => Promise<void>;
  onNoSeSabe?: () => Promise<void>;
  onQuitar?: () => Promise<void>;
  onCancelar: () => void;
}) {
  const [texto, setTexto] = useState(inicial?.respuesta ?? '');
  const [origen, setOrigen] = useState<OrigenRespuesta | null>(inicial?.origen ?? null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function hacer(f: () => Promise<void>) {
    setGuardando(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 12, padding: 14, borderRadius: radio.chico, backgroundColor: color.fondo }}>
      <Campo etiqueta="Tu respuesta" value={texto} onChangeText={setTexto} multiline autoFocus maxLength={5000} />
      <Selector etiqueta="¿De dónde salió?" opciones={opciones(NOMBRE_ORIGEN)} valor={origen} onCambio={setOrigen} />
      {error ? <Aviso texto={error} /> : null}
      <View style={estilos.fila}>
        <Boton
          titulo="Guardar respuesta"
          chico
          cargando={guardando}
          deshabilitado={!texto.trim() || !origen}
          onPress={() => hacer(() => onGuardar(texto.trim(), origen!))}
        />
        {onNoSeSabe ? <Boton titulo="No se pudo saber" variante="secundario" chico deshabilitado={guardando} onPress={() => hacer(onNoSeSabe)} /> : null}
        <Boton titulo="Cancelar" variante="texto" chico deshabilitado={guardando} onPress={onCancelar} />
        {onQuitar ? <BotonBorrar titulo="Borrar respuesta" onConfirmar={() => hacer(onQuitar)} /> : null}
      </View>
    </View>
  );
}

// --- La hoja: contar todo junto, revisar y reanalizar ---------------------------

function HojaRespuestas({
  hoja,
  p,
  estado,
  documentos,
  telefono,
  respuestas,
  cargas,
  onReintentarCarga,
  recargar,
  onReanalizar,
  onCambio,
}: {
  hoja: Hoja;
  p: Problema;
  estado: EstadoFaltaSaber;
  documentos: string[];
  telefono: string | null;
  respuestas: RespuestaProblema[];
  cargas: CargaConPaso[];
  onReintentarCarga: (c: CargaRespuestas) => Promise<void>;
  recargar: () => Promise<void>;
  onReanalizar: () => Promise<void>;
  onCambio: (h: Hoja | null) => void;
}) {
  const ancha = useEscritorio();
  const cerrar = () => onCambio(null);
  const actual = hoja.tipo === 'carga' ? cargas.find((c) => c.carga.id === hoja.id) : undefined;

  const verCarga = async (id: string) => {
    await recargar();
    onCambio({ tipo: 'carga', id });
  };

  let titulo = 'Cargar respuestas';
  let cuerpo: ReactNode;
  if (hoja.tipo === 'reanalizar') {
    titulo = 'Reanalizar';
    cuerpo = <ConfirmarReanalisis estado={estado} onCargarMas={() => onCambio({ tipo: 'cargar' })} onReanalizar={onReanalizar} />;
  } else if (hoja.tipo === 'cargar') {
    cuerpo = <ElegirCarga onElegir={(tipo) => onCambio({ tipo })} />;
  } else if (hoja.tipo === 'contar') {
    titulo = hoja.deCliente ? 'Lo que contestó el cliente' : 'Contar todo de una vez';
    cuerpo = <ContarTodo key={String(hoja.deCliente)} p={p} estado={estado} deCliente={hoja.deCliente} onLista={verCarga} />;
  } else if (hoja.tipo === 'cliente') {
    titulo = 'Preguntarle al cliente';
    cuerpo = <PreguntarAlCliente p={p} estado={estado} documentos={documentos} telefono={telefono} recargar={recargar} onContesto={() => onCambio({ tipo: 'contar', deCliente: true })} />;
  } else if (hoja.tipo === 'documento') {
    titulo = 'Subir un documento';
    cuerpo = <DesdeDocumento p={p} estado={estado} onLista={verCarga} />;
  } else if (actual?.paso.tipo === 'revisar') {
    titulo = 'Revisar respuestas';
    cuerpo = (
      <RevisarCarga
        key={actual.carga.id}
        carga={actual.carga}
        respuestas={respuestas}
        pendientes={estado.pendientes}
        onTermino={async () => {
          await recargar();
          cerrar();
        }}
      />
    );
  } else if (actual?.paso.tipo === 'error') {
    titulo = actual.carga.documento_id ? 'No se pudo leer' : 'No se pudo repartir';
    cuerpo = <CargaConError carga={actual.carga} mensaje={actual.paso.mensaje} onReintentar={onReintentarCarga} onDescartada={async () => { await recargar(); cerrar(); }} />;
  } else {
    titulo = actual?.carga.documento_id ? 'Leyendo el documento' : 'Repartiendo las respuestas';
    cuerpo = (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 }} accessibilityLiveRegion="polite">
        <ActivityIndicator color={color.primario} size="large" />
        <Text style={{ fontSize: 17, fontWeight: '600', textAlign: 'center', color: color.texto }}>{actual?.paso.mensaje ?? 'Guardando…'}</Text>
        <TextoSuave>Podés cerrar: queda guardado en «Falta saber».</TextoSuave>
      </View>
    );
  }

  const conVolver = hoja.tipo === 'contar' || hoja.tipo === 'documento' || hoja.tipo === 'cliente';
  const panel = (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          paddingLeft: conVolver ? 8 : MARGEN,
          paddingRight: 8,
          paddingVertical: 8,
          borderBottomWidth: 1,
          borderBottomColor: color.borde,
        }}>
        {conVolver ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => onCambio({ tipo: 'cargar' })}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 24, lineHeight: 30, color: color.texto }}>←</Text>
          </Pressable>
        ) : null}
        <Text accessibilityRole="header" style={[estilos.subtitulo, { flex: 1 }]}>
          {titulo}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={cerrar} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 26, lineHeight: 30, color: color.texto }}>×</Text>
        </Pressable>
      </View>
      {cuerpo}
    </>
  );

  if (!ancha) {
    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={cerrar}>
        <SafeAreaView style={{ flex: 1, backgroundColor: color.superficie }}>{panel}</SafeAreaView>
      </Modal>
    );
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={cerrar}>
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: 'rgba(13, 26, 44, 0.45)' }}>
        {/* Tocar afuera no cierra: se perdería lo que se está escribiendo. */}
        <View style={{ flex: 1 }} />
        <View style={{ width: 560, backgroundColor: color.superficie }}>{panel}</View>
      </View>
    </Modal>
  );
}

function CuerpoYPie({ children, pie }: { children: ReactNode; pie: ReactNode }) {
  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: MARGEN, gap: 16 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {children}
      </ScrollView>
      <View
        style={[estilos.fila, { justifyContent: 'flex-end', paddingHorizontal: MARGEN, paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.borde }]}>
        {pie}
      </View>
    </>
  );
}

function ConfirmarReanalisis({ estado, onCargarMas, onReanalizar }: { estado: EstadoFaltaSaber; onCargarMas: () => void; onReanalizar: () => Promise<void> }) {
  const faltan = estado.pendientes.length;
  const parrafo = { fontSize: 16, lineHeight: 24, color: color.texto } as const;
  return (
    <CuerpoYPie
      pie={
        <>
          <Boton titulo="Cargar más" variante="secundario" onPress={onCargarMas} />
          <Boton titulo="Reanalizar ahora" onPress={onReanalizar} />
        </>
      }>
      <Text style={estilos.subtitulo}>{estado.sinUsar === 1 ? 'Se usa 1 respuesta nueva' : `Se usan ${estado.sinUsar} respuestas nuevas`}</Text>
      <Text style={parrafo}>
        El análisis las toma como datos del caso y ajusta los pasos, los riesgos y los plazos. Lo que dijo el cliente figura como su versión hasta que
        haya prueba.
      </Text>
      <Text style={parrafo}>Se conservan las fuentes que ya decidiste, las citas cotejadas y tus argumentos. Consume un análisis del cupo.</Text>
      {faltan ? (
        <Aviso
          tono="primario"
          texto={`${faltan === 1 ? 'Queda 1 pregunta' : `Quedan ${faltan} preguntas`} sin responder. Si las vas a averiguar pronto, conviene esperar y reanalizar una sola vez.`}
        />
      ) : null}
    </CuerpoYPie>
  );
}

const ORIGENES_DE_VOZ: { valor: Exclude<OrigenRespuesta, 'documento'>; etiqueta: string }[] = [
  { valor: 'cliente', etiqueta: 'El cliente' },
  { valor: 'organismo', etiqueta: 'El organismo' },
  { valor: 'otra_persona', etiqueta: 'Otra persona' },
];

type Modo = 'grabar' | 'pegar' | 'subir';

function ContarTodo({
  p,
  estado,
  deCliente,
  onLista,
}: {
  p: Problema;
  estado: EstadoFaltaSaber;
  /** Es la respuesta al mensaje que se le mandó. */
  deCliente?: boolean;
  onLista: (cargaId: string) => Promise<void>;
}) {
  const { sesion } = useAuth();
  const graba = sePuedeGrabar() && !deCliente;
  const [modo, setModo] = useState<Modo>(graba ? 'grabar' : 'pegar');
  const [texto, setTexto] = useState('');
  const [grabacion, setGrabacion] = useState<Grabacion | null>(null);
  const [archivo, setArchivo] = useState<{ uri: string; nombre: string; mime: string } | null>(null);
  const [origen, setOrigen] = useState<Exclude<OrigenRespuesta, 'documento'>>('cliente');
  const [consiente, setConsiente] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audio = modo === 'grabar' ? grabacion : modo === 'subir' ? archivo : null;
  const listo = modo === 'pegar' ? !!texto.trim() : !!audio && consiente;

  async function elegirArchivo() {
    // Sin filtro de tipo, como en SubirAudio: Safari deja grisados audios comunes.
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    const mime = mimeDeAudio(a.name, a.mimeType ?? null);
    if (!mime) return setError('El archivo no parece ser un audio. Usá m4a, mp3, aac, ogg, opus, wav, webm, flac, amr o 3gp.');
    if (a.size && a.size > MAX_BYTES_AUDIO) return setError('El audio pesa más de 50 MB. Probá exportarlo en m4a o mp3 con menor calidad.');
    setError(null);
    setArchivo({ uri: a.uri, nombre: a.name, mime });
  }

  async function repartir() {
    if (!sesion) return;
    setError(null);
    setEnviando(true);
    try {
      let entrevista_id: string | undefined;
      if (audio) {
        const hoy = hoyISO();
        const r = await subirEntrevista({
          userId: sesion.user.id,
          consultaId: p.consulta_id,
          uri: audio.uri,
          nombre: audio.nombre,
          mime: audio.mime,
          titulo: `Respuestas del ${formatoCorto(hoy)}`,
          fechaEntrevista: hoy,
          tipoAudio: modo === 'subir' && origen === 'cliente' ? 'audio_cliente' : 'dictado',
          consentimientoFecha: hoy,
          conResumen: false,
        });
        entrevista_id = r.id;
      }
      const id = await crearCarga({
        problema_id: p.id,
        origen,
        // También las respondidas, para avisar si lo nuevo no coincide.
        preguntas: [...estado.pendientes, ...estado.respondidas.map((x) => x.pregunta)],
        ...(entrevista_id ? { entrevista_id } : { texto: texto.trim() }),
      });
      if (deCliente) await dejarDeEsperarAlCliente(p.id);
      await onLista(id);
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
  }

  return (
    <CuerpoYPie pie={<Boton titulo="Repartir respuestas" cargando={enviando} deshabilitado={!listo} onPress={repartir} />}>
      <TextoSuave>
        {deCliente
          ? 'Copialo entero, aunque conteste por número. La app ubica cada dato en su pregunta y después lo revisás.'
          : 'Contá todo junto, sin seguir el orden. La app ubica cada dato en su pregunta y después lo revisás.'}
      </TextoSuave>
      <Selector<Modo>
        opciones={[
          ...(graba ? [{ valor: 'grabar' as const, etiqueta: 'Grabar' }] : []),
          { valor: 'pegar', etiqueta: deCliente ? 'Pegar mensaje' : 'Escribir o pegar' },
          { valor: 'subir', etiqueta: 'Subir audio' },
        ]}
        valor={modo}
        onCambio={(m) => {
          setError(null);
          if (m) setModo(m);
        }}
      />
      {modo === 'grabar' ? <Grabador grabacion={grabacion} onCambio={setGrabacion} /> : null}
      {modo === 'pegar' ? (
        <Campo
          etiqueta={deCliente ? 'El mensaje del cliente' : 'Lo que averiguaste'}
          value={texto}
          onChangeText={setTexto}
          multiline
          maxLength={MAX_TEXTO}
          style={{ minHeight: 200 }}
          placeholder={deCliente ? undefined : 'Escribilo, dictalo con el teclado o pegá un mensaje o un mail.'}
        />
      ) : null}
      {modo === 'subir' ? (
        <View style={{ gap: 6, alignItems: 'flex-start' }}>
          <Boton titulo={archivo ? 'Elegir otro audio' : 'Elegir audio'} variante="secundario" onPress={elegirArchivo} />
          <TextoSuave>{archivo ? archivo.nombre : 'm4a, mp3, ogg, opus, wav o webm, hasta 50 MB'}</TextoSuave>
        </View>
      ) : null}
      {deCliente ? null : (
        <Selector etiqueta="¿Quién dijo esto?" opciones={ORIGENES_DE_VOZ} valor={origen} onCambio={(v) => v && setOrigen(v)} />
      )}
      {modo !== 'pegar' ? (
        <Casilla
          marcada={consiente}
          onCambio={setConsiente}
          texto="Quien habla en el audio autorizó que se procese con un servicio externo de transcripción."
        />
      ) : null}
      {error ? <Aviso texto={error} /> : null}
    </CuerpoYPie>
  );
}

function ElegirCarga({ onElegir }: { onElegir: (tipo: 'contar' | 'documento' | 'cliente') => void }) {
  const camino = (tipo: 'contar' | 'documento' | 'cliente', titulo: string, texto: string) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => onElegir(tipo)}
      style={({ pressed }) => ({
        gap: 4,
        padding: 16,
        borderWidth: 1,
        borderColor: color.borde,
        borderRadius: radio.medio,
        backgroundColor: pressed ? color.primarioSuave : color.superficie,
      })}>
      <Text style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', color: color.primario }}>{titulo}</Text>
      <Text style={{ fontSize: 15, lineHeight: 21, color: color.neutroTexto }}>{texto}</Text>
    </Pressable>
  );
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: MARGEN, gap: 14 }}>
      <TextoSuave>Elegí lo que tengas a mano. La app ubica cada dato en su pregunta y vos lo confirmás.</TextoSuave>
      {camino('contar', 'Contar todo de una vez', 'Grabá, escribí o subí un audio. No hace falta seguir el orden.')}
      {camino('documento', 'Subir un documento', 'Un pliego, una resolución, una foto. Responde lo que encuentre, con la página.')}
      {camino('cliente', 'Preguntarle al cliente', 'Arma el WhatsApp con las preguntas que puede contestar.')}
      <TextoSuave>Si es un dato suelto, tocá «Responder» al lado de la pregunta.</TextoSuave>
    </ScrollView>
  );
}

type ParaPreguntar = {
  p: Problema;
  estado: EstadoFaltaSaber;
  documentos: string[];
  telefono: string | null;
  recargar: () => Promise<void>;
  onContesto: () => void;
};

/** Si el caso parece de violencia, primero hay que acordar cómo comunicarse: antes no se arma ningún mensaje. */
function PreguntarAlCliente(props: ParaPreguntar) {
  const { p, telefono, onContesto } = props;
  const { datos, error, recargar } = useCarga(async () => ({ caso: p.caso_id ? await casoParaPreguntar(p.caso_id) : null }));
  // Sin saber cómo acordaron comunicarse, tampoco se arma.
  if (!datos) return <View style={{ padding: MARGEN }}>{error ? <Aviso texto={error} /> : <Cargando />}</View>;

  const { caso } = datos;
  const deEste = { titulo: p.titulo, materia: p.materia, descripcion: null, problemas: [p] };
  const apagado = caso ? medioDelCaso(caso) === 'apagado' : esCasoProtegido(deEste);
  if (apagado) {
    return (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: MARGEN, gap: 14 }}>
        <Aviso texto="Parece un caso de violencia familiar: otra persona podría ver el teléfono. Hasta acordar un medio seguro, la app no arma ningún mensaje." />
        {caso ? (
          <ElegirMedio
            caso={caso}
            onGuardar={async (medio, detalle) => {
              await guardarMedioDeAviso(caso.id, medio, detalle);
              await recargar();
            }}
          />
        ) : (
          <TextoSuave>Preguntale en persona lo que falta. Cuando abras el caso, vas a poder elegir cómo comunicarse.</TextoSuave>
        )}
        <Boton titulo="Anotar lo que me contó" variante="secundario" onPress={onContesto} />
      </ScrollView>
    );
  }
  const envio = envioPara(caso ?? { ...deEste, medio_aviso: null, medio_aviso_detalle: null, clientes: { telefono } }, '');
  if (!envio) return null;
  return (
    <ElegirPreguntas
      {...props}
      telefono={envio.modo === 'whatsapp' ? envio.telefono : null}
      // Con el WhatsApp de siempre el texto son las preguntas; en otro teléfono, solo el pedido de que llame.
      fijo={envio.modo === 'whatsapp' ? envio.texto : null}
      hablando={envio.modo === 'contar'}
      aclaracion={envio.modo === 'contar' || envio.texto ? envio.aclaracion : null}
    />
  );
}

function ElegirPreguntas({
  p,
  estado,
  documentos,
  telefono,
  fijo,
  hablando,
  aclaracion,
  recargar,
  onContesto,
}: ParaPreguntar & {
  /** El mensaje neutro, cuando no se puede decir de qué se trata. */
  fijo: string | null;
  /** Acordaron hablar en persona o por llamada: no hay mensaje para mandar. */
  hablando: boolean;
  aclaracion: string | null;
}) {
  const { pendientes } = estado;
  const [preparando, setPreparando] = useState(() => faltaPrepararPreguntas(p, pendientes));
  /** Las que el abogado marcó o desmarcó; el resto sigue la sugerencia. */
  const [elegidas, setElegidas] = useState<Record<string, boolean>>({});
  /** El mensaje, si lo cambió a mano, y las preguntas que tenía en ese momento. */
  const [propio, setPropio] = useState<{ texto: string; base: string } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pedido = useRef(false);

  useEffect(() => {
    if (!preparando || pedido.current) return;
    pedido.current = true;
    prepararPreguntasAlCliente(p.id, pendientes)
      .then(recargar)
      // Sin la IA igual se puede armar, con las preguntas como están.
      .catch((e) => setError(`${mensajeDe(e)} Podés elegir las preguntas igual: van como están en la lista.`))
      .finally(() => setPreparando(false));
  }, [preparando, p.id, pendientes, recargar]);

  if (pendientes.length === 0 && documentos.length === 0) {
    return (
      <View style={{ padding: MARGEN }}>
        <TextoSuave>No queda nada para pedirle.</TextoSuave>
      </View>
    );
  }
  if (preparando) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 }} accessibilityLiveRegion="polite">
        <ActivityIndicator color={color.primario} size="large" />
        <Text style={{ fontSize: 17, fontWeight: '600', textAlign: 'center', color: color.texto }}>Eligiendo qué puede contestar el cliente…</Text>
      </View>
    );
  }

  const lista = preguntasParaElCliente(p, pendientes);
  const va = (x: (typeof lista)[number]) => elegidas[x.pregunta] ?? x.sugerida;
  const llevaDocumento = (d: string) => elegidas[`doc:${d}`] ?? true;
  const armado = fijo || armarMensaje(lista.filter(va).map((x) => x.texto), documentos.filter(llevaDocumento));
  const mensaje = propio?.texto ?? armado;
  const desactualizado = !!propio && propio.base !== armado;
  const grupos = [
    { titulo: 'Las puede contestar', items: lista.filter((x) => x.sugerida) },
    { titulo: lista.some((x) => x.sugerida) ? 'No parecen para el cliente' : 'Preguntas pendientes', items: lista.filter((x) => !x.sugerida) },
  ].filter((g) => g.items.length);

  async function anotar() {
    try {
      await guardarMensajeAlCliente(p.id, mensaje.trim());
      await recargar();
    } catch (e) {
      setError(mensajeDe(e));
    }
  }

  return (
    <CuerpoYPie
      pie={
        hablando ? (
          <Boton titulo="Anotar lo que me contestó" onPress={onContesto} />
        ) : (
          <>
            <Boton
              titulo={copiado ? 'Copiado' : 'Copiar mensaje'}
              variante="secundario"
              deshabilitado={!mensaje.trim()}
              onPress={async () => {
                try {
                  await Clipboard.setStringAsync(mensaje.trim());
                  setCopiado(true);
                } catch {
                  setError('No se pudo copiar. Seleccioná el texto y copialo a mano.');
                  return;
                }
                await anotar();
              }}
            />
            <Boton
              titulo="Abrir WhatsApp"
              deshabilitado={!mensaje.trim()}
              onPress={async () => {
                // Primero se abre: después de una espera, el navegador bloquea la ventana.
                try {
                  await Linking.openURL(enlaceDeWhatsApp(telefono, mensaje.trim()));
                } catch {
                  setError('No se pudo abrir WhatsApp. Copiá el mensaje y mandalo desde ahí.');
                  return;
                }
                await anotar();
              }}
            />
          </>
        )
      }>
      {error ? <Aviso texto={error} /> : null}
      {aclaracion ? <Aviso texto={aclaracion} tono="primario" /> : null}
      {p.mensaje_cliente_at ? (
        <View style={{ gap: 8, alignItems: 'flex-start' }}>
          <TextoSuave>Le preguntaste el {formatoCorto(fechaDeInstante(p.mensaje_cliente_at))}.</TextoSuave>
          <View style={estilos.fila}>
            <Boton titulo="Ya me contestó" variante="secundario" chico onPress={onContesto} />
            <Boton
              titulo="Dejar de esperar"
              variante="texto"
              chico
              onPress={async () => {
                try {
                  await dejarDeEsperarAlCliente(p.id);
                  await recargar();
                } catch (e) {
                  setError(mensajeDe(e));
                }
              }}
            />
          </View>
        </View>
      ) : null}
      {grupos.map((g) => (
        <View key={g.titulo} style={{ gap: 4 }}>
          <Text accessibilityRole="header" style={{ fontSize: 15, fontWeight: '700', color: color.texto }}>
            {g.titulo}
          </Text>
          {/* Si no viajan en el mensaje, son la lista de lo que hay que preguntarle hablando. */}
          {g.items.map((x) =>
            hablando || fijo ? (
              <Text key={x.pregunta} style={{ fontSize: 15, lineHeight: 22, paddingVertical: 4, color: color.texto }}>
                {x.texto}
              </Text>
            ) : (
              <Casilla
                key={x.pregunta}
                marcada={va(x)}
                onCambio={(v) => {
                  setCopiado(false);
                  setElegidas({ ...elegidas, [x.pregunta]: v });
                }}
                texto={x.texto}
              />
            ),
          )}
        </View>
      ))}
      {documentos.length ? (
        <View style={{ gap: 4 }}>
          <Text accessibilityRole="header" style={{ fontSize: 15, fontWeight: '700', color: color.texto }}>
            Documentos
          </Text>
          {documentos.map((d) =>
            hablando || fijo ? (
              <Text key={d} style={{ fontSize: 15, lineHeight: 22, paddingVertical: 4, color: color.texto }}>
                {d}
              </Text>
            ) : (
              <Casilla
                key={d}
                marcada={llevaDocumento(d)}
                onCambio={(v) => {
                  setCopiado(false);
                  setElegidas({ ...elegidas, [`doc:${d}`]: v });
                }}
                texto={d}
              />
            ),
          )}
        </View>
      ) : null}
      {hablando ? null : (
        <>
        <Campo
          etiqueta="Mensaje, lo podés cambiar"
          value={mensaje}
          onChangeText={(texto) => {
            setCopiado(false);
            setPropio({ texto, base: armado });
          }}
          multiline
          maxLength={8000}
          style={{ minHeight: 200 }}
        />
        {desactualizado ? (
          <View style={{ gap: 8, alignItems: 'flex-start' }}>
            <TextoSuave>Cambiaste lo que va después de editar el mensaje.</TextoSuave>
            <Boton titulo="Rehacer el mensaje" variante="secundario" chico onPress={() => setPropio(null)} />
          </View>
        ) : null}
        <TextoSuave>
          {numeroDeWhatsApp(telefono)
            ? 'Lo mandás vos, desde tu WhatsApp. La app no envía nada.'
            : 'Lo mandás vos, desde tu WhatsApp. El cliente no tiene un celular cargado que sirva: elegí el contacto ahí.'}
        </TextoSuave>
        </>
      )}
    </CuerpoYPie>
  );
}

type ArchivoElegido = { uri: string; nombre: string; mime: string };

function DesdeDocumento({ p, estado, onLista }: { p: Problema; estado: EstadoFaltaSaber; onLista: (cargaId: string) => Promise<void> }) {
  const { sesion } = useAuth();
  /** Los que ya están en la consulta; null mientras se buscan. */
  const [cargados, setCargados] = useState<DocumentoConsulta[] | null>(null);
  const [archivo, setArchivo] = useState<ArchivoElegido | null>(null);
  /** Id de uno ya cargado. */
  const [elegido, setElegido] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const faltan = estado.pendientes.length;

  useEffect(() => {
    let sigue = true;
    listarDocumentos(p.consulta_id)
      .then((d) => sigue && setCargados(d))
      .catch((e) => sigue && setError(mensajeDe(e)));
    return () => {
      sigue = false;
    };
  }, [p.consulta_id]);

  async function elegirArchivo() {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: false });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    if (!MIMES_DOCUMENTO.includes(a.mimeType ?? '')) return setError('Subí un PDF o una foto en JPG o PNG.');
    if ((a.size ?? 0) > MAX_BYTES_DOCUMENTO) return setError('El documento pesa más de 20 MB.');
    setError(null);
    setElegido(null);
    setArchivo({ uri: a.uri, nombre: a.name, mime: a.mimeType! });
  }

  async function leer() {
    if (!sesion) return;
    setError(null);
    setEnviando(true);
    try {
      let documento_id = elegido;
      if (archivo) {
        documento_id = await subirDocumento({ userId: sesion.user.id, consultaId: p.consulta_id, ...archivo });
        // Ya quedó en la consulta: si falla lo que sigue, no se sube otra vez.
        setArchivo(null);
        setElegido(documento_id);
        setCargados(await listarDocumentos(p.consulta_id));
      }
      if (!documento_id) return;
      const id = await crearCarga({
        problema_id: p.id,
        origen: 'documento',
        // También las respondidas, para avisar si el documento dice otra cosa.
        preguntas: [...estado.pendientes, ...estado.respondidas.map((x) => x.pregunta)],
        documento_id,
      });
      await onLista(id);
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
  }

  return (
    <CuerpoYPie pie={<Boton titulo="Leer y responder" cargando={enviando} deshabilitado={!archivo && !elegido} onPress={leer} />}>
      <View style={{ gap: 6, alignItems: 'flex-start' }}>
        <Boton titulo={archivo ? 'Elegir otro archivo' : 'Elegir archivo'} variante="secundario" deshabilitado={enviando} onPress={elegirArchivo} />
        <TextoSuave>{archivo ? archivo.nombre : 'PDF o foto, hasta 20 MB'}</TextoSuave>
      </View>
      {cargados?.length ? (
        <Selector
          etiqueta="O uno que ya está en la consulta"
          opciones={cargados.map((d) => ({ valor: d.id, etiqueta: d.nombre }))}
          valor={elegido}
          onCambio={(id) => {
            setElegido(id);
            if (id) setArchivo(null);
          }}
        />
      ) : null}
      <View style={{ gap: 6 }}>
        <Text style={estilos.subtitulo}>Qué va a hacer</Text>
        <Text style={{ fontSize: 16, lineHeight: 24, color: color.texto }}>
          {faltan
            ? `Lee el documento entero y busca ${faltan === 1 ? 'la pregunta pendiente' : `las ${faltan} preguntas pendientes`}. También avisa si dice algo distinto de lo que ya respondiste.`
            : 'Lee el documento entero y avisa si dice algo distinto de lo que ya respondiste o suma un dato útil.'}
        </Text>
        <TextoSuave>El archivo queda en la consulta. Si es escaneado, tarda más.</TextoSuave>
      </View>
      {error ? <Aviso texto={error} /> : null}
    </CuerpoYPie>
  );
}

function CargaConError({
  carga,
  mensaje,
  onReintentar,
  onDescartada,
}: {
  carga: CargaRespuestas;
  mensaje: string;
  onReintentar: (c: CargaRespuestas) => Promise<void>;
  onDescartada: () => Promise<void>;
}) {
  const [ocupado, setOcupado] = useState<'reintentar' | 'descartar' | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function hacer(que: 'reintentar' | 'descartar', f: () => Promise<void>) {
    setOcupado(que);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(mensajeDe(e));
    }
    setOcupado(null);
  }
  return (
    <CuerpoYPie
      pie={
        <>
          <Boton
            titulo="Descartar"
            variante="texto"
            cargando={ocupado === 'descartar'}
            deshabilitado={!!ocupado}
            onPress={() => hacer('descartar', async () => { await descartarCarga(carga.id); await onDescartada(); })}
          />
          <Boton titulo="Reintentar" cargando={ocupado === 'reintentar'} deshabilitado={!!ocupado} onPress={() => hacer('reintentar', () => onReintentar(carga))} />
        </>
      }>
      <Aviso texto={mensaje} />
      <TextoSuave>{carga.documento_id ? 'El archivo' : 'Lo que contaste'} quedó guardado: podés reintentar sin cargarlo de nuevo.</TextoSuave>
      {error ? <Aviso texto={error} /> : null}
    </CuerpoYPie>
  );
}

function RevisarCarga({
  carga,
  respuestas,
  pendientes,
  onTermino,
}: {
  carga: CargaRespuestas;
  respuestas: RespuestaProblema[];
  pendientes: string[];
  onTermino: () => Promise<void>;
}) {
  const [textos, setTextos] = useState(() => carga.items.map((x) => x.respuesta));
  const [decisiones, setDecisiones] = useState<('si' | 'no' | null)[]>(() => carga.items.map(() => null));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const decidir = (i: number, d: 'si' | 'no' | null) => setDecisiones(decisiones.map((x, j) => (j === i ? d : x)));
  const sinLeer = avisoSinLeer(carga.consulta_documentos);
  const quedan = carga.documento_id ? sinRespuestaEnCarga(carga, pendientes).length : 0;
  const clara = (i: number) => decisiones[i] === null && !carga.items[i].duda && !!textos[i].trim() && !choque(carga.items[i], respuestas);
  const claras = carga.items.filter((_, i) => clara(i)).length;
  const si = decisiones.filter((d) => d === 'si').length;
  const faltan = decisiones.filter((d) => d === null).length;

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      const elegidas = carga.items.flatMap((x, i) =>
        decisiones[i] === 'si'
          ? [{ pregunta: x.pregunta, respuesta: textos[i].trim(), origen: x.origen, pasaje: x.pasaje, ubicacion: x.ubicacion,
              // Si el abogado corrigió el texto, ya la resolvió.
              duda: textos[i].trim() === x.respuesta ? x.duda : null }]
          : [],
      );
      if (elegidas.length) await guardarRespuestas(carga.problema_id, elegidas, carga.id);
      else await descartarCarga(carga.id);
      await onTermino();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  }

  if (carga.items.length === 0) {
    return (
      <CuerpoYPie pie={<Boton titulo="Entendido" cargando={guardando} onPress={guardar} />}>
        <Text style={{ fontSize: 16, lineHeight: 24, color: color.texto }}>
          No encontré respuestas nuevas en {carga.documento_id ? 'el documento' : 'lo que contaste'}. Si falta algo, usá «Responder» al lado de la pregunta.
        </Text>
        {sinLeer ? <Aviso tono="urgente" texto={sinLeer} /> : null}
        {error ? <Aviso texto={error} /> : null}
      </CuerpoYPie>
    );
  }

  return (
    <CuerpoYPie
      pie={
        <>
          {claras ? (
            <Boton
              titulo={claras === 1 ? 'Confirmar la clara' : `Confirmar las ${claras} claras`}
              variante="secundario"
              deshabilitado={guardando}
              onPress={() => setDecisiones(decisiones.map((d, i) => (clara(i) ? 'si' : d)))}
            />
          ) : null}
          {/* Con algo sin decidir no se cierra: se perdería. */}
          <Boton
            titulo={faltan ? `Falta decidir ${faltan}` : si ? `Guardar ${contar(si, 'respuesta', 'respuestas')}` : 'Descartar todo'}
            cargando={guardando}
            deshabilitado={faltan > 0}
            onPress={guardar}
          />
        </>
      }>
      <View style={{ gap: 2 }}>
        <Text style={estilos.subtitulo}>{contar(carga.items.length, 'dato encontrado', 'datos encontrados')}</Text>
        <TextoSuave>Nada se guarda sin tu confirmación. Podés corregir el texto.</TextoSuave>
      </View>
      {sinLeer ? <Aviso tono="urgente" texto={`${sinLeer} Puede haber respuestas ahí.`} /> : null}
      {error ? <Aviso texto={error} /> : null}
      {carga.items.map((x, i) => {
        const anterior = choque(x, respuestas);
        const d = decisiones[i];
        return (
          <View
            key={i}
            style={{
              gap: 10,
              padding: 14,
              borderWidth: 1,
              borderRadius: radio.medio,
              borderColor: d === null && (x.duda || anterior) ? color.urgenteBorde : color.borde,
              backgroundColor: d ? color.fondo : color.superficie,
            }}>
            <Text style={{ fontSize: 15, lineHeight: 21, color: color.textoSuave }}>{x.pregunta ?? 'No estaba en las preguntas. Se suma a los hechos.'}</Text>
            {d ? (
              <Text style={{ fontSize: 16, lineHeight: 23, fontWeight: '600', color: d === 'no' ? color.textoSuave : color.texto }}>{textos[i]}</Text>
            ) : (
              <TextInput
                accessibilityLabel={`Respuesta: ${x.pregunta ?? 'dato nuevo'}`}
                value={textos[i]}
                onChangeText={(t) => setTextos(textos.map((y, j) => (j === i ? t : y)))}
                multiline
                maxLength={5000}
                style={[estilos.campo, { minHeight: 72, textAlignVertical: 'top' }]}
              />
            )}
            <Pasaje {...x} />
            <Etiqueta texto={NOMBRE_ORIGEN[x.origen]} />
            {x.duda && !d ? <Duda titulo="Dudosa">{x.duda}</Duda> : null}
            {x.duda && d === 'si' && textos[i].trim() === x.respuesta ? <TextoSuave>El análisis no va a dar por hecho lo que falta aclarar.</TextoSuave> : null}
            {anterior && !d ? (
              <Text style={{ fontSize: 15, lineHeight: 21, color: color.urgente }}>
                <Text style={{ fontWeight: '700' }}>No coincide con lo que ya tenías: </Text>
                {anterior.sin_dato ? 'No se pudo saber.' : `${anterior.respuesta} (${NOMBRE_ORIGEN[anterior.origen!]})`}
              </Text>
            ) : null}
            <View style={estilos.fila}>
              {d ? (
                <>
                  <Etiqueta texto={d === 'si' ? 'Confirmada' : anterior ? 'Queda la anterior' : 'Descartada'} tono={d === 'si' ? 'ok' : 'neutro'} />
                  <Boton titulo="Deshacer" variante="texto" chico deshabilitado={guardando} onPress={() => decidir(i, null)} />
                </>
              ) : (
                <>
                  <Boton titulo={anterior ? 'Usar esta' : 'Confirmar'} variante="secundario" chico deshabilitado={!textos[i].trim()} onPress={() => decidir(i, 'si')} />
                  <Boton titulo={anterior ? 'Dejar la anterior' : 'Descartar'} variante="texto" chico onPress={() => decidir(i, 'no')} />
                </>
              )}
            </View>
          </View>
        );
      })}
      {quedan ? (
        <TextoSuave>
          {quedan === 1 ? 'Queda 1 pregunta que este documento no responde.' : `Quedan ${quedan} preguntas que este documento no responde.`}
        </TextoSuave>
      ) : null}
    </CuerpoYPie>
  );
}
