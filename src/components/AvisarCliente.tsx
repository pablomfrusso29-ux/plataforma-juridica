// «Avisar al cliente»: a quién conviene avisarle, el mensaje ya escrito y las
// respuestas a lo que siempre preguntan. Nada sale solo: lo manda el abogado
// desde su WhatsApp, y acá queda anotado cuando confirma que lo mandó.
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';

import {
  aQuienAvisar,
  armarAviso,
  documentosDelAnalisis,
  envioPara,
  esCasoProtegido,
  FALTA,
  hechosDelCaso,
  medioDelCaso,
  MEDIOS,
  motivosDelAviso,
  plazosDelHecho,
  PREGUNTAS,
  propuestaDeAviso,
  responder,
  type CasoConPropuesta,
  type CasoParaAvisar,
  type DatosDeRespuesta,
  type HechoAvisable,
  type IdPregunta,
  type Propuesta,
} from '@/lib/avisosCliente';
import { anotarAviso, casosParaAvisar, completarAudiencia, guardarMedioDeAviso } from '@/lib/datos';
import { fechaDeInstante, formatoCorto, formatoLargo, hoyISO } from '@/lib/fechas';
import { enlaceDeWhatsApp, numeroDeWhatsApp } from '@/lib/mensajeCliente';
import type { AvisoCliente, Caso, MedioAviso, Problema } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

import { BotonSuave, Seccion } from './secciones';
import { color, radio } from './tema';
import { Aviso, Boton, Campo, Cargando, Casilla, Columnas, estilos, Etiqueta, Fila, Lista, Pantalla, Selector, TextoSuave, useEscritorio } from './ui';

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

const ETIQUETA: Record<Propuesta['clase'], { texto: string; tono: 'neutro' | 'primario' | 'urgente' }> = {
  delicado: { texto: 'Hablalo antes', tono: 'urgente' },
  movimiento: { texto: 'Novedad', tono: 'primario' },
  sin_novedades: { texto: 'Sin novedades', tono: 'neutro' },
  apagado: { texto: 'Avisos apagados', tono: 'neutro' },
};

const abrir = (caso?: string, modo?: 'pregunta') => router.push({ pathname: '/avisar', params: { caso: caso ?? '', modo: modo ?? '' } });

// --- En Hoy -----------------------------------------------------------------------

/** Cuántos se ven en Hoy; el resto, en «Avisar al cliente». */
const A_LA_VISTA = 4;

export function AvisosDeHoy() {
  const { datos, error } = useCarga(() => casosParaAvisar());
  if (error) return <Aviso texto={`No se pudo revisar a qué clientes avisarles: ${error}`} />;
  if (!datos || datos.length === 0) return null;
  const lista = aQuienAvisar(datos, hoyISO());
  return (
    <Lista titulo={lista.length > 0 ? `Avisar al cliente (${lista.length})` : 'Avisar al cliente'}>
      {lista.slice(0, A_LA_VISTA).map((x) => (
        <FilaPropuesta key={x.caso.id} x={x} onPress={() => abrir(x.caso.id)} />
      ))}
      <Fila>
        {lista.length === 0 ? <TextoSuave>Tus clientes están al día.</TextoSuave> : null}
        <View style={estilos.fila}>
          {lista.length > A_LA_VISTA ? <Boton titulo={`Ver los ${lista.length}`} variante="secundario" chico onPress={() => abrir()} /> : null}
          <Boton titulo="Responder una pregunta" variante="secundario" chico onPress={() => abrir(undefined, 'pregunta')} />
        </View>
      </Fila>
    </Lista>
  );
}

function FilaPropuesta({ x: { caso, propuesta }, elegida, onPress }: { x: CasoConPropuesta; elegida?: boolean; onPress: () => void }) {
  const e = ETIQUETA[propuesta.clase];
  return (
    <View style={elegida ? { backgroundColor: color.primarioSuave } : undefined}>
      <Fila onPress={onPress}>
        <Etiqueta texto={e.texto} tono={e.tono} />
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{propuesta.titulo}</Text>
        <TextoSuave>{[caso.clientes?.nombre, caso.titulo].filter(Boolean).join(' · ')}</TextoSuave>
      </Fila>
    </View>
  );
}

// --- En la ficha del caso ------------------------------------------------------------

