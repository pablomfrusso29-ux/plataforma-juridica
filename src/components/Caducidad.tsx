// Caducidad de instancia: el control en la ficha del expediente y las alertas en el caso y en Hoy.
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import {
  actualizarExpediente,
  agregarPausa,
  borrarPausa,
  estadoDeCaducidad,
  marcarImpulso,
  terminarPausa,
  type JuicioConCaducidad,
  type JuicioEnTramite,
} from '@/lib/datos';
import { diasEntre, formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import {
  alertaDeCaducidad,
  AVISO_SUSPENSION,
  fuenteDePausa,
  NOMBRE_INSTANCIA,
  NOMBRE_PAUSA,
  NOMBRE_TIPO_PROCESO,
  procesoParaCaducidad,
  promotor,
  siFueraEjecucion,
  textosDeCaducidad,
  topeDePrueba,
  type Alerta,
  type Corre,
  type EstadoCaducidad,
  type Fuente,
  type Instancia,
  type JurisdiccionConPlazos,
  type MotivoPausa,
  type Promotor,
  type TipoProceso,
} from '@/lib/plazos';
import { opciones, type Expediente, type Movimiento, type PausaExpediente } from '@/lib/tipos';

import { Icono } from './Icono';
import { PreguntaImpulso } from './Movimientos';
import { BotonSuave, Desplegable, Enlace, Item, Seccion } from './secciones';
import { color, radio } from './tema';
import { Aviso, Boton, BotonBorrar, Campo, Etiqueta, Fila, Lista, Selector, Subtitulo, Tarjeta, TextoSuave, useEscritorio } from './ui';

type Accion = (f: () => Promise<unknown>) => Promise<void>;
type ModeloCaducidad = 'impulsa-proceso' | 'pide-caducidad';

// --- Ficha del expediente ------------------------------------------------------

export function SeccionCaducidad({
  expediente: exp,
  jurisdiccion,
  movimientos,
  pausas,
  accion,
  irAlEscrito,
}: {
  expediente: Expediente;
  jurisdiccion: JurisdiccionConPlazos;
  movimientos: Movimiento[];
  pausas: PausaExpediente[];
  accion: Accion;
  irAlEscrito: (modelo: ModeloCaducidad) => void;
}) {
  const [editando, setEditando] = useState(false);
  const hoy = hoyISO();
  const estado = estadoDeCaducidad({ ...exp, movimientos }, pausas, hoy);
  if (!estado) return null;
  const alerta = alertaDeCaducidad(estado, hoy);
  const faltaElegir = estado.clase === 'falta' && estado.que !== 'inicio';
  const proceso = procesoParaCaducidad(exp);
  const ejecucion = siFueraEjecucion({ ...exp, jurisdiccion, movimientos, pausas }, estado);
  const sinConfirmar = estado.clase === 'corre' || estado.clase === 'falta' ? estado.sinConfirmar : [];

  return (
    <Seccion
      sobre="Régimen procesal"
      titulo="Caducidad por inactividad"
      urgente={alerta?.urgente}
      accion={editando || faltaElegir ? null : <Boton titulo="Cambiar" accesible="Cambiar los datos del proceso" variante="suave" chico onPress={() => setEditando(true)} />}>
      {editando || faltaElegir ? (
        <FormProceso
          exp={exp}
          onCancelar={faltaElegir ? undefined : () => setEditando(false)}
          onGuardar={async (d) => {
            await accion(() => actualizarExpediente(exp.id, d));
            setEditando(false);
          }}
        />
      ) : (
        <>
          <Estado estado={estado} alerta={alerta} hoy={hoy} jurisdiccion={jurisdiccion} />
          {ejecucion ? (
            <PreguntaEjecucion {...ejecucion} onConfirmar={() => accion(() => actualizarExpediente(exp.id, { ejecucion_sentencia: true }))} />
          ) : null}
          {exp.ejecucion_sentencia ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <TextoSuave chico>Confirmaste que es una ejecución de sentencia.</TextoSuave>
              <Boton
                titulo="Deshacer"
                accesible="Deshacer: no es una ejecución de sentencia"
                variante="suave"
                chico
                onPress={() => accion(() => actualizarExpediente(exp.id, { ejecucion_sentencia: false }))}
              />
            </View>
          ) : null}
          {sinConfirmar.map((m) => (
            <Item key={m.id}>
              <Text style={{ fontSize: 14, fontWeight: '500', color: color.texto }}>{m.titulo}</Text>
              <TextoSuave chico>{formatoCorto(m.fecha)}</TextoSuave>
              <PreguntaImpulso onElegir={(v) => accion(() => marcarImpulso(m.id, v))} />
            </Item>
          ))}
          {sinConfirmar.length > 0 ? (
            <TextoSuave chico>
              Cuentan las peticiones de las partes y las actuaciones del juez o del secretario que hacen avanzar el proceso.
            </TextoSuave>
          ) : null}
          {estado.clase === 'corre' ? <Escritos estado={estado} hoy={hoy} irAlEscrito={irAlEscrito} /> : null}
          {estado.clase !== 'confirmar' && !exp.ejecucion_sentencia ? <PruebaAdmitida exp={exp} jurisdiccion={jurisdiccion} accion={accion} /> : null}
          {estado.clase !== 'no_corre' && estado.clase !== 'confirmar' ? <Pausas exp={exp} jurisdiccion={jurisdiccion} pausas={pausas} accion={accion} /> : null}
          <View style={{ borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 6 }}>
            <TextoSuave chico>
              {[
                proceso && NOMBRE_TIPO_PROCESO[proceso],
                exp.instancia !== 'primera' && NOMBRE_INSTANCIA[exp.instancia],
                estado.clase !== 'no_corre' && (promotor(exp) === 'cliente' ? 'Lo impulsa tu cliente' : 'Lo impulsa la otra parte'),
              ]
                .filter(Boolean)
                .join(' · ')}
            </TextoSuave>
          </View>
        </>
      )}
    </Seccion>
  );
}

