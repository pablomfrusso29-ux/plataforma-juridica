import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { SelectorJurisdiccion } from '@/components/SelectorJurisdiccion';
import { useExpedienteNuevo, type CargadoEnLaApp } from '@/components/ExpedienteNuevo';
import { Recorrido } from '@/components/Recorrido';
import { color, radio } from '@/components/tema';
import {
  Aviso,
  Boton,
  Campo,
  Cargando,
  Casilla,
  Columnas,
  Pantalla,
  Rotulo,
  Selector,
  Subtitulo,
  Tarjeta,
  TextoSuave,
  useEscritorio,
} from '@/components/ui';
import {
  datosDeProceso,
  movimientoDe,
  NOMBRE_PROCESO,
  procesoDe,
  proponer,
  respuestaInicial,
  relatoDeCedula,
  respuestasDe,
  tiposDe,
  type Proceso,
  type Propuesta,
} from '@/lib/cedula/flujo';
import { avisoFueraDeTdf, type Jurisdiccion } from '@/lib/portales/portales';
import { agendarCedula, expedientesYCasos, type CedulaCargada } from '@/lib/datos';
import { analizarElCaso } from '@/lib/empezar-caso';
import { MODELOS } from '@/lib/escritos/modelos';
import { diasEntre, formatoCorto, formatoDiaSemana, hoyISO, leerFecha } from '@/lib/fechas';
import { fechaLarga } from '@/lib/plazos';
import { normalizar } from '@/lib/tesauro';
import { opciones } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';
import { useMiJurisdiccion } from '@/lib/useMiJurisdiccion';

const NUEVO = 'nuevo';
/** Cuántos expedientes se ven antes de buscar. */
const A_LA_VISTA = 5;

type Guardado = CedulaCargada & {
  /** Lo que se agendó, tal como quedó. */
  renglones: { texto: string; fecha: string | null }[];
  escrito: { modelo: string; regla: string; notificado: string } | null;
  despues: string | null;
  /** Con lo que empieza el análisis. */
  relato: string;
};

/**
 * El abogado dice en qué expediente, qué le notificaron y cuándo; la app propone
 * qué hacer, hasta cuándo y con qué norma, y agenda todo de una vez. Sin IA.
 * En el celular va por pasos; en la computadora, todo a la vista.
 */
export function LlegoCedula({ expedienteInicial }: { expedienteInicial?: string }) {
  const { datos, error } = useCarga(expedientesYCasos);
  if (!datos) {
    return (
      <Pantalla titulo="Llegó una cédula">{error ? <Aviso texto={error} /> : <Cargando />}</Pantalla>
    );
  }
  return <Flujo datos={datos} expedienteInicial={expedienteInicial} />;
}