export function AvisosDelCaso({
  caso,
  problema,
  avisos,
  accion,
}: {
  caso: Caso;
  problema: Problema | null;
  avisos: AvisoCliente[];
  accion: (f: () => Promise<unknown>) => Promise<void>;
}) {
  const [cambiando, setCambiando] = useState(false);
  const medio = medioDelCaso({ ...caso, problemas: problema ? [problema] : [] });
  const ultimo = avisos.find((a) => a.estado === 'mandado');
  const m = MEDIOS.find((x) => x.valor === medio);
  return (
    <Seccion titulo="Avisos al cliente">
      {medio === 'apagado' ? (
        <Aviso texto="Avisos apagados: parece un caso de violencia familiar. Acordá un medio seguro antes de escribirle." />
      ) : (
        <TextoSuave>
          {m?.titulo}
          {caso.medio_aviso_detalle ? `: ${caso.medio_aviso_detalle}` : ''}.{' '}
          {ultimo ? `Último aviso: ${formatoCorto(fechaDeInstante(ultimo.created_at))}.` : 'Todavía no le mandaste ningún aviso desde la app.'}
        </TextoSuave>
      )}
      {medio === 'apagado' || cambiando ? (
        <ElegirMedio
          caso={caso}
          onGuardar={async (v, detalle) => {
            await accion(() => guardarMedioDeAviso(caso.id, v, detalle));
            setCambiando(false);
          }}
          onCancelar={cambiando ? () => setCambiando(false) : undefined}
        />
      ) : (
        <>
          <View style={estilos.fila}>
            <Boton titulo="Avisarle" variante="secundario" chico onPress={() => abrir(caso.id)} />
            <Boton titulo="Responder una pregunta" variante="secundario" chico onPress={() => abrir(caso.id, 'pregunta')} />
          </View>
          <BotonSuave texto="Cambiar cómo le aviso" onPress={() => setCambiando(true)} />
        </>
      )}
    </Seccion>
  );
}