/** Algunos tribunales caratulan «ejecutivo» lo que es una ejecución de sentencia: lo confirma el abogado. */
function PreguntaEjecucion({ motivo, fuente, onConfirmar }: { motivo: string; fuente: Fuente; onConfirmar: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <Item>
      <Text style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>¿Es ejecución de sentencia?</Text>
      <TextoSuave chico>Confirmalo aunque la carátula diga otra cosa. {motivo}</TextoSuave>
      <Norma fuente={fuente} />
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Sí, confirmar"
          accesible="Sí, confirmar que es una ejecución de sentencia"
          variante="secundario"
          chico
          cargando={ocupado}
          onPress={async () => {
            setOcupado(true);
            try {
              await onConfirmar();
            } finally {
              setOcupado(false);
            }
          }}
        />
      </View>
    </Item>
  );
}

function Estado({ estado, alerta, hoy, jurisdiccion }: { estado: EstadoCaducidad; alerta: Alerta | null; hoy: string; jurisdiccion: JurisdiccionConPlazos }) {
  if (estado.clase === 'confirmar') {
    return (
      <>
        <Etiqueta texto="A confirmar" />
        <TextoSuave>{estado.motivo}</TextoSuave>
        <TextoSuave chico>Hasta entonces la app no controla la caducidad de este juicio: llevala vos.</TextoSuave>
        {estado.fuente ? <Norma fuente={estado.fuente} /> : null}
      </>
    );
  }
  if (estado.clase === 'no_corre') {
    return (
      <>
        <SinRiesgo titulo="Sin riesgo de caducidad" detalle={estado.motivo} />
        <Norma fuente={estado.fuente} />
      </>
    );
  }
  if (estado.clase === 'en_pausa') {
    const fuente = fuenteDePausa(estado.pausa.motivo, jurisdiccion);
    return (
      <>
        <Etiqueta texto="En pausa" />
        <TextoSuave>
          {NOMBRE_PAUSA[estado.pausa.motivo]} desde el {formatoCorto(estado.pausa.desde)}. Mientras tanto no corre el plazo.
        </TextoSuave>
        {fuente ? <Norma fuente={fuente} /> : null}
      </>
    );
  }
  if (estado.clase === 'falta') {
    return (
      <TextoSuave>
        {estado.sinConfirmar.length > 0
          ? 'Para empezar a contar, confirmá qué movimiento impulsó el proceso.'
          : 'Para empezar a contar, cargá en el historial el último movimiento que impulsó el proceso.'}
      </TextoSuave>
    );
  }

  const textos = textosDeCaducidad(estado);
  const { ferias, pausas } = estado.descontados;
  const descuento = [
    ferias > 0 && `${ferias} ${ferias === 1 ? 'día' : 'días'} de feria`,
    pausas > 0 && `${pausas} ${pausas === 1 ? 'día' : 'días'} en pausa`,
  ].filter(Boolean);
  return (
    <>
      {alerta ? (
        <>
          <Etiqueta texto={alerta.cuando} tono={alerta.urgente ? 'urgente' : 'neutro'} />
          <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>{alerta.titulo}</Text>
          <TextoSuave>{alerta.detalle}</TextoSuave>
        </>
      ) : estado.lado === 'impulsar' ? (
        <SinRiesgo titulo={`Quedan ${diasEntre(hoy, estado.ultimoHabil)} días para impulsarlo`} />
      ) : (
        <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>Podés pedirla desde el {formatoCorto(estado.pedirDesde)}</Text>
      )}
      <TextoSuave chico>
        {estado.vencida ? 'El plazo se cumplió el ' : 'El plazo se cumple el '}
        {formatoCorto(estado.vencimiento)}: {estado.plazo} desde {estado.desde.titulo ? `«${estado.desde.titulo}»` : 'la demanda'} (
        {formatoCorto(estado.desde.fecha)}){descuento.length ? `, sin contar ${descuento.join(' ni ')}` : ''}.
      </TextoSuave>
      <Norma fuente={estado.fuente} />
      {jurisdiccion === 'tdf' ? null : <TextoSuave chico>{textos.feria}</TextoSuave>}
      {textos.prescripcion ? (
        <TextoSuave chico>Si la acción prescribe antes, vale ese plazo más corto ({textos.prescripcion}).</TextoSuave>
      ) : null}
      {estado.lado === 'impulsar' && estado.vencida ? <TextoSuave chico>{textos.declaracion}</TextoSuave> : null}
      {estado.notas.map((n) => (
        <TextoSuave key={n} chico>
          {n}
        </TextoSuave>
      ))}
      {estado.avisos.map((a) => (
        <Aviso key={a} texto={a} tono="primario" />
      ))}
    </>
  );
}

