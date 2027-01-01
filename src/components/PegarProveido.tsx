// «Pegar proveído»: el abogado copia el texto del portal o de un correo, la app
// encuentra el expediente y la IA propone el movimiento y el próximo paso. Se
// guarda solo lo que el abogado confirma; si impulsa el juicio lo dice siempre él.
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { CamposSigue, IMPULSO, Previa, type Impulso, type Sigue } from '@/components/expedientes/Dialogos';
import { Icono } from '@/components/Icono';
import { usePlazosLeidos } from '@/components/PlazosLeidos';
import { Renglon } from '@/components/Renglon';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Columnas, Pantalla, Rotulo, Selector, Subtitulo, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import { procesoDe } from '@/lib/cedula/flujo';
import { reglasDelRegimen } from '@/lib/cedula/provincias';
import { actualizarExpediente, agregarMovimiento, agregarTareas, agregarVencimientos, expedientesYCasos, juiciosEnSeguimiento, leerProveido } from '@/lib/datos';
import { formatoCorto, hoyISO, leerFecha, marcaDeEntrada } from '@/lib/fechas';
import { buscarExpediente, type ProveidoPropuesto } from '@/lib/proveido/proveido';
import { GASTOS } from '@/lib/saldoIA';
import { filaDe, NOMBRE_PASO, pasoNuevo, type FilaDeSeguimiento } from '@/lib/seguimiento';
import { normalizar } from '@/lib/tesauro';
import { NOMBRE_TIPO_MOVIMIENTO, opciones, type TipoMovimiento } from '@/lib/tipos';
import { regimenDelExpediente } from '@/lib/vencimientos';
import { useCarga } from '@/lib/useCarga';
import { confirmarGasto } from '@/lib/useSaldoIA';

import { MAX_TEXTO_PROVEIDO, MIN_TEXTO_PROVEIDO } from '../../supabase/functions/_shared/proveido';

const A_LA_VISTA = 5;
type Cargado = Awaited<ReturnType<typeof expedientesYCasos>>;
type UnExpediente = Cargado['expedientes'][number];
type Guardado = { expediente: UnExpediente; renglones: string[]; paraAgendar: string | null };

export function PegarProveido({ expedienteInicial }: { expedienteInicial?: string }) {
  const { datos, error } = useCarga(expedientesYCasos);
  if (!datos) return <Pantalla titulo="Pegar proveído">{error ? <Aviso texto={error} /> : <Cargando />}</Pantalla>;
  return <Flujo datos={datos} expedienteInicial={expedienteInicial} />;
}

