// El diálogo con la IA sobre el análisis o sobre un escrito. El abogado pregunta,
// corrige o cuenta un dato; la IA propone cambios de a uno, y nada cambia hasta que
// los acepta. Aceptar, descartar y deshacer no gasta créditos.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, Text, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icono } from '@/components/Icono';
import { BotonSuave, Enlace } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Campo, TextoSuave, estilos } from '@/components/ui';
import { borrarRespuesta, guardarDecisionesDelDialogo, hablarConLaIA, listarDialogo } from '@/lib/datos';
import { pedidoALaVista } from '@/lib/escritos/ajustar';
import { creditosDe, GASTOS, type Gasto } from '@/lib/saldoIA';
import type { MensajeDialogo } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';
import { confirmarGasto, refrescarSaldo } from '@/lib/useSaldoIA';

import { esAjuste } from '../../../supabase/functions/_shared/ajuste';
import { diferencia, parteQueCambia, porQueRehacer, type Cambio } from '../../../supabase/functions/_shared/dialogo';

import { Caja, Negrita, Parrafo, semaforo } from './piezas';

const LARGO_MENSAJE = 5000;
/** Lo mismo que espera el servidor antes de darlo por cortado. */
const MS_PENSANDO = 5 * 60_000;
const A_LA_VISTA = 3;

export type PuntoMarcado = { titulo: string; linea: number; citadas: string[] };

const gastoDe = (m: MensajeDialogo) =>
  creditosDe({ created_at: m.created_at, tipo: 'analisis', cantidad: 0, modelo: m.modelo, tokens_entrada: m.tokens_entrada, tokens_salida: m.tokens_salida, busquedas_web: null });
const enCreditos = (n: number) => `${Math.max(0.1, n).toLocaleString('es-AR', { maximumFractionDigits: 1 })} ${n >= 0.95 && n < 1.05 ? 'crédito' : 'créditos'}`;

/** Los mensajes de una charla. `turnos` es null si todavía no se pueden usar (falta la migración) o no cargaron. */
export function useDialogo(problemaId: string, escritoId: string | null) {
  const { datos: turnos, error, recargar } = useCarga(() => listarDialogo(problemaId, escritoId), `${problemaId}-${escritoId}`);
  const [ahora, setAhora] = useState(() => Date.now());
  const pensando = !!turnos?.some((t) => t.estado === 'pensando' && ahora - Date.parse(t.created_at) < MS_PENSANDO);
  useEffect(() => {
    if (!pensando) return;
    const t = setInterval(() => {
      setAhora(Date.now());
      recargar();
    }, 3000);
    return () => {
      clearInterval(t);
      refrescarSaldo();
    };
  }, [pensando, recargar]);
  return { turnos, error, pensando, recargar, seMando: () => setAhora(Date.now()) };
}
export type Dialogo = ReturnType<typeof useDialogo>;

const IrA = createContext<(y: number) => void>(() => {});

/** El recuadro donde se desplaza la charla: al llegar una respuesta, la deja a la vista. */
export function Desplazable({ estilo, children }: { estilo?: StyleProp<ViewStyle>; children: ReactNode }) {
  const ref = useRef<ScrollViewInstance>(null);
  const [irA] = useState(() => (y: number) => ref.current?.scrollTo({ y, animated: true }));
  return (
    <ScrollView ref={ref} style={estilo} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
      <IrA.Provider value={irA}>{children}</IrA.Provider>
    </ScrollView>
  );
}

