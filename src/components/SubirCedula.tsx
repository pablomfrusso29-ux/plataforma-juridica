import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useRef, useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Etiqueta, Rotulo, Selector, Subtitulo, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import { ZonaParaSoltar } from '@/components/ZonaParaSoltar';
import {
  convieneLeer,
  estadoDeLosEnlaces,
  nombrarResoluciones,
  OTRO_ARCHIVO,
  resolucionesSinLeer,
  sinIdentificar,
  sumarArchivos,
  type Sumado,
} from '@/lib/cedula/archivos-sumados';
import { avisosPara, type LecturaCedula } from '@/lib/cedula/lectura';
import type { ArchivoCompartido } from '@/lib/compartido';
import { leerCedula } from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { GASTOS } from '@/lib/saldoIA';
import { confirmarGasto } from '@/lib/useSaldoIA';

/** Los que lee el servidor en un mismo pedido. */
const MAX_ARCHIVOS = 6;

/** Es lo primero que se pregunta: de eso depende qué hay que subir. */
export type ComoLlego = 'electronica' | 'papel';

/** Lo que parece por el archivo. Null si no se sabe. */
export function comoParece(l: LecturaCedula): ComoLlego | null {
  if (l.electronica || l.archivos.length > 0) return 'electronica';
  return l.medio === 'cedula_papel' ? 'papel' : null;
}

/** Elige y lee los archivos: la cédula y, después, lo que se le suma. */
export function useLectorDeCedula({
  inicial,
  lectura,
  leidos,
  comoLlego,
  provincias,
  alLeer,
}: {
  /** Archivo que llegó con «Compartir» desde otra app. */
  inicial?: ArchivoCompartido | null;
  /** Lo último que se leyó. */
  lectura: LecturaCedula | null;
  /** Los archivos de esa lectura. */
  leidos: ArchivoCompartido[];
  comoLlego: ComoLlego | null;
  /** Donde trabaja el abogado. */
  provincias: string[];
  /** `suma`: es la misma cédula, con otro archivo más. */
  alLeer: (l: LecturaCedula, archivos: ArchivoCompartido[], suma: boolean) => void;
}) {
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nombre, setNombre] = useState<string | null>(null);
  /** Lo que se subió además de la cédula, leído o no. */
  const [sumados, setSumados] = useState<Sumado[]>([]);
  const yaLeido = useRef(false);
  const enCurso = useRef<AbortController | null>(null);
  const enlaces = comoLlego === 'electronica' ? (lectura?.archivos ?? []) : [];
  const yaLeidos = leidos.map((a) => a.uri);
  const cedula = leidos.filter((a) => !sumados.some((s) => s.archivo.uri === a.uri));

  /** El primero es la cédula. */
  async function leer(archivos: ArchivoCompartido[], suma: boolean) {
    if (!(await confirmarGasto(GASTOS.cedula))) return;
    setError(null);
    setLeyendo(true);
    setNombre(archivos.length > 1 ? `${archivos.length} archivos` : archivos[0].name);
    const pedido = new AbortController();
    enCurso.current = pedido;
    try {
      const l = await leerCedula(archivos, provincias, pedido.signal);
      if (!pedido.signal.aborted) alLeer(l, archivos, suma);
    } catch (e) {
      if (!pedido.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (enCurso.current === pedido) setLeyendo(false);
    }
  }

  useEffect(() => {
    if (inicial && !lectura && !yaLeido.current) {
      yaLeido.current = true;
      void leer([inicial], false);
    }
    // Solo al montar, con el archivo compartido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Deja de esperar: lo que llegue después no pisa lo que se completa a mano. */
  function cancelar() {
    enCurso.current?.abort();
    enCurso.current = null;
    setLeyendo(false);
  }

  const muchos = `Se pueden leer hasta ${MAX_ARCHIVOS} archivos juntos, contando la cédula.`;

  /** La cédula, para empezar de nuevo. La electrónica es un solo PDF. */
  async function abrir(archivos: ArchivoCompartido[]) {
    if (comoLlego === 'electronica' && archivos.length > 1) return setError('Subí primero solo la cédula. Lo que trae se suma en el paso 2.');
    if (archivos.length > MAX_ARCHIVOS) return setError(muchos);
    await leer(archivos, false);
  }

  async function cambiarSumados(lista: Sumado[], leerYa = convieneLeer(enlaces, lista, yaLeidos)) {
    if (cedula.length + lista.length > MAX_ARCHIVOS) return setError(muchos);
    setError(null);
    setSumados(lista);
    if (leerYa) await leer([...cedula, ...lista.map((s) => s.archivo)], true);
  }

  return {
    leyendo,
    nombre,
    error,
    cancelar,
    abrir,
    elegir: async () => {
      const a = await pedirArchivos(comoLlego !== 'electronica');
      if (a) await abrir(a);
    },
    enlaces: estadoDeLosEnlaces(enlaces, sumados, yaLeidos),
    porIdentificar: sinIdentificar(enlaces, sumados),
    sinLeer: sumados.filter((s) => !yaLeidos.includes(s.archivo.uri)),
    sumados,
    /** `es`: el enlace al que corresponde, si se subió desde su renglón. */
    sumar: (archivos: ArchivoCompartido[], es: string | null = null) => cambiarSumados(sumarArchivos(enlaces, sumados, archivos, es)),
    elegirParaSumar: async (es: string | null = null) => {
      const a = await pedirArchivos(!es);
      if (a) await cambiarSumados(sumarArchivos(enlaces, sumados, a, es));
    },
    identificar: (uri: string, es: string) => cambiarSumados(sumados.map((s) => (s.archivo.uri === uri ? { ...s, es } : s))),
    quitar: (uri: string) => cambiarSumados(sumados.filter((s) => s.archivo.uri !== uri), false),
    leerLoSumado: () => cambiarSumados(sumados, true),
  };
}
export type LectorDeCedula = ReturnType<typeof useLectorDeCedula>;

async function pedirArchivos(varios: boolean): Promise<ArchivoCompartido[] | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: varios });
  if (r.canceled || !r.assets[0]) return null;
  return r.assets.map((a) => ({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? null, size: a.size ?? null }));
}