function SinRiesgo({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <View style={{ gap: 2, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: color.okBorde, backgroundColor: color.okFondo }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icono nombre="bien" tam={18} tinta={color.okFuerte} />
        <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.ok }}>{titulo}</Text>
      </View>
      {detalle ? <Text style={{ fontSize: 14, lineHeight: 20, color: color.ok }}>{detalle}</Text> : null}
    </View>
  );
}

function Norma({ fuente }: { fuente: Fuente }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(fuente.url)}>
      <Text style={{ fontSize: 13, color: color.primario, textDecorationLine: 'underline' }}>{fuente.norma}</Text>
    </Pressable>
  );
}

function Escritos({ estado, hoy, irAlEscrito }: { estado: Corre; hoy: string; irAlEscrito: (m: ModeloCaducidad) => void }) {
  if (estado.lado === 'impulsar') {
    return (
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Armar el escrito de impulso" chico onPress={() => irAlEscrito('impulsa-proceso')} />
      </View>
    );
  }
  // Con una actuación tardía de la otra parte, todavía se puede pedir si no se la consintió.
  if (hoy < estado.pedirDesde && !estado.anterior) return null;
  return (
    <View style={{ gap: 6 }}>
      {hoy < estado.pedirDesde && estado.anterior ? (
        <TextoSuave chico>
          El plazo anterior se había cumplido el {formatoCorto(estado.anterior.vencimiento)} y la actuación siguiente es del{' '}
          {formatoCorto(estado.anterior.actuacion)}. {textosDeCaducidad(estado).tardia}
        </TextoSuave>
      ) : null}
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Armar el pedido de caducidad" chico onPress={() => irAlEscrito('pide-caducidad')} />
      </View>
    </View>
  );
}

const PROMOTORES: Record<Promotor, string> = { cliente: 'Mi cliente', contraria: 'La otra parte' };