export function Charla({
  problemaId,
  escritoId,
  dialogo,
  texto,
  punto,
  onQuitarPunto,
  lugar,
  comoQueda,
  antesDeHablar,
  onAplicar,
  onDatos,
  onVerFallo,
  rehacer,
  viejos,
  borrador,
}: {
  problemaId: string;
  escritoId: string | null;
  dialogo: Dialogo;
  /** Lo que se está corrigiendo, para medir cuánto cambia. */
  texto: string;
  punto?: PuntoMarcado | null;
  onQuitarPunto?: () => void;
  /** Qué parte cambia, para el título de cada cambio. */
  lugar?: (c: Cambio) => string | null;
  /** El cambio con las citas cortas y los datos ya puestos, igual a como va a quedar. */
  comoQueda?: (c: Cambio) => Cambio;
  /** Guarda lo corregido a mano, para que la IA lea lo mismo que está a la vista. */
  antesDeHablar?: () => Promise<void>;
  /** Hace o deshace los cambios y devuelve los que no se pudieron. */
  onAplicar: (mensaje: MensajeDialogo, indices: number[], deshacer: boolean) => Promise<number[]>;
  /** Cambió algún dato guardado del caso. */
  onDatos: () => Promise<unknown>;
  /** Abre el fallo por la parte que interesa. Devuelve false si todavía no está entre las fuentes cargadas. */
  onVerFallo?: (id: string) => boolean;
  rehacer: { boton: string; gasto: Gasto; onPress: (pedido: string) => Promise<unknown> };
  /** Los párrafos que quedaron con el dato anterior después del último mensaje. */
  viejos?: { dato: string; parrafo: string }[];
  /** El mensaje sin mandar, si lo maneja quien la muestra. */
  borrador?: { texto: string; cambiar: (t: string) => void; onEnviado: () => Promise<unknown> };
}) {
  const { turnos, pensando, recargar, seMando } = dialogo;
  const [propio, setPropio] = useState('');
  const pedido = borrador?.texto ?? propio;
  const setPedido = borrador?.cambiar ?? setPropio;
  const [enviando, setEnviando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [todos, setTodos] = useState(false);
  const irA = useContext(IrA);
  const lugares = useRef<Record<string, number>>({});
  const ultimoTurno = turnos?.[turnos.length - 1];
  const novedad = ultimoTurno ? `${ultimoTurno.id}-${ultimoTurno.estado}` : '';
  useEffect(() => {
    if (!novedad) return;
    // Recién después de dibujarse se sabe dónde quedó.
    const t = setTimeout(() => irA(lugares.current[novedad.slice(0, 36)] ?? 0), 150);
    return () => clearTimeout(t);
  }, [novedad, irA]);
  // Lo que encontró en la Biblioteca se suma al caso: se vuelve a leer cuando termina.
  const estabaPensando = useRef(false);
  const estado = ultimoTurno?.estado;
  useEffect(() => {
    if (estado === 'pensando') estabaPensando.current = true;
    else if (estado === 'listo' && estabaPensando.current) {
      estabaPensando.current = false;
      onDatos().catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);
  if (!turnos) return null;

  async function hacer(f: () => Promise<unknown>) {
    setError(null);
    setOcupado(true);
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  async function enviar() {
    const mensaje = pedido.trim();
    if (!mensaje || !(await confirmarGasto(GASTOS.dialogo))) return;
    setEnviando(true);
    await hacer(async () => {
      await antesDeHablar?.();
      await hablarConLaIA({ problemaId, escritoId, pedido: mensaje, punto });
      // Antes de vaciarlo: quien lo maneja sabe qué puntos llevaba.
      await borrador?.onEnviado();
      setPedido('');
      seMando();
      await recargar();
    });
    setEnviando(false);
  }

  const aplicar = (m: MensajeDialogo, indices: number[], deshacer = false) =>
    hacer(async () => {
      // Aunque se corte por la mitad, se muestra lo que ya se hizo.
      const sinLugar = await onAplicar(m, indices, deshacer).finally(recargar);
      if (sinLugar.length) throw new Error(sinLugar.length === 1 ? 'Uno no se pudo cambiar: esa parte ya no está como cuando se propuso. Volvé a pedirlo.' : `${sinLugar.length} no se pudieron cambiar: esas partes ya no están como cuando se propusieron. Volvé a pedirlos.`);
    });
  const descartar = (m: MensajeDialogo, indices: number[]) =>
    hacer(async () => {
      await guardarDecisionesDelDialogo(m.id, { ...m.decisiones, ...Object.fromEntries(indices.map((i) => [String(i), 'descartado' as const])) });
      await recargar();
    });
  const reconsiderar = (m: MensajeDialogo, i: number) =>
    hacer(async () => {
      const { [String(i)]: _, ...decisiones } = m.decisiones;
      await guardarDecisionesDelDialogo(m.id, decisiones);
      await recargar();
    });

  const gastado = turnos.reduce((n, t) => n + gastoDe(t), 0);
  const visibles = todos ? turnos : turnos.slice(-A_LA_VISTA);
  const ultimo = ultimoTurno;
  const porque = ultimo?.estado === 'listo' && ultimo.alcance ? porQueRehacer({ alcance: ultimo.alcance, parte: parteQueCambia(texto, ultimo.cambios), gastado, rehacer: rehacer.gasto.creditos }) : null;

  return (
    <View style={{ gap: 14 }}>
      {turnos.length === 0 ? (
        <TextoSuave>Preguntale, corregila o contale algo que no tuvo en cuenta. Te propone los cambios y vos decidís cada uno. Lo demás queda como está.</TextoSuave>
      ) : null}
      {turnos.length > A_LA_VISTA ? <BotonSuave texto={todos ? 'Ver solo los últimos' : `Ver los ${turnos.length - A_LA_VISTA} mensajes anteriores`} onPress={() => setTodos(!todos)} /> : null}

      {visibles.map((m) => (
        <View key={m.id} onLayout={(e) => (lugares.current[m.id] = e.nativeEvent.layout.y)}>
          <Turno
            m={m}
            cortado={m.estado === 'pensando' && !pensando}
            ocupado={ocupado}
            lugar={lugar}
            comoQueda={comoQueda}
            onVerFallo={(f) => {
              if (!onVerFallo?.(f.id) && f.url) Linking.openURL(f.url).catch(() => setError('No se pudo abrir el fallo.'));
            }}
            onAceptar={(indices) => aplicar(m, indices)}
            onDeshacer={(i) => aplicar(m, [i], true)}
            onDescartar={(indices) => descartar(m, indices)}
            onReconsiderar={(i) => reconsiderar(m, i)}
            onRepetir={() => setPedido(m.pedido)}
            onOlvidar={() =>
              hacer(async () => {
                // Alguno pudo borrarse antes desde las respuestas del caso.
                await Promise.allSettled(m.respuestas_ids.map(borrarRespuesta));
                await onDatos();
              })
            }
          />
        </View>
      ))}

      {viejos?.length ? (
        <View style={{ gap: 8, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo }}>
          <Parrafo tinta={semaforo.amarillo.texto}>
            <Negrita>{viejos.length === 1 ? 'Queda 1 párrafo con el dato anterior.' : `Quedan ${viejos.length} párrafos con el dato anterior.`}</Negrita> Lo buscó la app, sin gastar.
          </Parrafo>
          {viejos.slice(0, 4).map((v) => (
            <Parrafo key={v.parrafo} tinta={semaforo.amarillo.texto}>
              <Negrita>{v.dato}</Negrita> en «{v.parrafo.length > 110 ? `${v.parrafo.slice(0, 110)}…` : v.parrafo}»
            </Parrafo>
          ))}
          <View style={{ flexDirection: 'row' }}>
            <Boton
              titulo="Pedirle que los revise"
              variante="secundario"
              chico
              onPress={() => setPedido(`Fijate si estos párrafos hay que cambiarlos por lo mismo:\n${viejos.map((v) => `- «${v.parrafo.slice(0, 160)}»`).join('\n')}`.slice(0, LARGO_MENSAJE))}
            />
          </View>
        </View>
      ) : null}

      {porque ? (
        <View style={{ gap: 8, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo }}>
          <Parrafo tinta={semaforo.amarillo.texto}>
            <Negrita>Conviene hacerlo de nuevo. </Negrita>
            {porque}
            {` Gasta unos ${enCreditos(rehacer.gasto.creditos)}.`} Lo que contaste ya está guardado en el caso y lo va a tener en cuenta.
          </Parrafo>
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo={rehacer.boton} variante="secundario" chico cargando={ocupado} onPress={() => hacer(() => rehacer.onPress(ultimo?.pedido ?? ''))} />
          </View>
        </View>
      ) : null}

      {error ? <Aviso texto={error} /> : null}

      <View style={{ gap: 10 }}>
        {punto ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: radio.chico, backgroundColor: color.primarioSuave, borderWidth: 1, borderColor: color.primarioBorde }}>
            <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, color: color.primario }}>
              Solo sobre: <Text style={{ fontWeight: '700' }}>{punto.titulo}</Text>
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Hablar de todo el escrito" onPress={onQuitarPunto} hitSlop={10}>
              <Icono nombre="cerrar" tam={18} tinta={color.primario} />
            </Pressable>
          </View>
        ) : null}
        <Campo
          etiqueta={turnos.length ? 'Seguí la charla' : '¿Qué no te cierra, o qué falta?'}
          value={pedido}
          onChangeText={setPedido}
          multiline
          maxLength={LARGO_MENSAJE}
          editable={!enviando}
          placeholder={escritoId ? 'Por ejemplo: sumá fallos de la provincia que nos apoyen, y fijate si hay alguno en contra.' : 'Por ejemplo: el riesgo del plazo no va, porque la cédula llegó el 15.'}
          ayuda={`Si tenés varias cosas, mandalas juntas: gasta menos.${
            punto ? ' Cada mensaje sobre un solo punto gasta cerca de 0,6 créditos.' : ` El primer mensaje gasta cerca de ${escritoId ? '1,1' : '0,7'} créditos, y los que mandes enseguida, bastante menos.`
          } Si le pedís fallos, suma cerca de 0,3.`}
        />
        <View style={[estilos.fila, { alignItems: 'center', justifyContent: 'space-between' }]}>
          <Boton titulo="Enviar" chico cargando={enviando || pensando} deshabilitado={!pedido.trim()} onPress={enviar} />
          {gastado > 0 ? <TextoSuave chico>Esta charla gastó {enCreditos(gastado)}.</TextoSuave> : null}
        </View>
      </View>
    </View>
  );
}