export function ElegirMedio({
  caso,
  onGuardar,
  onCancelar,
}: {
  caso: Pick<Caso, 'medio_aviso' | 'medio_aviso_detalle'>;
  onGuardar: (medio: MedioAviso, detalle: string | null) => Promise<void>;
  onCancelar?: () => void;
}) {
  const [medio, setMedio] = useState<MedioAviso | null>(caso.medio_aviso ?? null);
  const [detalle, setDetalle] = useState(caso.medio_aviso_detalle ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const elegido = MEDIOS.find((m) => m.valor === medio);
  const pideDetalle = medio === 'llamada' || medio === 'otro';
  return (
    <View style={{ gap: 10 }}>
      <Selector
        etiqueta="¿Cómo acordaron comunicarse?"
        opciones={MEDIOS.map((m) => ({ valor: m.valor, etiqueta: m.titulo }))}
        valor={medio}
        onCambio={(v) => {
          setMedio(v);
          setDetalle(v === caso.medio_aviso ? (caso.medio_aviso_detalle ?? '') : '');
          setError(null);
        }}
      />
      {elegido ? <TextoSuave>{elegido.detalle}.</TextoSuave> : null}
      {pideDetalle ? (
        <Campo
          etiqueta={medio === 'otro' ? 'Teléfono' : '¿Cuándo puede hablar?'}
          value={detalle}
          onChangeText={setDetalle}
          maxLength={200}
          placeholder={medio === 'otro' ? 'Con característica, por ejemplo 2901 555555' : 'Por ejemplo, de lunes a viernes de 9 a 11'}
          keyboardType={medio === 'otro' ? 'phone-pad' : 'default'}
        />
      ) : null}
      {error ? <Aviso texto={error} /> : null}
      <View style={estilos.fila}>
        <Boton
          titulo="Guardar"
          chico
          deshabilitado={!medio}
          cargando={guardando}
          onPress={async () => {
            if (medio === 'otro' && !numeroDeWhatsApp(detalle)) return setError('Escribí un celular con característica.');
            if (medio === 'llamada' && !detalle.trim()) return setError('Escribí cuándo puede hablar.');
            setGuardando(true);
            try {
              await onGuardar(medio!, pideDetalle ? detalle.trim() : null);
            } catch (e) {
              setError(mensajeDe(e));
            } finally {
              setGuardando(false);
            }
          }}
        />
        {onCancelar ? <Boton titulo="Cancelar" variante="suave" chico onPress={onCancelar} /> : null}
      </View>
    </View>
  );
}

// --- La pantalla -----------------------------------------------------------------------

export function AvisarCliente({ casoId, preguntando }: { casoId?: string; preguntando: boolean }) {
  const escritorio = useEscritorio();
  const { datos, error, cargando, recargar } = useCarga(() => casosParaAvisar());
  /** Lo último que se resolvió, para decirlo en el lugar del mensaje. */
  const [listo, setListo] = useState<{ casoId: string; texto: string } | null>(null);
  const hoy = hoyISO();
  const titulo = preguntando ? 'Responder una pregunta' : 'Avisar al cliente';

  if (!datos) {
    return (
      <Pantalla titulo={titulo}>
        {error ? <Aviso texto={error} /> : cargando ? <Cargando /> : <Aviso texto="Los avisos al cliente todavía no están activados en la base de datos." />}
      </Pantalla>
    );
  }

  const lista = aQuienAvisar(datos, hoy);
  // En la computadora siempre se ve uno al lado de la lista.
  const id = casoId || (escritorio && !preguntando ? (listo?.casoId ?? lista[0]?.caso.id) : undefined);
  const caso = datos.find((c) => c.id === id) ?? null;
  const ir = (c: string, modo: '' | 'pregunta') => {
    setListo(null);
    router.setParams({ caso: c, modo });
  };
  const alAnotar = async (texto: string) => {
    if (caso) setListo({ casoId: caso.id, texto });
    await recargar();
  };

  const panelLista = (
    <>
      <Lista titulo={lista.length > 0 ? `Para avisar (${lista.length})` : 'Para avisar'}>
        {lista.length === 0 ? (
          <Fila>
            <TextoSuave>Tus clientes están al día.</TextoSuave>
          </Fila>
        ) : null}
        {lista.map((x) => (
          <FilaPropuesta key={x.caso.id} x={x} elegida={escritorio && !preguntando && x.caso.id === id} onPress={() => ir(x.caso.id, '')} />
        ))}
      </Lista>
      {preguntando ? null : (
        <Seccion titulo="¿Te escribió un cliente?">
          <TextoSuave>Elegí qué te preguntó y la app arma la respuesta con los datos del caso.</TextoSuave>
          <View style={estilos.fila}>
            <Boton titulo="Responder una pregunta" variante="secundario" chico onPress={() => ir('', 'pregunta')} />
          </View>
        </Seccion>
      )}
    </>
  );

  let detalle = null;
  if (listo && caso?.id === listo.casoId) {
    detalle = (
      <Seccion titulo="Listo">
        <TextoSuave>{listo.texto}</TextoSuave>
        <BotonSuave
          texto="Ver el caso"
          onPress={() =>
            router.push(
              { pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId: caso.cliente_id, casoId: caso.id, vista: 'actuaciones' } },
              { withAnchor: true },
            )
          }
        />
      </Seccion>
    );
  } else if (preguntando) {
    detalle = <Preguntas key={caso?.id ?? ''} casos={datos} caso={caso} hoy={hoy} onCaso={(c) => ir(c, 'pregunta')} onAnotado={alAnotar} />;
  } else if (caso) {
    detalle = (
      <DetalleDeAviso
        key={caso.id}
        caso={caso}
        hoy={hoy}
        onAnotado={alAnotar}
        onMedio={async (m, d) => {
          await guardarMedioDeAviso(caso.id, m, d);
          await recargar();
        }}
        onPreguntar={() => ir(caso.id, 'pregunta')}
      />
    );
  } else if (casoId) {
    detalle = <Aviso texto="Ese caso está cerrado o no existe." />;
  }

  const soloDetalle = !escritorio && (preguntando || !!casoId);
  return (
    <Pantalla
      doble
      titulo={titulo}
      sobre={caso ? [caso.clientes?.nombre, caso.titulo].filter(Boolean).join(' · ') : formatoLargo(hoy)}
      vista={`${id ?? ''}-${preguntando}`}>
      {error ? <Aviso texto={error} /> : null}
      {soloDetalle ? (
        <>
          {detalle}
          <Boton titulo="Ver a quién avisarle" variante="secundario" onPress={() => ir('', '')} />
        </>
      ) : (
        <Columnas proporcion={0.8} izquierda={panelLista} derecha={escritorio ? detalle : null} />
      )}
    </Pantalla>
  );
}

