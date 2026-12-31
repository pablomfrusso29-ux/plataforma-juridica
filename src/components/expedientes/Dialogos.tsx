// Las ventanas de la vista «Expedientes»: reiterar, marcar hecho, definir qué
// sigue y completar el dato que falta para el semáforo.
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FormProceso } from '@/components/Caducidad';
import { Icono } from '@/components/Icono';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Campo, Casilla, Selector, TextoSuave } from '@/components/ui';
import { envioPara, esCasoProtegido, medioDelCaso } from '@/lib/avisosCliente';
import { actualizarExpediente, agregarMovimiento, estadoDeCaducidad, marcarVencimientoYCopias } from '@/lib/datos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { enlaceDeWhatsApp } from '@/lib/mensajeCliente';
import { filaDe, mensajeParaReiterar, NOMBRE_PASO, pasoNuevo, semaforo, textoReiteraciones, type FilaDeSeguimiento } from '@/lib/seguimiento';
import { NOMBRE_TIPO_MOVIMIENTO, opciones, type EstadoPaso, type TipoMovimiento } from '@/lib/tipos';

import { LUZ } from './luces';

export type Dialogo = 'reiterar' | 'hecho' | 'sigue' | 'completar';
type Props = { fila: FilaDeSeguimiento; onCerrar: () => void; /** Después de guardar. */ onListo: () => Promise<unknown> | void };

export function Hoja({
  titulo,
  onCerrar,
  children,
  ancho = 560,
  encima,
}: {
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
  ancho?: number;
  /**
   * Para las que piden trabajos con IA: en el teléfono va como una capa de la
   * pantalla, porque el iPhone no abre el aviso de créditos sobre otro `Modal`.
   * Quien la usa la pone al lado de `Pantalla`, no adentro.
   */
  encima?: boolean;
}) {
  const capa = !!encima && Platform.OS !== 'web';
  useEffect(() => {
    if (!capa) return;
    const s = BackHandler.addEventListener('hardwareBackPress', () => {
      onCerrar();
      return true;
    });
    return () => s.remove();
  }, [capa, onCerrar]);
  const contenido = (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: 'rgba(15, 23, 42, 0.65)' }}>
        <View role="dialog" aria-modal aria-label={titulo} style={{ width: '100%', maxWidth: ancho, maxHeight: '100%', borderRadius: 16, overflow: 'hidden', backgroundColor: color.superficie }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, paddingRight: 8, paddingTop: 8 }}>
            <Text accessibilityRole="header" style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>
              {titulo}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onCerrar} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icono nombre="cerrar" tam={20} />
            </Pressable>
          </View>
          <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 14 }}>
            {children}
          </ScrollView>
        </View>
      </View>
  );
  if (capa) return <View style={[StyleSheet.absoluteFill, { zIndex: 10 }]}>{contenido}</View>;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onCerrar}>
      {contenido}
    </Modal>
  );
}

const Botones = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

/** Guarda una sola vez y muestra el error sin cerrar la ventana. */
function useGuardar({ onCerrar, onListo }: Pick<Props, 'onCerrar' | 'onListo'>) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  async function guardar(f: () => Promise<unknown>) {
    setError(null);
    setGuardando(true);
    try {
      await f();
      await onListo();
      onCerrar();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setGuardando(false);
    }
  }
  return { error, setError, guardando, guardar };
}

// --- Reiterar --------------------------------------------------------------------