const NOMBRE_DE: Record<ComoLlego, string> = { electronica: 'electrónica', papel: 'en papel' };

/** Lo primero de la pantalla. */
export function PreguntaComoLlego({ valor, onCambio, parece }: { valor: ComoLlego | null; onCambio: (v: ComoLlego) => void; /** Lo que se ve en el archivo. */ parece: ComoLlego | null }) {
  return (
    <Tarjeta style={{ gap: 12 }}>
      <Subtitulo>¿Cómo te llegó la cédula?</Subtitulo>
      <Selector
        opciones={[
          { valor: 'electronica', etiqueta: 'Electrónica' },
          { valor: 'papel', etiqueta: 'En papel' },
        ]}
        valor={valor}
        onCambio={(v) => v && onCambio(v)}
      />
      {valor && parece && parece !== valor ? (
        <View style={{ gap: 8, alignItems: 'flex-start' }}>
          <Aviso texto={`Elegiste «${NOMBRE_DE[valor]}», pero el archivo parece una cédula ${NOMBRE_DE[parece]}. De eso depende desde cuándo corre el plazo.`} />
          <Boton titulo={`Es ${NOMBRE_DE[parece]}`} variante="secundario" chico onPress={() => onCambio(parece)} />
        </View>
      ) : null}
    </Tarjeta>
  );
}

function Leyendo({ lector }: { lector: LectorDeCedula }) {
  if (!lector.leyendo) return lector.error ? <Aviso texto={lector.error} /> : null;
  return (
    <View style={{ gap: 6, alignItems: 'flex-start' }}>
      <TextoSuave chico>Leyendo {lector.nombre ?? 'la cédula'}… Puede tardar hasta dos minutos.</TextoSuave>
      <Boton titulo="Cancelar y completar a mano" variante="texto" chico onPress={lector.cancelar} />
    </View>
  );
}

/**
 * La IA del servidor lee la cédula (PDF o foto) y la pantalla completa el
 * expediente, qué se notifica y la fecha. El abogado revisa todo antes de
 * agendar; el vencimiento lo calcula siempre el motor de plazos.
 */
export function SubirCedula({ lector, lectura, comoLlego, sigue }: { lector: LectorDeCedula; lectura: LecturaCedula | null; comoLlego: ComoLlego | null; /** Debajo va lo que se le suma, que muestra el avance y el error. */ sigue: boolean }) {
  const escritorio = useEscritorio();
  const electronica = comoLlego === 'electronica';
  const cual = electronica ? 'el PDF' : 'el PDF o las fotos';
  if (lectura) {
    return (
      <Tarjeta style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <Subtitulo>{electronica ? '1. La cédula' : 'La cédula'}</Subtitulo>
          <Etiqueta texto="Leída" tono="ok" />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Leer otra cédula" variante="texto" chico deshabilitado={lector.leyendo} onPress={lector.elegir} />
        </View>
        {sigue ? null : <Leyendo lector={lector} />}
      </Tarjeta>
    );
  }
  return (
    <Tarjeta style={{ gap: 10 }}>
      <Subtitulo>{electronica ? '1. Subí la cédula' : 'Subí la cédula completa'}</Subtitulo>
      <TextoSuave chico>
        {electronica ? 'El PDF que da el sistema del juzgado. Si trae otros archivos, te los pedimos en el paso siguiente.' : 'Un solo PDF con todo, o una foto por hoja, con la resolución y las copias que vinieron.'} La IA completa lo de abajo y vos lo revisás. Los archivos no se guardan.
      </TextoSuave>
      <ZonaParaSoltar alSoltar={lector.abrir} inactiva={lector.leyendo}>
        {escritorio ? <TextoSuave chico>Arrastrá acá {cual}, o buscalo en tu computadora.</TextoSuave> : null}
        <Boton titulo={electronica ? 'Elegir el PDF' : 'Elegir PDF o fotos'} chico cargando={lector.leyendo} onPress={lector.elegir} />
      </ZonaParaSoltar>
      <Leyendo lector={lector} />
      <TextoSuave chico>Si no la tenés a mano, completá los datos abajo.</TextoSuave>
    </Tarjeta>
  );
}