function DetalleDeAviso({
  caso,
  hoy,
  onAnotado,
  onMedio,
  onPreguntar,
}: {
  caso: CasoParaAvisar;
  hoy: string;
  onAnotado: (texto: string) => Promise<void>;
  onMedio: (medio: MedioAviso, detalle: string | null) => Promise<void>;
  onPreguntar: () => void;
}) {
  const p = propuestaDeAviso(caso, hoy);
  if (!p) {
    return (
      <Seccion titulo="Está al día">
        <TextoSuave>No hay nada nuevo para avisarle. Si te preguntó algo, podés responderle con los datos del caso.</TextoSuave>
        <View style={estilos.fila}>
          <Boton titulo="Responder una pregunta" variante="secundario" chico onPress={onPreguntar} />
        </View>
      </Seccion>
    );
  }
  return (
    <>
      <Seccion titulo={p.titulo}>
        {motivosDelAviso(caso, p).map((m) => (
          <TextoSuave key={m}>{m}</TextoSuave>
        ))}
        {p.clase === 'apagado' ? (
          <>
            <TextoSuave>Preguntale en persona cómo prefiere que le avises. Hasta que lo elijas, la app no arma ningún mensaje para este caso.</TextoSuave>
            <ElegirMedio caso={caso} onGuardar={onMedio} />
          </>
        ) : null}
      </Seccion>
      {p.clase === 'delicado' && p.hecho ? <MejorLlamar caso={caso} hecho={p.hecho} /> : null}
      {p.clase === 'apagado' ? null : (
        <Mensaje
          caso={caso}
          base={armarAviso(caso, p, hoy)}
          clase={p.clase}
          hecho={p.hecho}
          rotulo={p.clase === 'delicado' ? 'Para mandarle después de hablar' : 'Mensaje para el cliente'}
          onAnotado={onAnotado}
        />
      )}
    </>
  );
}

/** Lo que conviene contarle por teléfono. Es para el abogado: no se manda. */
function MejorLlamar({ caso, hecho }: { caso: CasoParaAvisar; hecho: HechoAvisable }) {
  const plazos = plazosDelHecho(caso, hecho);
  const medio = medioDelCaso(caso);
  // Solo se ofrece llamar al número de la ficha si acordaron el medio de siempre o una llamada.
  const telefono = medio === 'whatsapp' || medio === 'llamada' ? caso.clientes?.telefono?.replace(/[^\d+]/g, '') : null;
  const linea = (titulo: string, texto: string) => (
    <Text key={titulo} style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
      <Text style={{ fontWeight: '700' }}>{titulo}: </Text>
      {texto}
    </Text>
  );
  return (
    <View style={{ gap: 10, padding: 16, borderRadius: radio.medio, borderWidth: 1, borderColor: color.urgenteBorde, backgroundColor: color.urgenteSuave }}>
      <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.urgente }}>
        {medio === 'persona' ? 'Mejor contáselo en persona' : 'Mejor hablarlo antes de escribirle'}
      </Text>
      {linea('Qué pasó', [hecho.titulo, hecho.descripcion].filter(Boolean).join('. '))}
      {plazos.length > 0
        ? plazos.map((v) => linea(v.titulo, `hasta el ${formatoCorto(v.fecha)}${v.norma ? ` (${v.norma})` : ''}`))
        : linea('Plazo', 'no hay ninguno agendado de esta notificación')}
      {plazos.length > 0 ? linea('Qué necesitás', 'que te diga qué quiere hacer') : null}
      {telefono ? (
        <View style={estilos.fila}>
          <Boton titulo="Llamar" chico onPress={() => Linking.openURL(`tel:${telefono}`).catch(() => undefined)} />
          <TextoSuave>{caso.clientes?.telefono}</TextoSuave>
        </View>
      ) : null}
    </View>
  );
}

const SIN_DATOS: DatosDeRespuesta = { quePaso: '', documentos: [], tieneQueIr: null };