function Flujo({ datos, expedienteInicial }: { datos: CargadoEnLaApp; expedienteInicial?: string }) {
  const escritorio = useEscritorio();
  const hoy = hoyISO();
  const activos = datos.expedientes.filter((e) => e.estado === 'activo' || e.id === expedienteInicial);

  const [paso, setPaso] = useState<'completar' | 'propuesta'>('completar');
  const [elegido, setElegido] = useState<string | null>(expedienteInicial ?? (activos.length === 0 ? NUEVO : null));
  const [busqueda, setBusqueda] = useState('');
  const [procesoElegido, setProceso] = useState<Proceso | null>(null);
  const [tipoId, setTipoId] = useState<string | null>(null);
  const [respuestaElegida, setRespuesta] = useState<number | null>(null);
  const [opcion, setOpcion] = useState(0);
  const [indicaRecursos, setIndica] = useState(true);
  const [fecha, setFecha] = useState(formatoCorto(hoy));
  const [electronica, setElectronica] = useState(false);
  const [audiencia, setAudiencia] = useState('');
  const [hora, setHora] = useState('');
  const [dias, setDias] = useState('');
  const [sinTareas, setSinTareas] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState<Guardado | null>(null);

  const expediente = activos.find((e) => e.id === elegido) ?? null;
  const esNuevo = elegido === NUEVO;
  const proceso: Proceso = procesoElegido ?? (expediente ? procesoDe(expediente) : 'civil');
  const mia = useMiJurisdiccion();
  const [provinciaNueva, setProvinciaNueva] = useState<Jurisdiccion | null>(null);
  const jurisdiccionNueva = provinciaNueva ?? mia ?? 'tdf';
  const nuevo = useExpedienteNuevo(datos, {
    jurisdiccion: jurisdiccionNueva,
    inicial: { caratula: '', numero: '', organismo: '', tipo: proceso === 'administrativo' ? 'administrativo' : 'judicial' },
    sinTipo: true,
  });

  const tipo = tiposDe(proceso).find((t) => t.id === tipoId) ?? null;
  const respuestas = tipo ? respuestasDe(tipo, proceso) : [];
  const tipoProceso = expediente?.tipo_proceso ?? null;
  const caratula = expediente?.caratula ?? (esNuevo ? nuevo.caratula : '');
  const respuesta = respuestaElegida ?? (tipo ? respuestaInicial(tipo, proceso, tipoProceso, caratula) : 0);
  const opcionesTipo = respuestas[respuesta]?.opciones ?? [];
  const notificacion = leerFecha(fecha);
  const jurisdiccion = expediente?.jurisdiccion ?? (esNuevo ? jurisdiccionNueva : 'tdf');
  const propuesta = jurisdiccion !== 'tdf'
    ? { falta: avisoFueraDeTdf(jurisdiccion) }
    : tipo
    ? proponer({
        proceso,
        tipoProceso,
        caratula,
        tipo,
        respuesta,
        opcion,
        indicaRecursos,
        notificacion,
        audiencia: leerFecha(audiencia),
        hora,
        electronica,
        dias: dias.trim() ? Number(dias) : null,
        hoy,
      })
    : { falta: 'Elegí qué te notifican y acá aparece qué hacer.' };
  const lista = 'falta' in propuesta ? null : propuesta;
  const faltaExpediente = !elegido ? 'Elegí en qué expediente va.' : esNuevo ? nuevo.falta : null;

  function cambiarTipo(id: string | null) {
    setTipoId(id);
    setRespuesta(null);
    setOpcion(0);
    setIndica(true);
    setDias('');
    setSinTareas([]);
  }

  function elegirExpediente(id: string) {
    setElegido(id);
    setProceso(null);
    cambiarTipo(null);
  }

  async function agendar(p: Propuesta) {
    if (!tipo || !notificacion || faltaExpediente || !elegido) return;
    setGuardando(true);
    setError(null);
    const tareas = p.tareas.filter((t) => !sinTareas.includes(t.titulo));
    const movimiento = movimientoDe(tipo, p.respuesta, electronica, proceso);
    const modelo = MODELOS.find((m) => m.id === p.opcion.modelo);
    const aDonde = esNuevo ? nuevo.destino() : elegido;
    const exp = typeof aDonde === 'string' ? expediente : aDonde.expediente;
    try {
      const destino = await agendarCedula({
        fecha: notificacion,
        ...movimiento,
        vencimientos: p.vencimientos,
        tareas,
        ...(esNuevo || procesoElegido ? datosDeProceso(proceso) : { fuero: null, tipo_proceso: null }),
        destino: aDonde,
      });
      setGuardado({
        ...destino,
        renglones: [
          ...(esNuevo ? [{ texto: 'Expediente creado', fecha: null }] : []),
          { texto: `Notificación anotada: ${movimiento.titulo}`, fecha: notificacion },
          ...p.vencimientos.map((v) => ({ texto: v.titulo, fecha: v.fecha })),
          ...tareas.map((t) => ({ texto: t.titulo, fecha: t.fecha })),
        ],
        escrito: modelo ? { modelo: modelo.id, regla: p.reglaDelEscrito, notificado: notificacion } : null,
        despues: p.despues,
        relato: relatoDeCedula({
          titulo: movimiento.titulo,
          notificacion,
          electronica,
          caratula: exp?.caratula ?? caratula,
          numero: exp?.numero ?? null,
          organismo: exp?.organismo ?? null,
          rol: exp?.rol_cliente ?? null,
          vencimientos: p.vencimientos,
        }),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  if (guardado) return <Listo g={guardado} />;

  const casoDe = (e: { caso_id: string }) => datos.casos.find((c) => c.id === e.caso_id);
  const nombreDe = (e: (typeof activos)[number]) => {
    const caso = casoDe(e);
    const cliente = datos.clientes.find((c) => c.id === caso?.cliente_id)?.nombre;
    return [cliente, e.organismo, e.numero && `Exp. ${e.numero}`].filter(Boolean).join(' · ');
  };
  const q = normalizar(busqueda);
  const hallados = activos.filter((e) => !q || normalizar(`${e.caratula} ${nombreDe(e)}`).includes(q));
  const visibles = hallados.slice(0, A_LA_VISTA);

  const formulario = (
    <>
      <Tarjeta style={{ gap: 12 }}>
        <Subtitulo>¿En qué expediente?</Subtitulo>
        {expediente ? (
          <Renglon titulo={expediente.caratula} detalle={nombreDe(expediente)} elegido />
        ) : (
          <>
            {activos.length > A_LA_VISTA ? (
              <Campo etiqueta="Buscar por carátula, cliente o número" value={busqueda} onChangeText={setBusqueda} />
            ) : null}
            {esNuevo ? null : visibles.map((e) => <Renglon key={e.id} titulo={e.caratula} detalle={nombreDe(e)} onPress={() => elegirExpediente(e.id)} />)}
            {!esNuevo && hallados.length === 0 ? <TextoSuave>Ninguno coincide.</TextoSuave> : null}
            {!esNuevo && hallados.length > visibles.length ? (
              <TextoSuave chico>Hay {hallados.length - visibles.length} más: buscalos arriba.</TextoSuave>
            ) : null}
            <Renglon titulo="Es un expediente nuevo" detalle="Todavía no está en la app" elegido={esNuevo} onPress={() => elegirExpediente(NUEVO)} />
          </>
        )}
        {(expediente || esNuevo) && activos.length > 0 ? (
          <Boton
            titulo="Elegir otro"
            variante="texto"
            chico
            onPress={() => {
              setElegido(null);
              setBusqueda('');
            }}
          />
        ) : null}
        {esNuevo ? <SelectorJurisdiccion etiqueta="Provincia" valor={jurisdiccionNueva} onCambio={setProvinciaNueva} /> : null}
        {esNuevo || expediente?.tipo === 'judicial' ? (
          <Selector
            etiqueta="Fuero"
            opciones={opciones(NOMBRE_PROCESO).filter((o) => esNuevo || o.valor !== 'administrativo')}
            valor={proceso}
            onCambio={(v) => {
              setProceso(v);
              cambiarTipo(null);
            }}
          />
        ) : null}
        {esNuevo ? nuevo.campos : null}
      </Tarjeta>

      {elegido ? (
        <Tarjeta style={{ gap: 16 }}>
          <Subtitulo>¿Qué te notifican?</Subtitulo>
          <Selector opciones={tiposDe(proceso).map((t) => ({ valor: t.id, etiqueta: t.titulo }))} valor={tipoId} onCambio={cambiarTipo} />
          {tipo && respuestas.length > 1 ? (
            <Selector
              etiqueta={tipo.pregunta}
              opciones={respuestas.map((r, i) => ({ valor: String(i), etiqueta: r.texto }))}
              valor={String(respuesta)}
              onCambio={(v) => {
                setRespuesta(Number(v));
                setOpcion(0);
                setSinTareas([]);
              }}
            />
          ) : null}
          {tipo?.id === 'acto' ? (
            <Selector
              etiqueta={respuestas[respuesta].agotaVia ? '¿Avisa que se cerró la vía administrativa?' : '¿Dice qué recursos podés presentar?'}
              opciones={[
                { valor: 'si', etiqueta: 'Sí' },
                { valor: 'no', etiqueta: 'No' },
              ]}
              valor={indicaRecursos ? 'si' : 'no'}
              onCambio={(v) => setIndica(v === 'si')}
            />
          ) : null}
        </Tarjeta>
      ) : null}

      {tipo ? (
        <Tarjeta style={{ gap: 16 }}>
          <Subtitulo>¿Cuándo te notificaron?</Subtitulo>
          <Campo
            etiqueta="Fecha de notificación"
            value={fecha}
            onChangeText={setFecha}
            placeholder="dd/mm/aaaa"
            keyboardType="numbers-and-punctuation"
          />
          <Selector
            etiqueta="¿Cómo llegó?"
            opciones={[
              { valor: 'papel', etiqueta: 'En papel' },
              { valor: 'electronica', etiqueta: 'Electrónica' },
            ]}
            valor={electronica ? 'electronica' : 'papel'}
            onCambio={(v) => setElectronica(v === 'electronica')}
          />
          {opcionesTipo[opcion]?.audiencia ? (
            <>
              <Campo
                etiqueta="Día de la audiencia"
                value={audiencia}
                onChangeText={setAudiencia}
                placeholder="dd/mm/aaaa"
                keyboardType="numbers-and-punctuation"
              />
              <Campo etiqueta="Hora" value={hora} onChangeText={setHora} placeholder="Ej.: 10:00" keyboardType="numbers-and-punctuation" />
            </>
          ) : (
            <Campo
              etiqueta={opcionesTipo[opcion]?.reglaId ? 'Otro plazo, en días (solo si la cédula fija uno)' : '¿Cuántos días hábiles da?'}
              value={dias}
              onChangeText={setDias}
              keyboardType="number-pad"
            />
          )}
        </Tarjeta>
      ) : null}
    </>
  );

  const plan = (
    <>
      {opcionesTipo.length > 1 ? (
        <Selector
          etiqueta="Qué presentar"
          opciones={opcionesTipo.map((o, i) => ({ valor: String(i), etiqueta: o.titulo }))}
          valor={String(opcion)}
          onCambio={(v) => {
            setOpcion(Number(v));
            setSinTareas([]);
          }}
        />
      ) : null}
      {lista ? (
        <Plan
          p={lista}
          hoy={hoy}
          sinTareas={sinTareas}
          onTarea={(t) => setSinTareas(sinTareas.includes(t) ? sinTareas.filter((x) => x !== t) : [...sinTareas, t])}
        />
      ) : (
        <Tarjeta>
          <TextoSuave>{'falta' in propuesta ? propuesta.falta : ''}</TextoSuave>
        </Tarjeta>
      )}
      {lista && faltaExpediente ? <TextoSuave>{faltaExpediente}</TextoSuave> : null}
      {error ? <Aviso texto={error} /> : null}
      {lista ? (
        <Boton titulo="Agendar todo" cargando={guardando} deshabilitado={!!faltaExpediente} onPress={() => agendar(lista)} />
      ) : null}
      {lista ? <TextoSuave chico>La app propone fechas con su norma. El control del plazo es siempre del profesional.</TextoSuave> : null}
    </>
  );

  if (escritorio) {
    return (
      <Pantalla doble titulo="Llegó una cédula" detalle={<TextoSuave>Decí qué te notifican y agendá todo de una vez.</TextoSuave>}>
        <Columnas izquierda={formulario} derecha={plan} />
      </Pantalla>
    );
  }
  if (paso === 'propuesta') {
    return (
      <Pantalla titulo="Qué hacer" sobre={expediente?.caratula ?? 'Expediente nuevo'} vista="propuesta">
        {plan}
        <Boton titulo="Volver a los datos" variante="secundario" onPress={() => setPaso('completar')} />
      </Pantalla>
    );
  }
  // Lo que falta del formulario se dice acá, para no pasar a una pantalla vacía.
  const falta = faltaExpediente ?? ('falta' in propuesta ? (tipo || jurisdiccion !== 'tdf' ? propuesta.falta : 'Elegí qué te notifican.') : null);
  return (
    <Pantalla titulo="Llegó una cédula" vista="completar">
      {formulario}
      {falta ? <TextoSuave>{falta}</TextoSuave> : null}
      <Boton titulo="Ver qué hacer" deshabilitado={!!falta} onPress={() => setPaso('propuesta')} />
    </Pantalla>
  );
}

function Plan({
  p,
  hoy,
  sinTareas,
  onTarea,
}: {
  p: Propuesta;
  hoy: string;
  sinTareas: string[];
  onTarea: (titulo: string) => void;
}) {
  const [principal, ...otros] = p.vencimientos;
  const faltan = diasEntre(hoy, principal.fecha);
  const cuanto =
    faltan < 0 ? 'Ya venció' : faltan === 0 ? 'Es hoy' : faltan === 1 ? 'Es mañana' : `Faltan ${faltan} días corridos`;
  const modelo = MODELOS.find((m) => m.id === p.opcion.modelo);
  const dia = fechaLarga(principal.fecha);
  return (
    <>
      <Tarjeta urgente style={{ gap: 8 }}>
        <Rotulo>{p.calculo ? `${principal.titulo}: vence el` : principal.titulo}</Rotulo>
        <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: color.urgente }}>{dia.charAt(0).toUpperCase() + dia.slice(1)}</Text>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{cuanto}</Text>
        <TextoSuave>{p.cuenta}</TextoSuave>
        {p.fuente ? <EnlaceNorma norma={p.fuente.norma} url={p.fuente.url} /> : null}
        {p.calculo?.gracia ? (
          <TextoSuave chico>
            Plazo de gracia: {fechaLarga(p.calculo.gracia.fecha)}, {p.calculo.gracia.detalle} ({p.calculo.gracia.fuente.norma}).
          </TextoSuave>
        ) : null}
        {otros.map((v) => (
          <View key={v.titulo} style={{ borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 8, gap: 2 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{v.titulo}</Text>
            <TextoSuave>
              {fechaLarga(v.fecha)} ({v.norma?.split('. Cómputo')[0]})
            </TextoSuave>
          </View>
        ))}
      </Tarjeta>
      {p.avisos.map((a) => (
        <Aviso key={a} texto={a} tono="primario" />
      ))}
      {p.calculo ? <Recorrido resultado={p.calculo} /> : null}

      <Tarjeta style={{ gap: 4 }}>
        <Subtitulo>Tareas</Subtitulo>
        {p.tareas.map((t) => (
          <Casilla
            key={t.titulo}
            texto={`${t.titulo} · ${formatoDiaSemana(t.fecha)}`}
            marcada={!sinTareas.includes(t.titulo)}
            onCambio={() => onTarea(t.titulo)}
          />
        ))}
      </Tarjeta>
      {modelo ? (
        <Tarjeta style={{ gap: 4 }}>
          <Subtitulo>Escrito</Subtitulo>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{modelo.titulo}</Text>
          <TextoSuave chico>Al agendar lo podés abrir con los datos del expediente, la norma y los tuyos ya puestos.</TextoSuave>
        </Tarjeta>
      ) : null}
    </>
  );
}

function Listo({ g }: { g: Guardado }) {
  const irA = { clienteId: g.cliente_id, casoId: g.caso_id, id: g.expediente_id };
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analizar() {
    setAbriendo(true);
    setError(null);
    try {
      await analizarElCaso(g.cliente_id, g.caso_id, g.relato);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAbriendo(false);
    }
  }

  return (
    <Pantalla titulo="Listo" vista="listo">
      <Tarjeta style={{ gap: 10 }}>
        <Subtitulo>Quedó agendado</Subtitulo>
        {g.renglones.map((r, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <Icono nombre="bien" tam={18} tinta={color.okFuerte} />
            <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{r.texto}</Text>
            {r.fecha ? <Text style={{ fontSize: 14, lineHeight: 21, color: color.textoSuave }}>{formatoCorto(r.fecha)}</Text> : null}
          </View>
        ))}
      </Tarjeta>
      {error ? <Aviso texto={error} /> : null}
      <Boton titulo="Analizar el caso" cargando={abriendo} onPress={analizar} />
      <TextoSuave chico>Empieza con los datos de la cédula ya puestos. Ahí sumás los documentos que llegaron y lo que cuente el cliente.</TextoSuave>
      {g.escrito ? (
        <Boton
          titulo="Abrir el escrito"
          variante="secundario"
          onPress={() =>
            router.push(
              {
                pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]',
                params: { ...irA, escritoId: 'nuevo', modelo: g.escrito!.modelo, regla: g.escrito!.regla, notificado: g.escrito!.notificado },
              },
              { withAnchor: true },
            )
          }
        />
      ) : null}
      <Boton
        titulo="Ir al expediente"
        variante="secundario"
        onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]', params: irA }, { withAnchor: true })}
      />
      <Boton titulo="Cargar otra cédula" variante="texto" onPress={() => router.setParams({ expediente: undefined, nueva: String(Date.now()) })} />
      {g.despues ? (
        <Tarjeta style={{ gap: 4 }}>
          <Subtitulo>Qué sigue</Subtitulo>
          <TextoSuave>{g.despues}</TextoSuave>
        </Tarjeta>
      ) : null}
    </Pantalla>
  );
}

function EnlaceNorma({ norma, url }: { norma: string; url: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url)}>
      <Text style={{ fontSize: 14, color: color.primario, textDecorationLine: 'underline' }}>{norma}</Text>
    </Pressable>
  );
}

function Renglon({ titulo, detalle, elegido, onPress }: { titulo: string; detalle: string; elegido?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: !!elegido }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        padding: 12,
        gap: 2,
        borderRadius: radio.chico,
        borderWidth: 1,
        borderColor: elegido ? color.primario : color.bordeFuerte,
        backgroundColor: elegido || pressed ? color.primarioSuave : color.superficie,
      })}>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{titulo}</Text>
      {detalle ? <TextoSuave chico>{detalle}</TextoSuave> : null}
    </Pressable>
  );
}