function Reiterar({ fila: { juicio: j }, onCerrar, onListo }: Props) {
  const { error, setError, guardando, guardar } = useGuardar({ onCerrar, onListo });
  const alCliente = j.paso_estado === 'cliente';
  const envio = alCliente ? envioPara(j.casos, mensajeParaReiterar(j)) : null;
  const [texto, setTexto] = useState(envio?.texto ?? mensajeParaReiterar(j));
  const [abierto, setAbierto] = useState(false);
  const anotar = () =>
    guardar(() => actualizarExpediente(j.id, { paso_reiteraciones: (j.paso_reiteraciones ?? 0) + 1, paso_reiterado_el: hoyISO() }));
  const abrir = async (url: string, donde: string) => {
    try {
      await Linking.openURL(url);
      setAbierto(true);
    } catch {
      setError(`No se pudo abrir ${donde}.`);
    }
  };
  const correo = (a: string) => `mailto:${a}?subject=${encodeURIComponent(j.numero ? `Expediente ${j.numero}` : j.caratula)}&body=${encodeURIComponent(texto.trim())}`;

  if (alCliente && !envio) {
    return (
      <Hoja titulo="Reiterar el pedido" onCerrar={onCerrar}>
        <Aviso texto="Por el tipo de caso, un mensaje puede poner en riesgo a tu cliente. Primero acordá cómo contactarlo y anotalo en «Avisar al cliente»." />
        <Botones>
          <Boton
            titulo="Ir a «Avisar al cliente»"
            onPress={() => {
              onCerrar();
              router.push({ pathname: '/avisar', params: { caso: j.casos.id } });
            }}
          />
        </Botones>
      </Hoja>
    );
  }
  if (abierto) {
    return (
      <Hoja titulo="¿Lo mandaste?" onCerrar={onCerrar}>
        <TextoSuave>Si lo mandaste, queda anotado con la fecha de hoy. Reiterar un pedido no cambia el semáforo.</TextoSuave>
        {error ? <Aviso texto={error} /> : null}
        <Botones>
          <Boton titulo="Sí, anotalo" cargando={guardando} onPress={anotar} />
          <Boton titulo="No lo mandé" variante="secundario" onPress={onCerrar} />
        </Botones>
      </Hoja>
    );
  }
  const hablado = envio?.modo === 'contar';
  const email = j.casos.clientes?.email?.trim();
  // El correo no es el medio acordado si eligieron otro, ni sirve en un caso de violencia.
  const conCorreo = alCliente ? !!email && medioDelCaso(j.casos) === 'whatsapp' && !esCasoProtegido(j.casos) : true;
  return (
    <Hoja titulo="Reiterar el pedido" onCerrar={onCerrar}>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{j.paso}</Text>
      <TextoSuave chico>{textoReiteraciones(j)}. El mensaje lo mandás vos.</TextoSuave>
      {envio?.aclaracion ? <Aviso texto={envio.aclaracion} tono="primario" /> : null}
      {hablado ? null : <Campo etiqueta="Mensaje" value={texto} onChangeText={setTexto} multiline maxLength={4000} style={{ minHeight: 170 }} />}
      {error ? <Aviso texto={error} /> : null}
      <Botones>
        {hablado ? (
          <Boton titulo="Ya se lo reiteré" cargando={guardando} onPress={anotar} />
        ) : (
          <>
            <Boton
              titulo="Abrir WhatsApp"
              icono="whatsapp"
              deshabilitado={!texto.trim()}
              onPress={() => abrir(enlaceDeWhatsApp(envio?.modo === 'whatsapp' ? envio.telefono : null, texto.trim()), 'WhatsApp')}
            />
            {conCorreo ? <Boton titulo="Abrir el correo" variante="secundario" deshabilitado={!texto.trim()} onPress={() => abrir(correo(alCliente ? (email ?? '') : ''), 'el correo')} /> : null}
            <Boton titulo="Ya lo reiteré por otro medio" variante="texto" cargando={guardando} onPress={anotar} />
          </>
        )}
      </Botones>
    </Hoja>
  );
}

// --- Qué sigue ---------------------------------------------------------------------

export type Sigue = { paso: string; estado: EstadoPaso; de: string };
const ESTADOS = opciones(NOMBRE_PASO).filter((x) => x.valor !== 'hecho');

export function CamposSigue({ valor, onCambio, opcional }: { valor: Sigue; onCambio: (v: Sigue) => void; opcional?: boolean }) {
  return (
    <>
      <Campo
        etiqueta="¿Qué sigue?"
        value={valor.paso}
        onChangeText={(paso) => onCambio({ ...valor, paso })}
        maxLength={300}
        placeholder={opcional ? 'Podés dejarlo para después' : 'Ej.: Contestar el traslado'}
      />
      <Selector etiqueta="¿En qué queda?" opciones={ESTADOS} valor={valor.estado} onCambio={(v) => v && onCambio({ ...valor, estado: v })} />
      {valor.estado === 'tercero' ? (
        <Campo etiqueta="¿A quién se espera?" value={valor.de} onChangeText={(de) => onCambio({ ...valor, de })} maxLength={120} placeholder="Ej.: El perito contador" />
      ) : null}
    </>
  );
}