function Preguntas({
  casos,
  caso,
  hoy,
  onCaso,
  onAnotado,
}: {
  casos: CasoParaAvisar[];
  caso: CasoParaAvisar | null;
  hoy: string;
  onCaso: (id: string) => void;
  onAnotado: (texto: string) => Promise<void>;
}) {
  const [busqueda, setBusqueda] = useState('');
  const [pregunta, setPregunta] = useState<IdPregunta | null>(null);
  const audiencia = caso ? hechosDelCaso(caso, hoy).find((h) => h.tipo === 'audiencia') : undefined;
  const [quePaso, setQuePaso] = useState(audiencia?.descripcion ?? '');
  const [marcados, setMarcados] = useState<string[]>([]);
  const [otros, setOtros] = useState('');
  const [tieneQueIr, setTieneQueIr] = useState<'si' | 'no' | null>(null);

  if (!caso) {
    const q = busqueda.trim().toLowerCase();
    const encontrados = casos.filter((c) => `${c.clientes?.nombre ?? ''} ${c.titulo}`.toLowerCase().includes(q));
    return (
      <>
        <Campo etiqueta="¿Qué cliente te escribió?" value={busqueda} onChangeText={setBusqueda} placeholder="Nombre del cliente o del caso" />
        <Lista>
          {encontrados.length === 0 ? (
            <Fila>
              <TextoSuave>No hay casos abiertos con ese nombre.</TextoSuave>
            </Fila>
          ) : null}
          {encontrados.slice(0, 20).map((c) => (
            <Fila key={c.id} onPress={() => onCaso(c.id)}>
              <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{c.clientes?.nombre ?? c.titulo}</Text>
              <TextoSuave>{c.titulo}</TextoSuave>
            </Fila>
          ))}
        </Lista>
      </>
    );
  }

  if (medioDelCaso(caso) === 'apagado') {
    return <Aviso texto="Los avisos de este caso están apagados: parece de violencia familiar. Antes de contestarle, elegí un medio seguro en el caso, en Actuaciones." />;
  }

  const datos: DatosDeRespuesta = {
    ...SIN_DATOS,
    quePaso,
    documentos: [...marcados, ...otros.split('\n').map((x) => x.trim()).filter(Boolean)],
    tieneQueIr: tieneQueIr && tieneQueIr === 'si',
  };
  const r = pregunta ? responder(caso, pregunta, datos, hoy) : null;
  const posibles = documentosDelAnalisis(caso);
  return (
    <>
      <Seccion titulo="¿Qué te preguntó?">
        <Selector opciones={PREGUNTAS.map((p) => ({ valor: p.id, etiqueta: p.texto }))} valor={pregunta} onCambio={setPregunta} />
        {r?.pide === 'que_paso' ? (
          <Campo
            etiqueta="¿Qué pasó en la audiencia?"
            value={quePaso}
            onChangeText={setQuePaso}
            multiline
            maxLength={2000}
            placeholder="No hubo acuerdo y se fijó fecha para los testigos"
            ayuda={audiencia && !audiencia.descripcion ? 'También queda en la audiencia, en Actuaciones: no lo escribís dos veces.' : undefined}
          />
        ) : null}
        {r?.pide === 'documentos' ? (
          <>
            {posibles.length > 0 ? <TextoSuave>Los que nombra el análisis. Marcá los que le falta traer.</TextoSuave> : null}
            {posibles.map((d) => (
              <Casilla
                key={d}
                texto={d}
                marcada={marcados.includes(d)}
                onCambio={(v) => setMarcados(v ? [...marcados, d] : marcados.filter((x) => x !== d))}
              />
            ))}
            <Campo etiqueta={posibles.length > 0 ? 'Otros (uno por línea)' : '¿Qué documentos? (uno por línea)'} value={otros} onChangeText={setOtros} multiline maxLength={2000} />
          </>
        ) : null}
        {r?.pide === 'tiene_que_ir' ? (
          <Selector
            etiqueta="¿Tiene que ir?"
            opciones={[
              { valor: 'si' as const, etiqueta: 'Sí' },
              { valor: 'no' as const, etiqueta: 'No' },
            ]}
            valor={tieneQueIr}
            onCambio={setTieneQueIr}
          />
        ) : null}
      </Seccion>
      {r ? (
        <Mensaje
          key={pregunta}
          caso={caso}
          base={r.texto}
          clase="respuesta"
          hecho={r.hecho}
          rotulo="Tu respuesta"
          origen={r.origen}
          antes={async () => {
            if (pregunta === 'que_paso' && audiencia && !audiencia.descripcion && quePaso.trim()) {
              await completarAudiencia(audiencia.clave.slice(2), quePaso.trim());
            }
          }}
          onAnotado={onAnotado}
        />
      ) : null}
    </>
  );
}