function Turno({
  m,
  cortado,
  ocupado,
  lugar,
  comoQueda,
  onVerFallo,
  onAceptar,
  onDeshacer,
  onDescartar,
  onReconsiderar,
  onRepetir,
  onOlvidar,
}: {
  m: MensajeDialogo;
  cortado: boolean;
  ocupado: boolean;
  lugar?: (c: Cambio) => string | null;
  comoQueda?: (c: Cambio) => Cambio;
  onVerFallo: (f: MensajeDialogo['fallos'][number]) => void;
  onAceptar: (indices: number[]) => void;
  onDeshacer: (indice: number) => void;
  onDescartar: (indices: number[]) => void;
  onReconsiderar: (indice: number) => void;
  onRepetir: () => void;
  onOlvidar: () => Promise<void>;
}) {
  const [olvidado, setOlvidado] = useState(false);
  const pendientes = m.cambios.flatMap((_, i) => (m.decisiones[String(i)] ? [] : [i]));
  const todosJuntos =
    pendientes.length > 1 ? (
      <View style={estilos.fila}>
        <Boton titulo={pendientes.length === m.cambios.length ? `Aceptar los ${pendientes.length}` : `Aceptar los ${pendientes.length} que faltan`} chico deshabilitado={ocupado} onPress={() => onAceptar(pendientes)} />
        <Boton titulo="Descartar todos" variante="suave" chico deshabilitado={ocupado} onPress={() => onDescartar(pendientes)} />
      </View>
    ) : null;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ alignSelf: 'flex-end', maxWidth: '92%', padding: 12, borderRadius: radio.medio, borderBottomRightRadius: 4, backgroundColor: color.primarioSuave, gap: 2 }}>
        {m.punto ? <Text style={{ fontSize: 13, lineHeight: 18, color: color.primario }}>Sobre: {m.punto}</Text> : null}
        <Parrafo>{pedidoALaVista(m.pedido)}</Parrafo>
      </View>

      {m.estado === 'pensando' && !cortado ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.primario} />
          <TextoSuave>Lo está revisando. Tarda menos de un minuto, o algo más si busca en la Biblioteca.</TextoSuave>
        </View>
      ) : null}
      {m.estado === 'error' || cortado ? (
        <View style={{ gap: 6 }}>
          <Aviso texto={m.error ?? 'Se cortó antes de contestar.'} />
          <BotonSuave texto="Volver a escribirlo" onPress={onRepetir} />
        </View>
      ) : null}
      {m.respuesta && m.estado === 'listo' ? <Parrafo>{m.respuesta}</Parrafo> : null}
      {m.contradicciones.length > 0 ? (
        <View style={{ gap: 4, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo }}>
          <Parrafo tinta={semaforo.amarillo.texto}>
            <Negrita>{esAjuste(m.pedido) ? 'Para aclarar antes de firmar' : 'No coincide con el caso'}</Negrita>
          </Parrafo>
          {m.contradicciones.map((x) => (
            <Parrafo key={x} tinta={semaforo.amarillo.texto}>
              {x}
            </Parrafo>
          ))}
        </View>
      ) : null}

      {m.fallos.length > 0 ? (
        <View style={{ gap: 12, padding: 12, borderRadius: radio.chico, backgroundColor: color.superficieSuave, borderWidth: 1, borderColor: color.borde }}>
          <Parrafo>
            <Negrita>{m.fallos.length === 1 ? 'Encontró 1 fallo en la Biblioteca' : `Encontró ${m.fallos.length} fallos en la Biblioteca`}</Negrita>
          </Parrafo>
          {[...m.fallos].sort((a, b) => a.lado.localeCompare(b.lado)).map((f) => (
            <View key={f.id} style={{ gap: 2 }}>
              <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '700', color: f.lado === 'en_contra' ? color.peligro : color.ok }}>{f.lado === 'en_contra' ? 'En contra' : 'A favor'}</Text>
              <Enlace texto={f.cita} onPress={() => onVerFallo(f)} />
              <TextoSuave>{f.por_que}</TextoSuave>
            </View>
          ))}
        </View>
      ) : null}

      {/* Con muchos, abajo de todo no se encuentra. */}
      {pendientes.length > A_LA_VISTA ? todosJuntos : null}
      {m.cambios.map((c, i) => (
        <CambioPropuesto
          key={i}
          c={m.decisiones[String(i)] ? c : (comoQueda?.(c) ?? c)}
          numero={i + 1}
          titulo={lugar?.(c) ?? null}
          decision={m.decisiones[String(i)]}
          ocupado={ocupado}
          onAceptar={() => onAceptar([i])}
          onDescartar={() => onDescartar([i])}
          onVolver={() => (m.decisiones[String(i)] === 'aceptado' ? onDeshacer(i) : onReconsiderar(i))}
        />
      ))}
      {todosJuntos}

      {m.respuestas_ids.length > 0 && !olvidado ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6 }}>
          <TextoSuave chico>{m.respuestas_ids.length === 1 ? 'El dato que contaste quedó guardado en el caso.' : `Los ${m.respuestas_ids.length} datos que contaste quedaron guardados en el caso.`}</TextoSuave>
          <BotonSuave
            texto={m.respuestas_ids.length === 1 ? 'No guardarlo' : 'No guardarlos'}
            onPress={async () => {
              await onOlvidar();
              setOlvidado(true);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

export const TITULO_DE: Record<Cambio['accion'], string> = { reemplazar: 'Cambia', insertar_despues: 'Agrega', borrar: 'Saca' };

function CambioPropuesto({
  c,
  numero,
  titulo,
  decision,
  ocupado,
  onAceptar,
  onDescartar,
  onVolver,
}: {
  c: Cambio;
  numero: number;
  titulo: string | null;
  decision?: 'aceptado' | 'descartado';
  ocupado: boolean;
  onAceptar: () => void;
  onDescartar: () => void;
  onVolver: () => void;
}) {
  const cual = `cambio ${numero}: ${c.motivo}`;
  if (decision) {
    const si = decision === 'aceptado';
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: si ? color.okBorde : color.borde, backgroundColor: si ? color.okFondo : color.superficieSuave }}>
        <Icono nombre={si ? 'bien' : 'cerrar'} tam={16} tinta={si ? color.okFuerte : color.textoAyuda} />
        <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, paddingVertical: 8, color: si ? color.ok : color.textoSuave }}>
          <Text style={{ fontWeight: '700' }}>{si ? 'Aceptado' : 'Descartado'}. </Text>
          {c.motivo}
        </Text>
        <Boton titulo="Deshacer" accesible={`Deshacer el ${cual}`} variante="suave" chico deshabilitado={ocupado} onPress={onVolver} />
      </View>
    );
  }
  return (
    <View style={{ gap: 8, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: color.bordeFuerte }}>
      <Text style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave }}>
        <Text style={{ fontWeight: '700', color: color.texto }}>{(titulo ?? TITULO_DE[c.accion]).replace(/\.$/, '')}: </Text>
        {c.motivo}
      </Text>
      <Diferencia c={c} />
      <View style={estilos.fila}>
        <Boton titulo="Aceptar" accesible={`Aceptar el ${cual}`} variante="secundario" chico deshabilitado={ocupado} onPress={onAceptar} />
        <Boton titulo="Descartar" accesible={`Descartar el ${cual}`} variante="suave" chico deshabilitado={ocupado} onPress={onDescartar} />
      </View>
    </View>
  );
}