function DefinirSigue({ fila: { juicio: j }, onCerrar, onListo }: Props) {
  const { error, setError, guardando, guardar } = useGuardar({ onCerrar, onListo });
  const enCurso = j.paso_estado && j.paso_estado !== 'hecho' ? j.paso_estado : null;
  const [v, setV] = useState<Sigue>({ paso: enCurso ? (j.paso ?? '') : '', estado: enCurso ?? 'hacer', de: (enCurso && j.paso_de) || '' });
  return (
    <Hoja titulo={enCurso ? 'Cambiar el próximo paso' : 'Definir qué sigue'} onCerrar={onCerrar}>
      <CamposSigue valor={v} onCambio={setV} />
      {error ? <Aviso texto={error} /> : null}
      <Botones>
        <Boton
          titulo="Guardar"
          cargando={guardando}
          onPress={() => (v.paso.trim() ? guardar(() => actualizarExpediente(j.id, pasoNuevo(v.paso, v.estado, v.de, j))) : setError('Escribí qué sigue.'))}
        />
      </Botones>
    </Hoja>
  );
}

// --- Marcar hecho --------------------------------------------------------------------

export type Impulso = 'si' | 'no' | 'despues';
export const IMPULSO: Record<Impulso, string> = { si: 'Sí, impulsa', no: 'No', despues: 'No estoy seguro' };
const TIPOS = opciones(NOMBRE_TIPO_MOVIMIENTO).filter((x) => x.valor !== 'nota');

function MarcarHecho({ fila, onCerrar, onListo }: Props) {
  const { juicio: j, proximo } = fila;
  const { error, setError, guardando, guardar } = useGuardar({ onCerrar, onListo });
  const [donde, setDonde] = useState<'gestion' | 'expediente' | null>(null);
  const [que, setQue] = useState(j.paso_estado === 'hacer' ? (j.paso ?? '').slice(0, 200) : '');
  const [tipo, setTipo] = useState<TipoMovimiento>('escrito_propio');
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  const [impulsa, setImpulsa] = useState<Impulso | null>(null);
  const [cumplido, setCumplido] = useState(false);
  const [sigue, setSigue] = useState<Sigue>({ paso: '', estado: 'hacer', de: '' });
  // Si lo que sigue falla, al reintentar no se carga dos veces el movimiento.
  const [cargado, setCargado] = useState(false);
  const iso = leerFecha(fecha);

  function confirmar() {
    if (donde === 'expediente') {
      if (!que.trim()) return setError('Escribí qué quedó en el expediente.');
      if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
      if (iso > hoyISO()) return setError('La fecha no puede ser posterior a hoy.');
      if (!impulsa) return setError('Decí si hace avanzar el juicio.');
    }
    guardar(async () => {
      if (donde === 'expediente' && iso && !cargado) {
        await agregarMovimiento({ expediente_id: j.id, fecha: iso, tipo, titulo: que.trim(), descripcion: null, impulsa: impulsa === 'despues' ? null : impulsa === 'si' });
        setCargado(true);
      }
      if (cumplido && proximo) await marcarVencimientoYCopias(proximo.id, true);
      await actualizarExpediente(j.id, sigue.paso.trim() ? pasoNuevo(sigue.paso, sigue.estado, sigue.de) : { paso_estado: 'hecho' });
    });
  }

  return (
    <Hoja titulo="Marcar hecho" onCerrar={onCerrar}>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{j.paso}</Text>
      <View role="radiogroup" aria-label="¿Qué fue?" style={{ gap: 8 }}>
        <Opcion activa={donde === 'gestion'} titulo="Una gestión fuera del expediente" detalle="Un llamado, un papel que llegó, una reunión" onPress={() => setDonde('gestion')} />
        <Opcion activa={donde === 'expediente'} titulo="Algo que quedó en el expediente" detalle="Un escrito, una providencia, una audiencia" onPress={() => setDonde('expediente')} />
      </View>
      {donde === 'gestion' ? <TextoSuave>El semáforo no cambia: una gestión fuera del expediente no impulsa el juicio.</TextoSuave> : null}
      {donde === 'expediente' ? (
        <>
          <Campo etiqueta="¿Cómo lo anotamos?" value={que} onChangeText={setQue} maxLength={200} />
          <Selector etiqueta="Tipo" opciones={TIPOS} valor={tipo} onCambio={(v) => v && setTipo(v)} />
          <Campo etiqueta="Fecha" value={fecha} onChangeText={setFecha} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
          <Selector etiqueta="¿Hace avanzar el juicio?" opciones={opciones(IMPULSO)} valor={impulsa} onCambio={(v) => v && setImpulsa(v)} />
          {impulsa && iso ? <Previa fila={fila} fecha={iso} impulsa={impulsa} /> : null}
        </>
      ) : null}
      {donde && proximo ? <Casilla marcada={cumplido} onCambio={setCumplido} texto={`Con esto también cumplí «${proximo.titulo}», que vence el ${formatoCorto(proximo.fecha)}`} /> : null}
      {donde ? <CamposSigue valor={sigue} onCambio={setSigue} opcional /> : null}
      {error ? <Aviso texto={error} /> : null}
      <Botones>
        <Boton titulo="Guardar" deshabilitado={!donde} cargando={guardando} onPress={confirmar} />
      </Botones>
    </Hoja>
  );
}