/** El mensaje, que se puede corregir, y cómo sale según lo acordado con el cliente. */
export function Mensaje({
  caso,
  base,
  clase,
  hecho,
  rotulo,
  origen,
  antes,
  onAnotado,
}: {
  caso: Parameters<typeof envioPara>[0] & { id: string };
  base: string;
  clase: AvisoCliente['clase'];
  hecho: Pick<HechoAvisable, 'clave'> | null;
  rotulo: string;
  origen?: string;
  /** Lo que hay que guardar en el caso junto con el aviso. */
  antes?: () => Promise<void>;
  onAnotado: (texto: string) => Promise<void>;
}) {
  const escritorio = useEscritorio();
  const envio = envioPara(caso, base);
  /** El texto corregido a mano, y el que había propuesto la app en ese momento. */
  const [propio, setPropio] = useState<{ texto: string; de: string } | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!envio) return null;
  const texto = propio && propio.de === envio.texto ? propio.texto : envio.texto;
  const incompleto = !texto.trim() || texto.includes(FALTA);

  async function anotar(estado: AvisoCliente['estado']) {
    setOcupado(true);
    setError(null);
    try {
      if (estado === 'mandado') await antes?.();
      await anotarAviso({ caso_id: caso.id, clase, hecho: hecho?.clave ?? null, estado, texto: estado === 'mandado' ? texto.trim() : null });
      await onAnotado(
        estado === 'mandado'
          ? 'Quedó anotado en las actuaciones del caso.'
          : 'Esta vez no le avisás. La app te lo vuelve a proponer cuando haya un movimiento, o en 15 días si no hay ninguno.',
      );
    } catch (e) {
      setError(mensajeDe(e));
      setOcupado(false);
    }
  }

  if (abierto) {
    return (
      <Seccion titulo="¿Lo mandaste?">
        <TextoSuave>La app no puede ver si lo mandaste. Si decís que sí, queda anotado en el caso.</TextoSuave>
        {error ? <Aviso texto={error} /> : null}
        <View style={estilos.fila}>
          <Boton titulo="Sí, lo mandé" chico cargando={ocupado} onPress={() => anotar('mandado')} />
          <Boton titulo="Todavía no" variante="secundario" chico deshabilitado={ocupado} onPress={() => setAbierto(false)} />
        </View>
      </Seccion>
    );
  }

  const contar = envio.modo === 'contar';
  return (
    <Seccion titulo={contar ? 'Qué contarle' : rotulo}>
      {envio.aclaracion ? <Aviso texto={envio.aclaracion} tono="primario" /> : null}
      <Campo
        etiqueta={contar ? 'Podés corregirlo: queda anotado en el caso' : 'Podés corregirlo antes de mandarlo'}
        value={texto}
        onChangeText={(t) => {
          setCopiado(false);
          setPropio({ texto: t, de: envio.texto });
        }}
        multiline
        maxLength={8000}
        style={{ minHeight: envio.modo === 'whatsapp' && envio.texto.length < 60 ? 60 : escritorio ? 230 : 290 }}
      />
      {origen && medioDelCaso(caso) !== 'otro' ? <TextoSuave>{origen}</TextoSuave> : null}
      {texto.includes(FALTA) ? <TextoSuave>Completá lo que falta para poder mandarlo.</TextoSuave> : null}
      {error ? <Aviso texto={error} /> : null}
      <View style={estilos.fila}>
        {envio.modo === 'contar' ? (
          <Boton titulo="Ya se lo conté" chico deshabilitado={incompleto} cargando={ocupado} onPress={() => anotar('mandado')} />
        ) : (
          <>
            <Boton
              titulo="Abrir WhatsApp"
              chico
              deshabilitado={incompleto || ocupado}
              onPress={async () => {
                setError(null);
                // Se abre antes de cualquier espera: si no, el navegador bloquea la ventana.
                try {
                  await Linking.openURL(enlaceDeWhatsApp(envio.telefono, texto.trim()));
                  setAbierto(true);
                } catch {
                  setError('No se pudo abrir WhatsApp. Copiá el mensaje y mandalo desde ahí.');
                }
              }}
            />
            <Boton
              titulo={copiado ? 'Copiado' : 'Copiar'}
              variante="secundario"
              chico
              deshabilitado={incompleto || ocupado}
              onPress={async () => {
                try {
                  await Clipboard.setStringAsync(texto.trim());
                  setCopiado(true);
                } catch {
                  setError('No se pudo copiar. Seleccioná el texto y copialo a mano.');
                }
              }}
            />
            {copiado ? <Boton titulo="Ya lo mandé" variante="secundario" chico cargando={ocupado} onPress={() => anotar('mandado')} /> : null}
          </>
        )}
        {clase === 'respuesta' ? null : (
          <Boton titulo="No avisar esta vez" variante="suave" chico deshabilitado={ocupado} onPress={() => anotar('omitido')} />
        )}
      </View>
      {esCasoProtegido(caso) && medioDelCaso(caso) === 'whatsapp' ? (
        <TextoSuave>Elegiste su WhatsApp de siempre. Si la situación cambió, cambialo en el caso, en Actuaciones.</TextoSuave>
      ) : null}
    </Seccion>
  );
}