const ESTADO = {
  leido: { texto: 'Leída', tono: 'ok' },
  listo: { texto: 'Subida, sin leer', tono: 'primario' },
  falta: { texto: 'Falta subir', tono: 'urgente' },
} as const;

/** Lo que se le suma a la cédula: lo que la electrónica trae como enlace, o la resolución que falta. */
export function ArchivosDeLaCedula({ lector, comoLlego, falta }: { lector: LectorDeCedula; comoLlego: ComoLlego | null; /** Si no se encontró ningún plazo. */ falta: 'aparte' | 'ninguno' | null }) {
  const escritorio = useEscritorio();
  const { enlaces, porIdentificar, sinLeer, sumados, leyendo } = lector;
  const electronica = comoLlego === 'electronica';
  const pendientes = resolucionesSinLeer(enlaces);
  const conResoluciones = enlaces.some((e) => e.clase === 'resolucion');
  const libres = enlaces.filter((e) => e.estado === 'falta');
  return (
    <Tarjeta urgente={pendientes.length > 0 || falta !== null} style={{ gap: 12 }}>
      <Subtitulo>{enlaces.length ? '2. Subí los archivos que trae' : `${electronica ? '2. ' : ''}${falta ? 'Falta la resolución' : 'Si trae otros archivos, sumalos'}`}</Subtitulo>
      <TextoSuave chico>
        {enlaces.length
          ? pendientes.length || !conResoluciones
            ? `Vienen como enlaces y la app no los puede abrir, porque Kayen pide tu usuario. Abrí cada uno, bajá el PDF y subilo acá.${conResoluciones ? ' Las resoluciones dicen los plazos; las copias son opcionales.' : ''}`
            : `Ya leímos ${enlaces.filter((e) => e.clase === 'resolucion').length > 1 ? 'las resoluciones' : 'la resolución'}.${libres.length ? ' Las copias son opcionales.' : ''}`
          : falta === 'aparte'
            ? 'La cédula no dice el plazo. Suele estar en la resolución que la acompaña: sumala acá y lo leemos.'
            : 'Por ejemplo, la resolución o la demanda. Lo que ya completaste queda como está.'}
      </TextoSuave>
      {falta === 'ninguno' ? <Aviso texto="No encontramos ningún plazo en lo que subiste. Fijate si falta la resolución que lo fija; si no, escribí vos los días." /> : null}

      {enlaces.map((e) => {
        const opcional = e.clase === 'copia' && e.estado === 'falta';
        const t = ESTADO[e.estado];
        return (
          <View key={e.url} style={{ gap: 8, borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{e.nombre}</Text>
              <Etiqueta texto={opcional ? 'Opcional' : t.texto} tono={opcional ? 'neutro' : t.tono} />
              {e.archivo ? <TextoSuave chico>{e.archivo}</TextoSuave> : null}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Boton titulo="Abrir en Kayen" accesible={`Abrir ${e.nombre} en Kayen`} variante="secundario" chico onPress={() => Linking.openURL(e.url)} />
              <Boton titulo={e.archivo ? 'Cambiar' : 'Subir'} accesible={`${e.archivo ? 'Cambiar' : 'Subir'} ${e.nombre}`} variante="secundario" chico deshabilitado={leyendo} onPress={() => lector.elegirParaSumar(e.url)} />
            </View>
          </View>
        );
      })}

      {porIdentificar.map((s) => (
        <Selector
          key={s.archivo.uri}
          etiqueta={`¿Cuál es «${s.archivo.name}»?`}
          opciones={[...libres.map((e) => ({ valor: e.url, etiqueta: e.nombre })), { valor: OTRO_ARCHIVO, etiqueta: 'Otra cosa' }]}
          valor={null}
          onCambio={(v) => v && lector.identificar(s.archivo.uri, v)}
        />
      ))}

      {libres.length > 0 || !enlaces.length ? (
        <ZonaParaSoltar alSoltar={(a) => lector.sumar(a)} inactiva={leyendo}>
          <TextoSuave chico>{escritorio ? 'Arrastrá acá los PDF, todos juntos, o buscalos en tu computadora.' : 'Podés elegir varios juntos.'}</TextoSuave>
          <Boton titulo="Elegir archivos" variante="secundario" chico deshabilitado={leyendo} onPress={() => lector.elegirParaSumar()} />
        </ZonaParaSoltar>
      ) : null}

      {!enlaces.length || sumados.some((s) => s.es === OTRO_ARCHIVO)
        ? sumados
            .filter((s) => !enlaces.length || s.es === OTRO_ARCHIVO)
            .map((s) => (
              <View key={s.archivo.uri} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <TextoSuave chico>{s.archivo.name}</TextoSuave>
                {sinLeer.includes(s) ? <Boton titulo="Quitar" accesible={`Quitar ${s.archivo.name}`} variante="texto" chico deshabilitado={leyendo} onPress={() => lector.quitar(s.archivo.uri)} /> : <Etiqueta texto="Leído" tono="ok" />}
              </View>
            ))
        : null}

      {sinLeer.length > 0 && !leyendo ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo={sinLeer.length === 1 ? 'Leer el que subí' : `Leer los ${sinLeer.length} que subí`} chico onPress={lector.leerLoSumado} />
        </View>
      ) : null}
      <Leyendo lector={lector} />
      {pendientes.length > 0 ? <TextoSuave chico>Podés seguir sin {nombrarResoluciones(pendientes)}, pero puede haber plazos que no veas acá.</TextoSuave> : null}
    </Tarjeta>
  );
}

/** Lo que salió de los archivos, para compararlo con el papel. */
export function LoQueLeimos({ lectura, esDeTdf }: { lectura: LecturaCedula; /** Las reglas y los avisos de la lectura son de Tierra del Fuego: en otra provincia no se muestran. */ esDeTdf: boolean }) {
  const [conDetalle, setConDetalle] = useState(false);
  return (
    <Tarjeta style={{ gap: 8 }}>
      <Subtitulo>Lo que leímos</Subtitulo>
      <View style={{ gap: 2 }}>
        <Rotulo>Fecha de notificación leída</Rotulo>
        <Text style={{ fontSize: 14, color: color.texto }}>
          {lectura.fechaNotificacion ? formatoCorto(lectura.fechaNotificacion) : lectura.fechaDisponible ? `Quedó disponible el ${formatoCorto(lectura.fechaDisponible)}` : 'La cédula no la dice'}
          {lectura.fechaEmision ? ` (cédula emitida el ${formatoCorto(lectura.fechaEmision)})` : ''}
        </Text>
      </View>
      {lectura.queSeNotifica ? (
        <View style={{ gap: 2 }}>
          <Rotulo>Qué se notifica</Rotulo>
          <Text style={{ fontSize: 14, color: color.texto }}>{lectura.queSeNotifica}</Text>
          {lectura.plazoEnDocumento ? (
            <TextoSuave chico>Plazo que menciona la cédula: {lectura.plazoEnDocumento}</TextoSuave>
          ) : null}
        </View>
      ) : null}
      {!esDeTdf && lectura.reglaDeOtra ? (
        <TextoSuave chico>
          Plazo propuesto: {lectura.reglaDeOtra.titulo}. {lectura.porQueRegla}
        </TextoSuave>
      ) : null}
      {lectura.regla && esDeTdf ? (
        <TextoSuave chico>
          Plazo propuesto: {lectura.regla.titulo}. {lectura.porQueRegla}
        </TextoSuave>
      ) : null}
      {avisosPara(lectura.avisos, esDeTdf).map((a) => (
        <Aviso key={a} texto={a} tono="primario" />
      ))}
      {conDetalle ? (
        <View style={{ gap: 8 }}>
          {lectura.datos.map((d) => (
            <View key={d.etiqueta} style={{ gap: 2 }}>
              <Rotulo>{d.etiqueta}</Rotulo>
              <Text style={{ fontSize: 14, color: color.texto }}>{d.valor}</Text>
            </View>
          ))}
          {lectura.fragmentos.length > 0 ? (
            <View style={{ gap: 4 }}>
              <Rotulo>Fragmentos de la cédula</Rotulo>
              {lectura.fragmentos.map((f) => (
                <Text key={f} style={{ fontSize: 13, color: color.textoSuave, fontStyle: 'italic' }}>
                  «{f}»
                </Text>
              ))}
            </View>
          ) : null}
          {lectura.observaciones ? (
            <View style={{ gap: 2 }}>
              <Rotulo>Observaciones de la IA</Rotulo>
              <TextoSuave chico>{lectura.observaciones}</TextoSuave>
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo={conDetalle ? 'Ocultar el detalle' : 'Ver todo lo que se leyó'} variante="texto" chico onPress={() => setConDetalle(!conDetalle)} />
      </View>
    </Tarjeta>
  );
}