const IGUALES_A_LA_VISTA = 12;

/** Lo que sale tachado y lo que entra marcado; lo que sigue igual, recortado si es largo. */
export function Diferencia({ c }: { c: Cambio }) {
  const tramos = c.accion === 'reemplazar' ? diferencia(c.antes, c.texto) : [c.accion === 'borrar' ? ({ que: 'sale', texto: c.antes } as const) : ({ que: 'entra', texto: c.texto } as const)];
  return (
    <Text selectable style={{ fontSize: 15, lineHeight: 23, color: color.texto }}>
      {tramos.map((t, i): ReactNode => {
        if (t.que === 'sale')
          return (
            <Text key={i} accessibilityLabel={`Sale: ${t.texto}`} style={{ backgroundColor: color.peligroSuave, color: color.peligro, textDecorationLine: 'line-through' }}>
              {t.texto}{' '}
            </Text>
          );
        if (t.que === 'entra')
          return (
            <Text key={i} accessibilityLabel={`Entra: ${t.texto}`} style={{ backgroundColor: color.okSuave, color: color.ok }}>
              {t.texto}{' '}
            </Text>
          );
        const palabras = t.texto.split(' ');
        if (palabras.length <= IGUALES_A_LA_VISTA * 2) return `${t.texto} `;
        const comienzo = i === 0 ? '' : `${palabras.slice(0, IGUALES_A_LA_VISTA).join(' ')} `;
        const final = i === tramos.length - 1 ? '' : `${palabras.slice(-IGUALES_A_LA_VISTA).join(' ')} `;
        return `${comienzo}… ${final}`;
      })}
    </Text>
  );
}

