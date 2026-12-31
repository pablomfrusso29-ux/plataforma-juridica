// Paso 5: el escrito que redactó la IA. Se lee con las citas a un toque, se
// completa lo que falta, se corrige y se baja. Cuando sale, queda a la espera de
// lo que pase, y con eso se vuelve a evaluar.
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PanelDocumento } from '@/components/CitaVerificable';
import { LeerEscrito } from '@/components/LeerEscrito';
import { Presentar } from '@/components/Presentar';
import { Enlace, Item } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Selector, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { nombreConFecha } from '@/lib/citas';
import { acortarCitas } from '@/lib/citas-cortas';
import { conPedidoNuevo, eleccionGuardada, LARGO_PEDIDO, type Eleccion } from '@/lib/como-se-hace';
import { controlarEscrito } from '@/lib/control-escrito';
import { borrarEscritoProblema, datosParaCompletar, guardarEscritoProblema, obtenerEscritoProblema } from '@/lib/datos';
import { comoLlamaAlCliente, completarDatos, DONDE_SE_CARGA, NOMBRE_DATO, pendientesDelTexto } from '@/lib/escritos/completar';
import { descargarPdf, descargarWord } from '@/lib/escritos/exportar';
import { hoyISO } from '@/lib/fechas';
import type { Liquidacion } from '@/lib/liquidacion';
import { enContraParaAvisar } from '@/lib/pedido-escrito';
import { AVISO_PROYECTO, MARCA_FALTA } from '@/lib/redaccion';
import type { FuenteProblema, Problema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

import { avisoDeIncompleto, esAvisoDeIncompleto, partesQueFaltan } from '../../../supabase/functions/_shared/completo';
import { loQueQuedoViejo } from '../../../supabase/functions/_shared/dialogo';

import { Caja, Negrita, Parrafo } from './piezas';

const DATOS_A_LA_VISTA = 6;
const AVISOS_A_LA_VISTA = 5;

/** Reemplaza un dato pendiente en todos los lugares donde está marcado. */
function completar(texto: string, pendiente: string, valor: string): string {
  return texto.replace(MARCA_FALTA, (m) => (pendientesDelTexto(m)[0] === pendiente ? valor : m));
}

export function Escrito({
  escritoId,
  p,
  fuentes,
  clienteId,
  egreso,
  liquidacion,
  onVolverARedactar,
  onBorrado,
  onQuePaso,
  recargarCaso,
}: {
  escritoId: string;
  p: Problema;
  fuentes: FuenteProblema[];
  clienteId: string;
  /** En lo laboral, para controlar lo que pide el escrito. */
  egreso?: string;
  liquidacion?: Liquidacion | null;
  onVolverARedactar: (pedido: { tipo: string; paso: string | null; eleccion: Eleccion }) => Promise<void>;
  onBorrado: () => void;
  onQuePaso: (texto: string) => Promise<void>;
  recargarCaso: () => Promise<void>;
}) {
  const { sesion } = useAuth();
  const ancha = useEscritorio();
  const { datos: e, error, cargando, recargar } = useCarga(() => obtenerEscritoProblema(escritoId), escritoId);
  // Lo ya cargado del cliente y de la cuenta se completa acá, sin pasar por la IA.
  const { datos: cargados } = useCarga(async () => (sesion ? datosParaCompletar(clienteId, p.caso_id, sesion.user.id) : null), `${clienteId}-${p.caso_id}`);
  const [texto, setTexto] = useState<string | null>(null);
  const [modo, setModo] = useState<'leer' | 'editar'>('leer');
  const [vista, setVista] = useState<FuenteProblema | null>(null);
  const [todosLosDatos, setTodosLosDatos] = useState(false);
  const [todosLosAvisos, setTodosLosAvisos] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  // Mientras el servidor redacta, consultar cada 4 segundos.
  useEffect(() => {
    if (e?.estado !== 'generando') return;
    const t = setInterval(recargar, 4000);
    return () => clearInterval(t);
  }, [e?.estado, recargar]);

  if (cargando && !e) return <Cargando />;
  if (error || !e) return <Aviso texto={error ?? 'El escrito no existe o no tenés acceso.'} />;

  async function hacer(f: () => Promise<unknown>, listo?: string) {
    setErrorAccion(null);
    setAviso(null);
    try {
      await f();
      if (listo) setAviso(listo);
    } catch (x) {
      setErrorAccion(x instanceof Error ? x.message : String(x));
    }
  }

  const borrar = () =>
    hacer(async () => {
      await borrarEscritoProblema(escritoId);
      onBorrado();
    });

  if (e.estado === 'generando') {
    return (
      <Caja titulo={`Redactando: ${e.titulo}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.primario} size="large" />
          <View style={{ flex: 1 }}>
            <Parrafo>La IA lo escribe con los hechos que validaste y las normas y fallos del análisis. Tarda de uno a cuatro minutos. Podés salir: sigue sola.</Parrafo>
          </View>
        </View>
      </Caja>
    );
  }
  const presentado = !!e.presentado_el;
  if (e.estado === 'error') {
    return (
      <Caja titulo="No se pudo redactar" tono="amarillo">
        <Parrafo>{e.error ?? 'Se cortó antes de terminar.'}</Parrafo>
        <View style={estilos.fila}>
          <Boton titulo="Probar de nuevo" chico onPress={() => onVolverARedactar({ tipo: e.tipo, paso: e.paso, eleccion: eleccionGuardada(e.indicaciones) })} />
          <BotonBorrar titulo="Borrar" onConfirmar={borrar} />
        </View>
      </Caja>
    );
  }

  const citadas = fuentes.filter((f) => e.fuentes_ids.includes(f.id));
  const enContra = enContraParaAvisar(fuentes, e.tipo);
  // Lo presentado se muestra tal como salió.
  const redactado = presentado ? (e.texto ?? '') : acortarCitas(e.texto ?? '', citadas);
  const completado = completarDatos(texto ?? redactado, (!presentado && cargados) || {}, comoLlamaAlCliente(e));
  // Mientras se escribe no se toca el texto: cambiaría debajo del cursor.
  const actual = texto ?? completado.texto;
  const conCambios = actual !== (e.texto ?? '');
  const faltan = pendientesDelTexto(actual);
  // El servidor avisa aparte las citas que no pudo verificar.
  const sinVerificar = e.faltantes.filter((x) => x.startsWith('La IA marcó una cita') || x.startsWith('Revisá los argumentos'));
  const incompleto = avisoDeIncompleto(partesQueFaltan(actual, e.tipo));
  const revisar = [
    ...(incompleto ? [incompleto] : []),
    ...controlarEscrito(actual, { problema: p, tipo: e.tipo, hoy: hoyISO(), egreso, liquidacion }),
    // Vienen del más grave al menos grave.
    // El de incompleto se rehace arriba, sobre el texto de ahora.
    ...e.faltantes.filter((x) => !sinVerificar.includes(x) && !esAvisoDeIncompleto(x)),
  ];
  // Lo corregido a mano y sin guardar, contra lo que estaba: avisa dónde quedó el dato viejo.
  const viejos = texto === null || presentado ? [] : loQueQuedoViejo(completarDatos(redactado, cargados || {}, comoLlamaAlCliente(e)).texto, texto);
  const deUnaVez = completado.sinCargar;
  const porRenglon = ancha ? 80 : 34;
  const renglones = actual.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / porRenglon)), 0);

  async function guardar(nuevo = actual) {
    await guardarEscritoProblema(escritoId, { texto: nuevo });
    await recargar();
    setTexto(null);
  }

  const bajar = (formato: 'word' | 'pdf') =>
    hacer(async () => {
      if (conCambios && !presentado) await guardar();
      await (formato === 'word' ? descargarWord : descargarPdf)(e!.titulo, '', actual);
    }, 'Descargado');

  const hoja = (
    <Caja>
      <View style={[estilos.fila, { justifyContent: 'space-between', alignItems: 'center' }]}>
        <Selector
          opciones={[
            { valor: 'leer', etiqueta: 'Leer' },
            { valor: 'editar', etiqueta: 'Corregir' },
          ]}
          valor={presentado ? 'leer' : modo}
          onCambio={(v) => v && !presentado && setModo(v)}
        />
        {conCambios && !presentado ? <Boton titulo="Guardar cambios" variante="secundario" chico onPress={() => hacer(() => guardar(), 'Guardado')} /> : null}
      </View>
      {texto === null && completado.completadas > 0 ? (
        <TextoSuave>
          {completado.completadas === 1 ? 'Se completó 1 dato' : `Se completaron ${completado.completadas} datos`} con lo que ya tenías cargado del cliente y de tu cuenta.
        </TextoSuave>
      ) : null}
      {presentado || modo === 'leer' ? (
        <LeerEscrito texto={actual} citadas={citadas} argumentos={e.argumentos} onVer={setVista} />
      ) : (
        <TextInput
          value={actual}
          onChangeText={setTexto}
          multiline
          accessibilityLabel="Texto del escrito"
          style={{
            minHeight: Math.max(420, renglones * 25 + 60),
            borderWidth: 1,
            borderColor: color.bordeFuerte,
            borderRadius: radio.chico,
            padding: 18,
            fontSize: 16,
            lineHeight: 25,
            color: color.texto,
            backgroundColor: color.superficie,
            textAlignVertical: 'top',
          }}
        />
      )}
    </Caja>
  );

  return (
    <>
      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      {presentado ? <QuePaso onListo={onQuePaso} /> : null}
      <Caja titulo={e.titulo} detalle={presentado ? undefined : e.modelo ? AVISO_PROYECTO.replace('del tablero', 'del análisis') : undefined}>
        <View style={[estilos.fila, { alignItems: 'center' }]}>
          <Boton titulo="Descargar en Word" onPress={() => bajar('word')} />
          <Boton titulo="PDF" variante="secundario" onPress={() => bajar('pdf')} />
          <Boton titulo="Copiar" variante="texto" chico onPress={() => hacer(() => Clipboard.setStringAsync(actual), 'Copiado')} />
          {aviso ? <TextoSuave>{aviso}</TextoSuave> : null}
        </View>
        <Presentar
          origen="proyecto"
          escrito={e}
          clienteId={clienteId}
          casoId={p.caso_id}
          consultaId={p.consulta_id}
          paso={e.paso}
          faltan={faltan.length}
          boton="Ya lo presenté o lo mandé"
          antes={async () => {
            if (conCambios) await guardar();
          }}
          onCambio={async () => {
            await recargar();
            await recargarCaso();
          }}
        />
      </Caja>
      <View style={{ flexDirection: ancha ? 'row' : 'column', gap: 18, alignItems: ancha ? 'flex-start' : 'stretch' }}>
        <View style={{ flex: ancha ? 1.9 : undefined, minWidth: 0 }}>{hoja}</View>
        <View style={{ flex: ancha ? 1 : undefined, minWidth: 0, gap: 16 }}>
          {viejos.length > 0 ? (
            <Caja
              titulo={viejos.length === 1 ? 'Queda 1 párrafo con el dato anterior' : `Quedan ${viejos.length} párrafos con el dato anterior`}
              detalle="Cambiaste un monto o una fecha que también está en otra parte. Fijate si va igual. Lo busca la app y no gasta créditos."
              tono="amarillo"
            >
              {viejos.slice(0, AVISOS_A_LA_VISTA).map((v) => (
                <Parrafo key={v.parrafo}>
                  <Negrita>{v.dato}</Negrita> en «{v.parrafo.length > 140 ? `${v.parrafo.slice(0, 140)}…` : v.parrafo}»
                </Parrafo>
              ))}
              {viejos.length > AVISOS_A_LA_VISTA ? <TextoSuave>Y {viejos.length - AVISOS_A_LA_VISTA} más.</TextoSuave> : null}
            </Caja>
          ) : null}
          {!presentado && revisar.length > 0 ? (
            <Caja titulo="Antes de firmar" detalle="Primero lo más grave. Lo controla la app. Que no avise algo no quiere decir que esté bien." tono="amarillo">
              {(todosLosAvisos ? revisar : revisar.slice(0, AVISOS_A_LA_VISTA)).map((x) => (
                <Parrafo key={x}>{x}</Parrafo>
              ))}
              {revisar.length > AVISOS_A_LA_VISTA ? <Enlace texto={todosLosAvisos ? 'Ver menos' : `Ver los ${revisar.length}`} onPress={() => setTodosLosAvisos(!todosLosAvisos)} /> : null}
            </Caja>
          ) : null}
          {!presentado && sinVerificar.length > 0 ? (
            <Caja titulo="Citas para controlar" tono="amarillo">
              {sinVerificar.map((x, i) => (
                <Parrafo key={i}>{x}</Parrafo>
              ))}
            </Caja>
          ) : null}
          {!presentado && faltan.length > 0 ? (
            <Caja titulo={faltan.length === 1 ? 'Falta 1 dato' : `Faltan ${faltan.length} datos`} detalle="Escribilo acá y se completa en todo el escrito.">
              {(todosLosDatos ? faltan : faltan.slice(0, DATOS_A_LA_VISTA)).map((x) => (
                <DatoQueFalta key={x} pendiente={x} onCompletar={(valor) => hacer(() => guardar(completar(actual, x, valor)))} />
              ))}
              {faltan.length > DATOS_A_LA_VISTA ? <Enlace texto={todosLosDatos ? 'Ver menos' : `Ver los ${faltan.length}`} onPress={() => setTodosLosDatos(!todosLosDatos)} /> : null}
            </Caja>
          ) : null}
          {!presentado && deUnaVez.length > 0 ? (
            <Caja titulo="Cargalos una sola vez" detalle={`Te falta cargar: ${deUnaVez.map((d) => NOMBRE_DATO[d]).join(', ')}. Después se completan solos en todos los escritos.`}>
              <View style={estilos.fila}>
                {deUnaVez.some((d) => DONDE_SE_CARGA[d] === 'cuenta') ? <Boton titulo="Mis datos" variante="secundario" chico onPress={() => router.push('/cuenta')} /> : null}
                {deUnaVez.some((d) => DONDE_SE_CARGA[d] === 'cliente') ? (
                  <Boton titulo="Datos del cliente" variante="secundario" chico onPress={() => router.push({ pathname: '/clientes/[clienteId]/editar', params: { clienteId } })} />
                ) : null}
              </View>
            </Caja>
          ) : null}
          {enContra.length > 0 ? (
            <Caja titulo={`En contra, solo para vos (${enContra.length})`} detalle="La otra parte puede citarlos. No van en lo que se redacta desde ahora." tono="amarillo">
              {enContra.map((f) => (
                <Item key={f.id}>
                  <Enlace texto={nombreConFecha(f)} onPress={() => setVista(f)} />
                  <TextoSuave>{f.por_que}</TextoSuave>
                  {!presentado && e.fuentes_ids.includes(f.id) ? <TextoSuave>Este escrito todavía lo cita. Para sacarlo, volvé a redactarlo o borralo con «Corregir».</TextoSuave> : null}
                </Item>
              ))}
            </Caja>
          ) : null}
          <Caja titulo={`Normas y fallos citados (${citadas.length})`}>
            {citadas.length === 0 ? <TextoSuave>El escrito no cita ninguna fuente del análisis. Revisalo antes de usarlo.</TextoSuave> : null}
            {citadas.map((f) => (
              <Item key={f.id}>
                <Enlace texto={nombreConFecha(f)} onPress={() => setVista(f)} />
              </Item>
            ))}
          </Caja>
          {!presentado ? <PedirCambios onPedir={(nuevo) => hacer(() => onVolverARedactar({ tipo: e.tipo, paso: e.paso, eleccion: conPedidoNuevo(eleccionGuardada(e.indicaciones), nuevo) }))} /> : null}
          {!presentado ? <BotonBorrar titulo="Borrar este escrito" onConfirmar={borrar} /> : null}
        </View>
      </View>
      <Modal visible={!!vista} animationType="slide" onRequestClose={() => setVista(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: color.superficie }}>
          {vista ? <PanelDocumento key={vista.id} f={vista} onCerrar={() => setVista(null)} textoCerrar="Volver al escrito" /> : null}
        </SafeAreaView>
      </Modal>
    </>
  );
}

function DatoQueFalta({ pendiente, onCompletar }: { pendiente: string; onCompletar: (valor: string) => Promise<void> }) {
  const [valor, setValor] = useState('');
  const [guardando, setGuardando] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Campo etiqueta={pendiente.charAt(0).toUpperCase() + pendiente.slice(1)} value={valor} onChangeText={setValor} />
      {valor.trim() ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton
            titulo="Completar"
            accesible={`Completar: ${pendiente}`}
            variante="secundario"
            chico
            cargando={guardando}
            onPress={async () => {
              setGuardando(true);
              await onCompletar(valor.trim());
              setGuardando(false);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Lo que no conforma se le pide a la IA, que lo vuelve a escribir entero. */
function PedirCambios({ onPedir }: { onPedir: (indicaciones: string) => Promise<void> }) {
  const [texto, setTexto] = useState('');
  const [pidiendo, setPidiendo] = useState(false);
  return (
    <Caja titulo="¿Le cambiarías algo?" detalle="Decile a la IA qué y lo escribe de nuevo. Este queda guardado.">
      <Campo etiqueta="Qué cambiar" value={texto} onChangeText={setTexto} multiline maxLength={LARGO_PEDIDO} placeholder="Por ejemplo: pedir también los salarios caídos y un tono más firme." />
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Escribirlo de nuevo"
          variante="secundario"
          chico
          cargando={pidiendo}
          deshabilitado={!texto.trim()}
          onPress={async () => {
            setPidiendo(true);
            await onPedir(texto.trim());
            setPidiendo(false);
          }}
        />
      </View>
    </Caja>
  );
}

/** Después de presentar: lo que pasó entra como un dato del caso y se vuelve a evaluar. */
function QuePaso({ onListo }: { onListo: (texto: string) => Promise<void> }) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  return (
    <Caja titulo="¿Qué pasó?" tono="elegido">
      <Parrafo>
        El escrito ya salió. <Negrita>Cuando haya una novedad, contala acá</Negrita> y la IA vuelve a evaluar qué conviene hacer.
      </Parrafo>
      <Campo etiqueta="La novedad, con su fecha" value={texto} onChangeText={setTexto} multiline maxLength={5000} placeholder="Por ejemplo: el 10/02 contestaron que rechazan el reclamo por extemporáneo." />
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Evaluar de nuevo"
          cargando={enviando}
          deshabilitado={!texto.trim()}
          onPress={async () => {
            setEnviando(true);
            await onListo(texto.trim());
            setEnviando(false);
          }}
        />
      </View>
    </Caja>
  );
}