function Opcion({ activa, titulo, detalle, onPress }: { activa: boolean; titulo: string; detalle: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={activa}
      onPress={onPress}
      style={{ padding: 12, gap: 2, borderRadius: radio.chico, borderWidth: 1, borderColor: activa ? color.primario : color.bordeFuerte, backgroundColor: activa ? color.primarioSuave : color.superficie }}>
      <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{titulo}</Text>
      <TextoSuave chico>{detalle}</TextoSuave>
    </Pressable>
  );
}

/** Cómo queda el plazo si se guarda. */
export function Previa({ fila, fecha, impulsa }: { fila: FilaDeSeguimiento; fecha: string; impulsa: Impulso }) {
  const hoy = hoyISO();
  const { juicio: j, estado: antes } = fila;
  const movimientos = [...j.movimientos, { id: 'nuevo', fecha, titulo: 'Actuación', tipo: 'otro' as const, impulsa: impulsa === 'despues' ? null : impulsa === 'si' }];
  const despues = filaDe({ juicio: { ...j, movimientos }, estado: estadoDeCaducidad({ ...j, movimientos }, j.expediente_pausas, hoy) }, hoy);
  const e = despues.estado;
  const luz = LUZ[despues.s.luz];
  const igual = e?.clase !== 'corre' || (antes?.clase === 'corre' && antes.vencimiento === e.vencimiento);
  const texto =
    impulsa === 'despues'
      ? 'El plazo no cambia hasta que confirmes si hizo avanzar el juicio.'
      : igual
        ? `El semáforo no cambia. ${semaforo(antes, hoy).titulo}.`
        : `${antes?.clase === 'corre' ? `El plazo pasa del ${formatoCorto(antes.vencimiento)} al ${formatoCorto(e.vencimiento)}` : `El plazo se cumple el ${formatoCorto(e.vencimiento)}`}. ${despues.s.titulo}.`;
  return (
    <View accessibilityLiveRegion="polite" style={{ padding: 12, borderRadius: radio.chico, borderLeftWidth: 4, borderLeftColor: igual ? LUZ.gris.fuerte : luz.fuerte, backgroundColor: igual ? LUZ.gris.fondo : luz.fondo }}>
      <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{texto}</Text>
    </View>
  );
}

// --- Completar el dato -----------------------------------------------------------------

function Completar({ fila: { juicio: j }, onCerrar, onListo }: Props) {
  const { error, guardar } = useGuardar({ onCerrar, onListo });
  return (
    <Hoja titulo="Completar el dato" onCerrar={onCerrar}>
      <TextoSuave chico>{j.caratula}</TextoSuave>
      <FormProceso exp={j} onGuardar={(d) => guardar(() => actualizarExpediente(j.id, d))} />
      {error ? <Aviso texto={error} /> : null}
    </Hoja>
  );
}

export function DialogoDeJuicio({ cual, ...props }: Props & { cual: Dialogo }) {
  switch (cual) {
    case 'reiterar':
      return <Reiterar {...props} />;
    case 'hecho':
      return <MarcarHecho {...props} />;
    case 'sigue':
      return <DefinirSigue {...props} />;
    case 'completar':
      return <Completar {...props} />;
  }
}