/** En el celular la charla va en su propia hoja: al costado no entra, y abajo de todo no se encuentra. */
export function HojaDeCharla({ titulo, abierta, onCerrar, children }: { titulo: string; abierta: boolean; onCerrar: () => void; children: ReactNode }) {
  return (
    <Modal visible={abierta} animationType="slide" presentationStyle="fullScreen" onRequestClose={onCerrar}>
      <SafeAreaView style={{ flex: 1, backgroundColor: color.superficie }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: color.borde }}>
          <Text accessibilityRole="header" style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>
            Hablar con la IA
          </Text>
          <Boton titulo={titulo} variante="secundario" chico onPress={onCerrar} />
        </View>
        <Desplazable estilo={{ flex: 1 }}>{children}</Desplazable>
      </SafeAreaView>
    </Modal>
  );
}

/** La entrada a la charla en el celular. */
export function AbrirCharla({ dialogo, onPress }: { dialogo: Dialogo; onPress: () => void }) {
  const ultimo = dialogo.turnos?.[dialogo.turnos.length - 1];
  const porDecidir = ultimo?.cambios.filter((_, i) => !ultimo.decisiones[String(i)]).length ?? 0;
  return (
    <Caja titulo="¿Algo no te cierra?" detalle="Preguntale a la IA, corregila o contale un dato. Cambia solo eso.">
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo={dialogo.pensando ? 'La IA está contestando…' : porDecidir ? `Ver ${porDecidir === 1 ? 'el cambio que propuso' : `los ${porDecidir} cambios que propuso`}` : 'Hablar con la IA'} icono="mensaje" variante="secundario" onPress={onPress} />
      </View>
    </Caja>
  );
}