export function FormProceso({
  exp,
  onGuardar,
  onCancelar,
}: {
  exp: Pick<Expediente, 'tipo_proceso' | 'ejecucion_sentencia' | 'instancia' | 'promovio' | 'rol_cliente'>;
  onGuardar: (d: { tipo_proceso: TipoProceso | null; ejecucion_sentencia?: boolean; instancia: Instancia; promovio: Promotor }) => Promise<void>;
  onCancelar?: () => void;
}) {
  const [tipo, setTipo] = useState<TipoProceso | null>(procesoParaCaducidad(exp));
  const [instancia, setInstancia] = useState<Instancia>(exp.instancia);
  const [promovio, setPromovio] = useState<Promotor | null>(promotor(exp));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      {exp.tipo_proceso ? null : (
        <TextoSuave>Con estos datos la app te avisa antes de que caduque, o cuando ya podés pedir la caducidad.</TextoSuave>
      )}
      <Selector etiqueta="¿Qué proceso es?" opciones={opciones(NOMBRE_TIPO_PROCESO)} valor={tipo} onCambio={(v) => v && setTipo(v)} />
      <Selector
        etiqueta="¿Qué se está tramitando?"
        opciones={opciones(NOMBRE_INSTANCIA)}
        valor={instancia}
        onCambio={(v) => {
          if (!v || v === instancia) return;
          setInstancia(v);
          // Quién apeló o promovió el incidente no surge de quién demandó.
          setPromovio(promotor({ ...exp, promovio: null, instancia: v }));
        }}
      />
      <Selector
        etiqueta={instancia === 'primera' ? '¿Quién inició el juicio?' : instancia === 'recurso' ? '¿Quién recurrió?' : '¿Quién promovió el incidente?'}
        opciones={opciones(PROMOTORES)}
        valor={promovio}
        onCambio={(v) => v && setPromovio(v)}
      />
      {error ? <Aviso texto={error} /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Boton
          titulo="Guardar"
          chico
          cargando={guardando}
          onPress={async () => {
            if (!tipo) return setError('Elegí qué proceso es.');
            if (!promovio) return setError('Elegí quién lo inició.');
            setError(null);
            setGuardando(true);
            // Con la ejecución confirmada se conserva el tipo original, por si se deshace; otro tipo la deja sin efecto.
            const sigue = exp.ejecucion_sentencia && tipo === 'ejecucion_sentencia';
            await onGuardar({
              tipo_proceso: sigue ? exp.tipo_proceso : tipo,
              ...(exp.ejecucion_sentencia && !sigue ? { ejecucion_sentencia: false } : {}),
              instancia,
              promovio,
            });
            setGuardando(false);
          }}
        />
        {onCancelar ? <Boton titulo="Cancelar" variante="suave" chico onPress={onCancelar} /> : null}
      </View>
    </View>
  );
}