function Flujo({ datos, expedienteInicial }: { datos: Cargado; expedienteInicial?: string }) {
  const escritorio = useEscritorio();
  const [texto, setTexto] = useState('');
  const [elegidoAMano, setElegidoAMano] = useState<string | null>(expedienteInicial ?? null);
  const [eligiendo, setEligiendo] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Con `propuesta` nula, el abogado completa a mano.
  const [revision, setRevision] = useState<{ propuesta: ProveidoPropuesto | null } | null>(null);
  const [guardado, setGuardado] = useState<Guardado | null>(null);

  const limpio = texto.trim();
  const hallazgo = buscarExpediente(limpio, datos.expedientes);
  const porNumero = hallazgo.por === 'numero' ? hallazgo.expedientes : [];
  const encontrado = porNumero.length === 1 ? porNumero[0].id : null;
  const elegido = eligiendo ? null : (elegidoAMano ?? encontrado);
  const expediente = datos.expedientes.find((e) => e.id === elegido) ?? null;

  const detalleDe = (e: UnExpediente) => {
    const caso = datos.casos.find((c) => c.id === e.caso_id);
    const cliente = datos.clientes.find((c) => c.id === caso?.cliente_id)?.nombre;
    return [cliente, e.organismo, e.numero && `Exp. ${e.numero}`, e.estado !== 'activo' && 'Archivado'].filter(Boolean).join(' · ');
  };

  const q = normalizar(busqueda);
  const activos = datos.expedientes.filter((e) => e.estado === 'activo');
  const lista = q
    ? datos.expedientes.filter((e) => normalizar(`${e.caratula} ${detalleDe(e)}`).includes(q))
    : [...hallazgo.expedientes, ...activos.filter((e) => !hallazgo.expedientes.includes(e))];
  const otro = expediente && porNumero.length > 0 && !porNumero.includes(expediente) ? porNumero[0] : null;

  function elegir(id: string | null) {
    setElegidoAMano(id);
    setEligiendo(id === null);
    setBusqueda('');
    setRevision(null);
  }

  async function leer() {
    if (!expediente || !(await confirmarGasto(GASTOS.proveido))) return;
    setError(null);
    setLeyendo(true);
    try {
      setRevision({ propuesta: await leerProveido(expediente.id, limpio, reglasDelRegimen(regimenDelExpediente(expediente))) });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLeyendo(false);
    }
  }

  if (guardado) return <Listo g={guardado} datos={datos} />;

  const falta = limpio.length < MIN_TEXTO_PROVEIDO ? 'Pegá el texto completo del proveído.' : limpio.length > MAX_TEXTO_PROVEIDO ? 'El texto es muy largo. Pegá solo el proveído.' : !expediente ? 'Elegí en qué expediente va.' : null;

  const entrada = (
    <>
      <Tarjeta style={{ gap: 12 }}>
        <Subtitulo>El texto</Subtitulo>
        {revision ? (
          <>
            <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
              {limpio || 'Sin texto.'}
            </Text>
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Cambiar el texto" variante="suave" chico onPress={() => setRevision(null)} />
            </View>
          </>
        ) : (
          <>
            <Campo
              etiqueta="Copialo del portal o del correo y pegalo acá"
              value={texto}
              onChangeText={setTexto}
              multiline
              editable={!leyendo}
              placeholder="Con la carátula y el número, la app encuentra sola el expediente."
              style={{ minHeight: 200 }}
            />
            {Platform.OS === 'web' ? null : (
              <View style={{ flexDirection: 'row' }}>
                <Boton titulo="Pegar lo copiado" icono="pegar" variante="secundario" chico deshabilitado={leyendo} onPress={async () => setTexto(await Clipboard.getStringAsync())} />
              </View>
            )}
          </>
        )}
      </Tarjeta>

      <Tarjeta style={{ gap: 12 }}>
        <Subtitulo>¿En qué expediente?</Subtitulo>
        {expediente ? (
          <>
            <Renglon titulo={expediente.caratula} detalle={detalleDe(expediente)} elegido />
            {porNumero.includes(expediente) ? <TextoSuave chico>El texto trae el número de este expediente.</TextoSuave> : null}
            {otro ? <Aviso texto={`El texto trae el número de otro expediente tuyo: «${otro.caratula}». Fijate cuál es.`} /> : null}
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Elegir otro" variante="suave" chico deshabilitado={leyendo} onPress={() => elegir(null)} />
            </View>
          </>
        ) : (
          <>
            {porNumero.length > 1 ? <TextoSuave chico>El texto nombra más de un expediente tuyo. Elegí en cuál va.</TextoSuave> : null}
            {hallazgo.por === 'caratula' ? <TextoSuave chico>No encontramos el número, pero el texto nombra a las partes del primero. Confirmá si es ese.</TextoSuave> : null}
            {limpio.length >= MIN_TEXTO_PROVEIDO && !hallazgo.por ? <TextoSuave chico>El texto no trae el número de ningún expediente cargado. Elegilo vos.</TextoSuave> : null}
            {datos.expedientes.length > A_LA_VISTA ? <Campo etiqueta="Buscar por carátula, cliente o número" value={busqueda} onChangeText={setBusqueda} /> : null}
            {lista.slice(0, A_LA_VISTA).map((e) => (
              <Renglon key={e.id} titulo={e.caratula} detalle={detalleDe(e)} onPress={() => elegir(e.id)} />
            ))}
            {lista.length === 0 ? <TextoSuave>{q ? 'Ninguno coincide.' : 'Todavía no cargaste expedientes. Se cargan desde el caso, en Clientes.'}</TextoSuave> : null}
            {lista.length > A_LA_VISTA ? <TextoSuave chico>Hay {lista.length - A_LA_VISTA} más: buscalos arriba.</TextoSuave> : null}
          </>
        )}
      </Tarjeta>

      {revision ? null : (
        <>
          {error ? <Aviso texto={error} /> : null}
          {falta ? <TextoSuave>{falta}</TextoSuave> : null}
          <Boton titulo="Leer y proponer" cargando={leyendo} deshabilitado={!!falta} onPress={leer} />
          <Boton titulo="Completar a mano, sin IA" variante="suave" deshabilitado={!expediente || leyendo} onPress={() => setRevision({ propuesta: null })} />
        </>
      )}
    </>
  );

  const revisar =
    revision && expediente ? (
      <Revisar key={expediente.id} expediente={expediente} propuesta={revision.propuesta} onGuardado={setGuardado} />
    ) : (
      <Tarjeta style={{ gap: 6 }}>
        <Subtitulo>Qué va a pasar</Subtitulo>
        <TextoSuave>La IA resume el movimiento y propone el próximo paso. Vos lo revisás, decís si hace avanzar el juicio y recién ahí se guarda.</TextoSuave>
        <TextoSuave chico>El texto que pegás no se guarda.</TextoSuave>
      </Tarjeta>
    );

  if (escritorio) {
    return (
      <Pantalla doble titulo="Pegar proveído">
        <Columnas izquierda={entrada} derecha={revisar} />
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="Pegar proveído" vista={revision ? 'revisar' : 'pegar'}>
      {revision ? revisar : null}
      {entrada}
    </Pantalla>
  );
}

/**
 * La misma lectura, dentro de la ficha: el expediente ya se sabe. Guarda el
 * movimiento y el próximo paso, y al final ofrece agendar lo que haya.
 */
export function PegarEnLaFicha({ expediente, onGuardado, onCerrar }: { expediente: UnExpediente; onGuardado: () => Promise<unknown>; onCerrar: () => void }) {
  const [texto, setTexto] = useState('');
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState<{ propuesta: ProveidoPropuesto | null } | null>(null);
  const [guardado, setGuardado] = useState<Guardado | null>(null);
  const limpio = texto.trim();
  const falta = limpio.length < MIN_TEXTO_PROVEIDO ? 'Pegá el texto completo del proveído.' : limpio.length > MAX_TEXTO_PROVEIDO ? 'El texto es muy largo. Pegá solo el proveído.' : null;
  const sinNumero = !falta && !!expediente.numero && buscarExpediente(limpio, [expediente]).por !== 'numero';

  async function leer() {
    if (!(await confirmarGasto(GASTOS.proveido))) return;
    setError(null);
    setLeyendo(true);
    try {
      setRevision({ propuesta: await leerProveido(expediente.id, limpio, reglasDelRegimen(regimenDelExpediente(expediente))) });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLeyendo(false);
    }
  }

  if (guardado) {
    return (
      <>
        <Quedo g={guardado} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {guardado.paraAgendar ? <Boton titulo="Agendarlo" icono="hoy" onPress={() => irAAgendar(expediente)} /> : null}
          <Boton titulo="Cerrar" variante={guardado.paraAgendar ? 'secundario' : 'primario'} onPress={onCerrar} />
        </View>
      </>
    );
  }
  if (revision) {
    return (
      <>
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Cambiar el texto" variante="suave" chico onPress={() => setRevision(null)} />
        </View>
        <Revisar
          expediente={expediente}
          propuesta={revision.propuesta}
          onGuardado={(g) => {
            setGuardado(g);
            onGuardado();
          }}
        />
      </>
    );
  }
  return (
    <>
      <Campo etiqueta="El texto del portal o del correo" value={texto} onChangeText={setTexto} multiline editable={!leyendo} placeholder="Copialo y pegalo acá" style={{ minHeight: 160 }} />
      {Platform.OS === 'web' ? null : (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Pegar lo copiado" icono="pegar" variante="secundario" chico deshabilitado={leyendo} onPress={async () => setTexto(await Clipboard.getStringAsync())} />
        </View>
      )}
      {sinNumero ? <Aviso texto={`El texto no trae el número ${expediente.numero}. Fijate que sea de este expediente.`} /> : null}
      <TextoSuave chico>La IA resume el movimiento y propone el próximo paso. Vos lo revisás antes de guardar. El texto que pegás no se guarda.</TextoSuave>
      {error ? <Aviso texto={error} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Boton titulo="Analizar y proponer movimiento" icono="ia" cargando={leyendo} deshabilitado={!!falta} onPress={leer} />
        {error ? <Boton titulo="Completar a mano, sin IA" variante="suave" onPress={() => setRevision({ propuesta: null })} /> : null}
      </View>
    </>
  );
}

const irAAgendar = (e: UnExpediente) => router.push({ pathname: '/agregar-vencimiento', params: { caso: e.caso_id, expediente: e.id, nueva: marcaDeEntrada() } });

/** Lo que se guardó y lo que falta agendar. */
function Quedo({ g }: { g: Guardado }) {
  return (
    <>
      <Tarjeta style={{ gap: 10 }}>
        <Subtitulo>Quedó en el expediente</Subtitulo>
        <TextoSuave>{g.expediente.caratula}</TextoSuave>
        {g.renglones.map((r) => (
          <View key={r} style={{ flexDirection: 'row', gap: 10 }}>
            <Icono nombre={r.startsWith('Falta') ? 'alerta' : 'bien'} tam={18} tinta={r.startsWith('Falta') ? color.urgenteFuerte : color.okFuerte} />
            <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{r}</Text>
          </View>
        ))}
      </Tarjeta>
      {g.paraAgendar ? <Aviso texto={`Falta agendar: «${g.paraAgendar}».`} /> : null}
    </>
  );
}

type PropsRevisar = { expediente: UnExpediente; propuesta: ProveidoPropuesto | null; onGuardado: (g: Guardado) => void };

function Revisar(props: PropsRevisar) {
  // Solo los juicios activos tienen semáforo y próximo paso.
  const { datos, error } = useCarga(() => juiciosEnSeguimiento(props.expediente.id));
  if (!datos) return error ? <Aviso texto={error} /> : <Cargando />;
  return <Formulario {...props} fila={datos[0] ? filaDe(datos[0], hoyISO()) : null} />;
}

function Formulario({ expediente, propuesta: p, fila, onGuardado }: PropsRevisar & { fila: FilaDeSeguimiento | null }) {
  const judicial = expediente.tipo === 'judicial';
  const [tipo, setTipo] = useState<TipoMovimiento>(p?.tipo ?? 'providencia');
  const [titulo, setTitulo] = useState(p?.titulo ?? '');
  // Sin una fecha leída queda vacía: no se supone que fue hoy.
  const [fecha, setFecha] = useState(formatoCorto(p?.fecha));
  const [detalle, setDetalle] = useState(p?.descripcion ?? '');
  const [impulsa, setImpulsa] = useState<Impulso | null>(null);
  const [sigue, setSigue] = useState<Sigue>(p?.sigue ?? { paso: '', estado: 'hacer', de: '' });
  const [cambia, setCambia] = useState<'dejar' | 'cambiar' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Si el próximo paso falla, al reintentar no se carga dos veces el movimiento.
  const [cargado, setCargado] = useState<string | null>(null);
  const [agendado, setAgendado] = useState<{ plazos: boolean; tareas: boolean }>({ plazos: false, tareas: false });
  const [notificado, setNotificado] = useState('');
  const hayPlazos = !!p?.plazos.length;
  const desdeCuando = leerFecha(notificado);
  const plazos = usePlazosLeidos({
    plazos: p?.plazos ?? [],
    rol: expediente.rol_cliente,
    proceso: procesoDe(expediente),
    regimen: regimenDelExpediente(expediente),
    notificacion: desdeCuando && desdeCuando <= hoyISO() ? desdeCuando : null,
    hoy: hoyISO(),
    puedeFaltar: true,
  });

  const j = fila?.juicio ?? null;
  const enCurso = j?.paso && j.paso_estado && j.paso_estado !== 'hecho' ? { paso: j.paso, estado: j.paso_estado } : null;
  const iso = leerFecha(fecha);
  const repetido = cargado ? null : j?.movimientos.find((m) => m.fecha === iso && m.tipo === tipo);
  const definePaso = !!j && (!enCurso || cambia === 'cambiar');

  async function guardar() {
    if (!titulo.trim()) return setError('Escribí qué es.');
    if (!iso) return setError(fecha.trim() ? 'La fecha no es válida. Usá dd/mm/aaaa.' : 'Falta la fecha del movimiento.');
    if (iso > hoyISO()) return setError('La fecha no puede ser posterior a hoy.');
    if (judicial && !impulsa) return setError('Decí si hace avanzar el juicio.');
    if (enCurso && !cambia) return setError('Decí qué hacemos con el próximo paso que ya tenías.');
    if (enCurso && cambia === 'cambiar' && !sigue.paso.trim()) return setError('Escribí qué sigue, o dejá el paso que ya tenías.');
    if (hayPlazos && plazos.faltantes.length) return setError(`Faltan los plazos: ${plazos.faltantes.join(' ')}`);
    setError(null);
    setGuardando(true);
    try {
      let movimiento = cargado;
      if (!movimiento) {
        const m = await agregarMovimiento({
          expediente_id: expediente.id,
          fecha: iso,
          tipo,
          titulo: titulo.trim(),
          descripcion: detalle.trim() || null,
          impulsa: impulsa === 'si' ? true : impulsa === 'no' ? false : null,
        });
        movimiento = m.id;
        setCargado(m.id);
      }
      if (hayPlazos && !agendado.plazos) {
        await agregarVencimientos({ caso_id: expediente.caso_id, expediente_id: expediente.id, movimiento_id: movimiento }, plazos.vencimientos);
        setAgendado((x) => ({ ...x, plazos: true }));
      }
      if (hayPlazos && !agendado.tareas) {
        await agregarTareas(expediente.caso_id, plazos.tareas);
        setAgendado((x) => ({ ...x, tareas: true }));
      }
      const conPaso = definePaso && !!sigue.paso.trim();
      if (conPaso) await actualizarExpediente(expediente.id, pasoNuevo(sigue.paso, sigue.estado, sigue.de, j ?? undefined));
      onGuardado({
        expediente,
        paraAgendar: p?.paraAgendar ?? null,
        renglones: [
          `${NOMBRE_TIPO_MOVIMIENTO[tipo]} del ${formatoCorto(iso)}: ${titulo.trim()}`,
          ...(judicial ? [impulsa === 'si' ? 'Hace avanzar el juicio' : impulsa === 'no' ? 'No hace avanzar el juicio' : 'Falta confirmar si hace avanzar el juicio'] : []),
          ...(hayPlazos ? plazos.vencimientos.map((v) => `Agendado para el ${formatoCorto(v.fecha)}: ${v.titulo}`) : []),
          ...(hayPlazos ? plazos.tareas.map((t) => `Tarea para el ${formatoCorto(t.fecha)}: ${t.titulo}`) : []),
          ...(conPaso ? [`Próximo paso: ${sigue.paso.trim()}`] : []),
        ],
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setGuardando(false);
    }
  }

  return (
    <>
      {p?.avisos.map((a) => <Aviso key={a} texto={a} />)}
      <Tarjeta style={{ gap: 14 }}>
        <View style={{ gap: 2 }}>
          <Subtitulo>El movimiento</Subtitulo>
          {p ? <TextoSuave chico>Lo propuso la IA. Revisalo contra el texto.</TextoSuave> : null}
        </View>
        {cargado ? (
          <Aviso tono="primario" texto="El movimiento ya quedó en el historial. Falta guardar el resto." />
        ) : (
          <>
            <Selector etiqueta="Tipo" opciones={opciones(NOMBRE_TIPO_MOVIMIENTO)} valor={tipo} onCambio={(v) => v && setTipo(v)} />
            <Campo etiqueta="Qué es" value={titulo} onChangeText={setTitulo} maxLength={200} placeholder="Ej.: Traslado de la demanda" />
            <Campo etiqueta="Fecha" value={fecha} onChangeText={setFecha} placeholder="Falta: dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
            {repetido ? <Aviso texto={`Ya hay un movimiento de ese tipo y esa fecha: «${repetido.titulo}». Fijate que no sea el mismo.`} /> : null}
            <Campo etiqueta="Resumen (opcional)" value={detalle} onChangeText={setDetalle} multiline style={{ minHeight: 120 }} />
            {p?.fragmentos.length ? (
              <View style={{ gap: 4 }}>
                <Rotulo>En el texto dice</Rotulo>
                {p.fragmentos.map((f) => (
                  <Text key={f} style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave, fontStyle: 'italic' }}>
                    «{f}»
                  </Text>
                ))}
              </View>
            ) : null}
            {judicial ? (
              <>
                <Selector etiqueta="¿Hace avanzar el juicio?" opciones={opciones(IMPULSO)} valor={impulsa} onCambio={(v) => { if (v) { setImpulsa(v); setError(null); } }} />
                {fila && impulsa && iso ? <Previa fila={fila} fecha={iso} impulsa={impulsa} /> : <TextoSuave chico>De esto depende el plazo de caducidad. Lo decidís vos, la IA no opina.</TextoSuave>}
              </>
            ) : null}
          </>
        )}
      </Tarjeta>

      {hayPlazos && !agendado.plazos ? (
        <>
          <Tarjeta style={{ gap: 10 }}>
            <Subtitulo>¿Cuándo te notificaron este proveído?</Subtitulo>
            <Campo etiqueta="Día en que quedaste notificado" value={notificado} onChangeText={setNotificado} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
            <TextoSuave chico>De ahí se cuentan los plazos. Si todavía no te notificaron, dejalo vacío y elegí «Todavía no sé la fecha».</TextoSuave>
          </Tarjeta>
          {plazos.formulario}
          {plazos.resumen}
        </>
      ) : null}
      {p?.paraAgendar ? <Aviso texto={`Hay algo para agendar: «${p.paraAgendar}». La app no lo agenda sola: al guardar vas a tener el botón para cargarlo.`} /> : null}

      {j ? (
        <Tarjeta style={{ gap: 14 }}>
          <Subtitulo>Próximo paso</Subtitulo>
          {enCurso ? (
            <>
              <TextoSuave>{`Hoy tenés: ${enCurso.paso} (${NOMBRE_PASO[enCurso.estado].toLowerCase()}).`}</TextoSuave>
              <Selector
                etiqueta="¿Qué hacemos?"
                opciones={[
                  { valor: 'dejar', etiqueta: 'Dejar ese' },
                  { valor: 'cambiar', etiqueta: 'Cambiarlo' },
                ]}
                valor={cambia}
                onCambio={setCambia}
              />
              {p?.sigue && cambia === null ? <TextoSuave chico>La IA propone: {p.sigue.paso}</TextoSuave> : null}
            </>
          ) : null}
          {definePaso ? (
            <>
              {p && !p.sigue ? <TextoSuave chico>Del texto no surge qué sigue. Definilo vos.</TextoSuave> : null}
              <CamposSigue valor={sigue} onCambio={setSigue} opcional={!enCurso} />
            </>
          ) : null}
        </Tarjeta>
      ) : null}

      {error ? <Aviso texto={error} /> : null}
      <Boton titulo="Confirmar y guardar" cargando={guardando} onPress={guardar} />
    </>
  );
}

function Listo({ g, datos }: { g: Guardado; datos: Cargado }) {
  const { expediente: e } = g;
  const clienteId = datos.casos.find((c) => c.id === e.caso_id)?.cliente_id;
  return (
    <Pantalla titulo="Listo" vista="listo">
      <Quedo g={g} />
      {g.paraAgendar ? <Boton titulo="Agendarlo" icono="hoy" onPress={() => irAAgendar(e)} /> : null}
      {clienteId ? (
        <Boton
          titulo="Ir al expediente"
          variante={g.paraAgendar ? 'secundario' : 'primario'}
          onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]', params: { clienteId, casoId: e.caso_id, id: e.id } }, { withAnchor: true })}
        />
      ) : null}
      <Boton titulo="Pegar otro" variante="suave" onPress={() => router.setParams({ expediente: undefined, nueva: marcaDeEntrada() })} />
    </Pantalla>
  );
}