/** En Mendoza la primera instancia deja de caducar cuando se admite la prueba. */
function PruebaAdmitida({ exp, jurisdiccion, accion }: { exp: Expediente; jurisdiccion: JurisdiccionConPlazos; accion: Accion }) {
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  const [error, setError] = useState<string | null>(null);
  if (!exp.tipo_proceso || !topeDePrueba(jurisdiccion, exp.tipo_proceso, exp.instancia)) return null;
  if (exp.prueba_admitida_el) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <TextoSuave chico>Prueba admitida o puro derecho: {formatoCorto(exp.prueba_admitida_el)}.</TextoSuave>
        <Boton titulo="Quitar la fecha" variante="suave" chico onPress={() => accion(() => actualizarExpediente(exp.id, { prueba_admitida_el: null }))} />
      </View>
    );
  }
  return (
    <Desplegable titulo="Ya se admitió la prueba o se declaró de puro derecho">
      {(cerrar) => (
        <>
          <CampoFecha etiqueta="¿Qué día?" valor={fecha} onCambio={setFecha} />
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              onPress={() => {
                const iso = leerFecha(fecha);
                if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
                if (iso > hoyISO()) return setError('La fecha no puede ser posterior a hoy.');
                accion(() => actualizarExpediente(exp.id, { prueba_admitida_el: iso }));
              }}
            />
            <Boton titulo="Cancelar" variante="suave" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}

function Pausas({ exp, jurisdiccion, pausas, accion }: { exp: Expediente; jurisdiccion: JurisdiccionConPlazos; pausas: PausaExpediente[]; accion: Accion }) {
  return (
    <>
      {pausas.map((p) => (
        <Item key={p.id}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <View style={{ flexGrow: 1, flexBasis: 200, gap: 2 }}>
              <Text style={{ fontSize: 14, color: color.texto }}>{NOMBRE_PAUSA[p.motivo]}</Text>
              <TextoSuave chico>
                Desde el {formatoCorto(p.desde)}
                {p.hasta ? ` hasta el ${formatoCorto(p.hasta)}` : ', sigue en pausa'}
              </TextoSuave>
            </View>
            <BotonBorrar onConfirmar={() => accion(() => borrarPausa(p.id))} />
          </View>
          {p.hasta ? null : <Reanudar pausa={p} accion={accion} />}
        </Item>
      ))}
      <FormPausa jurisdiccion={jurisdiccion} onAgregar={(p) => accion(() => agregarPausa({ expediente_id: exp.id, ...p }))} />
    </>
  );
}

function Reanudar({ pausa, accion }: { pausa: PausaExpediente; accion: Accion }) {
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  const [error, setError] = useState<string | null>(null);
  return (
    <Desplegable titulo="Se reanudó">
      {(cerrar) => (
        <>
          <CampoFecha etiqueta="¿Qué día se reanudó?" valor={fecha} onCambio={setFecha} />
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              onPress={() => {
                const iso = leerFecha(fecha);
                if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
                if (iso < pausa.desde) return setError('Es anterior al comienzo de la pausa.');
                accion(() => terminarPausa(pausa.id, iso));
              }}
            />
            <Boton titulo="Cancelar" variante="suave" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}

function FormPausa({ jurisdiccion, onAgregar }: { jurisdiccion: JurisdiccionConPlazos; onAgregar: (p: { motivo: MotivoPausa; desde: string; hasta: string | null }) => Promise<void> }) {
  const [motivo, setMotivo] = useState<MotivoPausa | null>(null);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Agregar un tiempo que no se cuenta">
      {(cerrar) => (
        <>
          <Selector etiqueta="¿Por qué?" opciones={opciones(NOMBRE_PAUSA).filter((o) => fuenteDePausa(o.valor, jurisdiccion))} valor={motivo} onCambio={(v) => v && setMotivo(v)} />
          {motivo === 'suspension' ? (
            <TextoSuave chico>{AVISO_SUSPENSION[jurisdiccion]}</TextoSuave>
          ) : null}
          <CampoFecha etiqueta="Desde" valor={desde} onCambio={setDesde} />
          <CampoFecha etiqueta="Día en que se reanudó (vacío si sigue en pausa)" valor={hasta} onCambio={setHasta} />
          {error ? <Aviso texto={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Agregar"
              chico
              cargando={guardando}
              onPress={async () => {
                const ini = leerFecha(desde);
                const fin = hasta.trim() ? leerFecha(hasta) : null;
                if (!motivo) return setError('Elegí el motivo.');
                if (!ini || (hasta.trim() && !fin)) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
                if (fin && fin < ini) return setError('Se reanudó antes de empezar: revisá las fechas.');
                setError(null);
                setGuardando(true);
                await onAgregar({ motivo, desde: ini, hasta: fin });
                setGuardando(false);
                setMotivo(null);
                setDesde('');
                setHasta('');
                cerrar();
              }}
            />
            <Boton titulo="Cancelar" variante="suave" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}

function CampoFecha({ etiqueta, valor, onCambio }: { etiqueta: string; valor: string; onCambio: (v: string) => void }) {
  return (
    <Campo etiqueta={etiqueta} value={valor} onChangeText={onCambio} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
  );
}

// --- Alertas en Hoy y en el caso -------------------------------------------------

function conAlerta(lista: JuicioConCaducidad[]) {
  const hoy = hoyISO();
  return lista
    .flatMap(({ juicio, estado }) => {
      const alerta = alertaDeCaducidad(estado, hoy);
      return alerta ? [{ juicio, alerta }] : [];
    })
    .sort((a, b) => a.alerta.fecha.localeCompare(b.alerta.fecha));
}

function abrirJuicio(j: JuicioEnTramite) {
  router.push(
    {
      pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]',
      params: { clienteId: j.casos.cliente_id, casoId: j.casos.id, id: j.id },
    },
    { withAnchor: true },
  );
}

const referencia = (j: JuicioEnTramite) => [j.organismo, j.numero && `Exp. ${j.numero}`].filter(Boolean).join(' · ') || j.caratula;

/** En Hoy: los juicios para mover y los que permiten pedir la caducidad. */
export function AlertasDeHoy({ lista }: { lista: JuicioConCaducidad[] }) {
  const escritorio = useEscritorio();
  const alertas = conAlerta(lista);
  if (alertas.length === 0) return null;
  return (
    <Lista titulo="Caducidad por inactividad">
      {alertas.map(({ juicio: j, alerta: a }) => (
        <Fila key={j.id} onPress={() => abrirJuicio(j)}>
          <View style={{ flexDirection: 'row', alignItems: escritorio ? 'center' : 'flex-start', gap: 14 }}>
            <View
              style={{
                width: 52,
                alignItems: 'center',
                paddingVertical: 6,
                borderRadius: radio.chico,
                backgroundColor: a.urgente ? color.urgenteSuave : color.fondo,
              }}>
              <Text style={{ fontSize: 20, lineHeight: 24, fontWeight: '700', color: a.urgente ? color.urgente : color.texto }}>
                {Number(a.fecha.slice(8))}
              </Text>
              <Text style={{ fontSize: 13, lineHeight: 17, color: a.urgente ? color.urgente : color.textoSuave }}>
                {MESES[Number(a.fecha.slice(5, 7)) - 1]}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{a.titulo}</Text>
              <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
                {j.casos.clientes ? `${j.casos.clientes.nombre} · ` : ''}
                {j.casos.titulo}
              </Text>
              <TextoSuave chico>{referencia(j)}</TextoSuave>
              <TextoSuave chico>{a.detalle}</TextoSuave>
              {escritorio ? null : <Etiqueta texto={a.cuando} tono={a.urgente ? 'urgente' : 'neutro'} />}
            </View>
            {escritorio ? (
              <View>
                <Etiqueta texto={a.cuando} tono={a.urgente ? 'urgente' : 'neutro'} />
              </View>
            ) : null}
          </View>
        </Fila>
      ))}
    </Lista>
  );
}

// Los plazos son de meses: en la lista importa más el mes que el día de la semana.
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const MAXIMO_SIN_CONTROL = 5;

/** Los juicios que la app todavía no puede controlar: sin esto, no avisar parecería que está todo bien. */
export function JuiciosSinControl({ lista }: { lista: JuicioConCaducidad[] }) {
  const faltan = lista.filter((x) => x.estado.clase === 'falta');
  if (faltan.length === 0) return null;
  const resto = faltan.length - MAXIMO_SIN_CONTROL;
  return (
    <Tarjeta style={{ gap: 6 }}>
      <Subtitulo>Juicios sin control de caducidad</Subtitulo>
      <TextoSuave>Les falta un dato para poder avisarte. Tocá uno para completarlo.</TextoSuave>
      {faltan.slice(0, MAXIMO_SIN_CONTROL).map(({ juicio: j }) => (
        <Enlace key={j.id} texto={j.caratula} onPress={() => abrirJuicio(j)} />
      ))}
      {resto > 0 ? <TextoSuave chico>{resto === 1 ? 'Y uno más.' : `Y ${resto} más.`}</TextoSuave> : null}
    </Tarjeta>
  );
}

/** En el resumen del caso, arriba del próximo vencimiento. */
export function AlertasDelCaso({ lista }: { lista: JuicioConCaducidad[] }) {
  return conAlerta(lista).map(({ juicio: j, alerta: a }) => (
    <Seccion key={j.id} titulo="Caducidad por inactividad" urgente={a.urgente}>
      <View style={{ gap: 6 }}>
        <Etiqueta texto={a.cuando} tono={a.urgente ? 'urgente' : 'neutro'} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>{a.titulo}</Text>
        <TextoSuave>{a.detalle}</TextoSuave>
        <TextoSuave chico>{referencia(j)}</TextoSuave>
      </View>
      <BotonSuave texto="Ver el expediente" onPress={() => abrirJuicio(j)} />
    </Seccion>
  ));
}
