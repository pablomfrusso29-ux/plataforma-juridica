// «Falta este»: al pie de cada reclamo, el abogado suma un fallo o una norma que
// el análisis no trajo. Lo busca en la Biblioteca, sube el PDF o lo anota para
// conseguirlo. Lo anotado sin PDF no se puede citar.
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icono } from '@/components/Icono';
import { BotonSuave, Item } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Casilla, Etiqueta, Selector, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { ZonaParaSoltar } from '@/components/ZonaParaSoltar';
import type { ArchivoCompartido } from '@/lib/compartido';
import { decidirFuente } from '@/lib/datos';
import {
  claveDeHallada,
  conLectura,
  faltaParaCitar,
  fechaMal,
  normasQueCoinciden,
  numeroDeArticulo,
  SIN_DATOS,
  yaEsta,
  type ClaseFaltante,
  type DatosDeCita,
  type Faltante,
  type Hallada,
  type NormaElegible,
  type PosicionFaltante,
} from '@/lib/faltaEste';
import { borrarPdf, buscarArticuloFaltante, buscarFalloFaltante, leerPdf, normasParaElegir, quitarFaltante, subirPdf, sumarFaltante } from '@/lib/faltantes';
import { formatoCorto, leerFecha } from '@/lib/fechas';
import { GASTOS } from '@/lib/saldoIA';
import { NOMBRE_POSICION, type FuenteProblema } from '@/lib/tipos';
import { confirmarGasto, refrescarSaldo } from '@/lib/useSaldoIA';

import type { LecturaDeFuente } from '../../../supabase/functions/_shared/fuente-propia';

import { Negrita, Parrafo } from './piezas';

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));
const resumen = (t: string, largo = 260) => (t.length > largo ? `${t.slice(0, largo).trimEnd()}…` : t);

type Comun = {
  problemaId: string;
  /** Null en un caso de un solo reclamo. */
  reclamo: string | null;
  fuentes: FuenteProblema[];
  onVer: (f: FuenteProblema) => void;
  recargar: () => Promise<unknown>;
};

/** Los sumados y pendientes de un reclamo, con el botón para sumar otro. */
export function FaltaEste({ lista, sinBoton, ...comun }: Comun & { lista: Faltante[]; /** Solo para mostrar los que quedaron de antes. */ sinBoton?: boolean }) {
  const [abierto, setAbierto] = useState<'nuevo' | Faltante | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (sinBoton && lista.length === 0) return null;
  const quitar = async (f: Faltante) => {
    setError(null);
    try {
      await quitarFaltante(f.id);
      await comun.recargar();
    } catch (e) {
      setError(mensaje(e));
    }
  };
  return (
    <Item>
      <View style={{ gap: 12 }}>
        {lista.map((f) => {
          const fuente = comun.fuentes.find((x) => x.id === f.problema_fuente_id);
          const pendiente = f.estado === 'pendiente';
          const detalle = [f.organismo, formatoCorto(f.fecha), f.identificador ? `${f.clase === 'Fallos' ? 'expte.' : 'art.'} ${f.identificador}` : null].filter(Boolean).join(' · ');
          return (
            <View key={f.id} style={{ gap: 6, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficieSuave }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <Etiqueta texto={pendiente ? 'Falta conseguir' : !fuente || fuente.decision === 'descartada' ? 'No se usa' : 'Lo sumaste vos'} tono={pendiente ? 'urgente' : fuente && fuente.decision !== 'descartada' ? 'primario' : 'neutro'} />
                <Etiqueta texto={NOMBRE_POSICION[f.posicion]} tono={f.posicion === 'a_favor' ? 'ok' : 'urgente'} />
              </View>
              <Text selectable style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>
                {f.titulo}
              </Text>
              {detalle ? <TextoSuave chico>{detalle}</TextoSuave> : null}
              {f.nota ? <TextoSuave>{f.nota}</TextoSuave> : null}
              {pendiente ? <TextoSuave chico>No se cita hasta que tengas el documento.</TextoSuave> : null}
              <View style={estilos.fila}>
                {pendiente ? <BotonSuave texto="Ya lo tengo" accesible={`Ya lo tengo: ${f.titulo}`} onPress={() => setAbierto(f)} /> : null}
                {fuente ? <BotonSuave texto="Leer el documento" accesible={`Leer: ${f.titulo}`} onPress={() => comun.onVer(fuente)} /> : null}
                <BotonBorrar titulo={pendiente ? 'Borrar' : 'Quitar'} onConfirmar={() => quitar(f)} />
              </View>
            </View>
          );
        })}
        {error ? <Aviso texto={error} /> : null}
        {sinBoton ? null : (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Falta este" accesible={comun.reclamo ? `Falta este, en ${comun.reclamo}` : undefined} icono="sumar" variante="secundario" chico onPress={() => setAbierto('nuevo')} />
            </View>
            <TextoSuave chico>¿Conocés un fallo o una norma que el análisis no trajo? Sumalo acá.</TextoSuave>
          </View>
        )}
      </View>
      {abierto ? <Ventana {...comun} pendiente={abierto === 'nuevo' ? null : abierto} onCerrar={() => setAbierto(null)} /> : null}
    </Item>
  );
}

type Subido = { nombre: string; estado: 'subiendo' | 'leyendo' | 'listo'; ruta: string | null; lectura: LecturaDeFuente | null; aviso: string | null };

function Ventana({ problemaId, reclamo, fuentes, recargar, pendiente, onCerrar }: Comun & { /** El que se había anotado y ahora se consiguió. */ pendiente: Faltante | null; onCerrar: () => void }) {
  const ancha = useEscritorio();
  const [clase, setClase] = useState<ClaseFaltante>(pendiente?.clase ?? 'Fallos');
  const [elegida, setElegida] = useState<Hallada | null>(null);
  /** El formulario de la cita: con el PDF, o para anotarlo sin él. */
  const [aMano, setAMano] = useState(false);
  const [pdf, setPdf] = useState<Subido | null>(null);
  const [datos, setDatos] = useState<DatosDeCita>(
    pendiente
      ? { titulo: pendiente.titulo, organismo: pendiente.organismo ?? '', fecha: formatoCorto(pendiente.fecha), identificador: pendiente.identificador ?? '', regla: '' }
      : SIN_DATOS,
  );
  const [conPasaje, setConPasaje] = useState(true);
  const [posicion, setPosicion] = useState<PosicionFaltante>(pendiente?.posicion ?? 'a_favor');
  const [nota, setNota] = useState(pendiente?.nota ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // El PDF que se subió y todavía no quedó en el análisis: si se cierra o se cambia, se borra.
  const suelto = useRef<string | null>(null);
  const turno = useRef(0);
  const soltar = () => {
    turno.current++;
    if (suelto.current) void borrarPdf(suelto.current);
    suelto.current = null;
  };
  useEffect(
    () => () => {
      turno.current++;
      if (suelto.current) void borrarPdf(suelto.current);
    },
    [],
  );

  const poner = (d: Partial<DatosDeCita>) => {
    setDatos((x) => ({ ...x, ...d }));
    setError(null);
  };
  const formulario = aMano || !!pdf;
  const volver = () => {
    soltar();
    setPdf(null);
    setAMano(false);
    setElegida(null);
    setError(null);
  };

  const recibir = async (a: ArchivoCompartido) => {
    soltar();
    const mio = turno.current;
    const sigue = () => mio === turno.current;
    setError(null);
    setPdf({ nombre: a.name, estado: 'subiendo', ruta: null, lectura: null, aviso: null });
    let ruta: string;
    try {
      ruta = await subirPdf(a);
    } catch (e) {
      if (!sigue()) return;
      setPdf(null);
      setError(mensaje(e));
      return;
    }
    if (!sigue()) return void borrarPdf(ruta);
    suelto.current = ruta;
    const listo = (lectura: LecturaDeFuente | null, aviso: string | null) => setPdf({ nombre: a.name, estado: 'listo', ruta, lectura, aviso });
    if (!(await confirmarGasto(GASTOS.fuente))) {
      if (sigue()) listo(null, 'Completá los datos a mano.');
      return;
    }
    if (!sigue()) return;
    setPdf({ nombre: a.name, estado: 'leyendo', ruta, lectura: null, aviso: null });
    try {
      const l = await leerPdf({ archivo: ruta, clase, problemaId, reclamo, articulo: datos.identificador });
      if (!sigue()) return;
      setDatos((d) => conLectura(d, l));
      listo(l, null);
    } catch (e) {
      if (sigue()) listo(null, mensaje(e));
    } finally {
      refrescarSaldo();
    }
  };

  const elegirArchivo = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
      if (r.canceled) return;
      const a = r.assets[0];
      await recibir({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? null, size: a.size ?? null });
    } catch (e) {
      setError(mensaje(e));
    }
  };

  const guardar = async () => {
    const falta = elegida ? null : pdf ? faltaParaCitar(clase, datos) : datos.titulo.trim() ? fechaMal(datos.fecha) : 'Anotá al menos cómo se llama.';
    if (falta) return setError(falta);
    setGuardando(true);
    setError(null);
    const comun = { id: pendiente?.id, clase, posicion, reclamo, nota: nota.trim() };
    const cita = { titulo: datos.titulo, organismo: datos.organismo, fecha: leerFecha(datos.fecha), identificador: clase === 'Normativa' ? numeroDeArticulo(datos.identificador) : datos.identificador };
    try {
      if (elegida) await sumarFaltante(problemaId, { ...comun, via: elegida.via, fuente_tipo: elegida.fuente_tipo, fuente_id: elegida.fuente_id, pagina: elegida.pagina });
      else if (pdf?.ruta) await sumarFaltante(problemaId, { ...comun, ...cita, via: 'pdf', archivo: pdf.ruta, regla: datos.regla, con_pasaje: conPasaje && !!pdf.lectura?.pasaje });
      else await sumarFaltante(problemaId, { ...comun, ...cita, via: null });
    } catch (e) {
      setError(mensaje(e));
      setGuardando(false);
      return;
    }
    suelto.current = null;
    await recargar();
    onCerrar();
  };

  const volverAUsar = async (f: FuenteProblema) => {
    setError(null);
    try {
      await decidirFuente(f, null);
      await recargar();
      onCerrar();
    } catch (e) {
      setError(mensaje(e));
    }
  };

  const unFallo = clase === 'Fallos';
  const ocupado = pdf !== null && pdf.estado !== 'listo';
  const titulo = pendiente ? 'Ya lo tengo' : 'Falta este';
  return (
    <Modal transparent={ancha} visible animationType={ancha ? 'fade' : 'slide'} onRequestClose={onCerrar}>
      <SafeAreaView style={ancha ? { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(15, 23, 42, 0.65)' } : { flex: 1, backgroundColor: color.superficie }}>
        <View
          role="dialog"
          aria-modal
          aria-label={titulo}
          style={ancha ? { width: '100%', maxWidth: 720, maxHeight: '100%', flexShrink: 1, borderRadius: 16, overflow: 'hidden', backgroundColor: color.superficie } : { flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: color.linea }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text accessibilityRole="header" style={{ fontSize: 19, lineHeight: 25, fontWeight: '700', color: color.texto }}>
                {titulo}
              </Text>
              {reclamo ? <TextoSuave chico>Para el reclamo: {reclamo}</TextoSuave> : null}
            </View>
            <Boton titulo="Cerrar" variante="suave" chico onPress={onCerrar} />
          </View>
          <ScrollView style={ancha ? { flexGrow: 0, flexShrink: 1 } : { flex: 1 }} contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
            {elegida || formulario ? (
              <View style={{ flexDirection: 'row' }}>
                <Boton titulo="Volver a buscar" variante="suave" chico onPress={volver} />
              </View>
            ) : pendiente ? null : (
              <Selector
                opciones={[
                  { valor: 'Fallos', etiqueta: 'Un fallo' },
                  { valor: 'Normativa', etiqueta: 'Una norma' },
                ]}
                valor={clase}
                onCambio={(v) => v && setClase(v)}
              />
            )}

            {elegida ? (
              <View style={{ gap: 6, padding: 14, borderRadius: radio.medio, borderWidth: 2, borderColor: color.primario }}>
                <Parrafo>
                  <Negrita>{elegida.titulo}</Negrita>
                </Parrafo>
                <TextoSuave>{elegida.detalle}</TextoSuave>
                {elegida.extracto ? <TextoSuave>{resumen(elegida.extracto, 500)}</TextoSuave> : null}
              </View>
            ) : formulario ? (
              <>
                {pdf ? (
                  <ElPdf pdf={pdf} unFallo={unFallo} />
                ) : (
                  <Aviso tono="primario" texto="Queda anotado como pendiente de conseguir. Sin el documento no se puede citar ni va a los escritos." />
                )}
                {ocupado ? null : (
                  <>
                    <Campo etiqueta={unFallo ? 'Carátula' : 'Nombre de la norma'} value={datos.titulo} onChangeText={(titulo) => poner({ titulo })} placeholder={unFallo ? 'Como figura en el fallo' : 'Por ejemplo: Ley 1234 de la provincia'} />
                    <Campo etiqueta={unFallo ? 'Tribunal' : 'Quién la dictó (opcional)'} value={datos.organismo} onChangeText={(organismo) => poner({ organismo })} />
                    <View style={{ flexDirection: ancha ? 'row' : 'column', gap: 16 }}>
                      <View style={{ flex: ancha ? 1 : undefined }}>
                        <Campo etiqueta={unFallo ? 'Fecha' : 'Fecha (opcional)'} value={datos.fecha} onChangeText={(fecha) => poner({ fecha })} placeholder="dd/mm/aaaa" />
                      </View>
                      <View style={{ flex: ancha ? 1 : undefined }}>
                        <Campo etiqueta={unFallo ? 'Expediente (opcional)' : 'Artículo'} value={datos.identificador} onChangeText={(identificador) => poner({ identificador })} />
                      </View>
                    </View>
                    {pdf ? (
                      <Campo
                        etiqueta={unFallo ? 'Qué resolvió' : 'Qué dice el artículo'}
                        multiline
                        value={datos.regla}
                        onChangeText={(regla) => poner({ regla })}
                        ayuda={datos.regla.trim() || (conPasaje && pdf.lectura?.pasaje) ? 'La IA se apoya en esto. Cotejalo con el documento.' : 'Si lo dejás vacío, queda en el caso pero la IA no lo usa al redactar.'}
                      />
                    ) : null}
                    {pdf?.lectura?.pasaje ? (
                      <View style={{ gap: 4 }}>
                        <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.textoSuave }}>
                          «{pdf.lectura.pasaje}»{pdf.lectura.pagina ? ` (p. ${pdf.lectura.pagina})` : ''}
                        </Text>
                        <Casilla marcada={conPasaje} onCambio={setConPasaje} texto="Guardar este pasaje textual para citarlo" />
                      </View>
                    ) : null}
                  </>
                )}
              </>
            ) : (
              <>
                {unFallo ? (
                  <BuscarFallo inicial={pendiente?.titulo ?? ''} fuentes={fuentes} onElegir={setElegida} onVolverAUsar={volverAUsar} />
                ) : (
                  <BuscarNorma inicial={pendiente?.titulo ?? ''} numeroInicial={pendiente?.identificador ?? ''} fuentes={fuentes} onElegir={setElegida} onVolverAUsar={volverAUsar} />
                )}
                <ZonaParaSoltar alSoltar={([a]) => a && recibir(a)}>
                  <View style={{ gap: 10, padding: 14, borderRadius: radio.medio, backgroundColor: color.neutroSuave }}>
                    <Parrafo>
                      <Negrita>¿No está en la Biblioteca?</Negrita>
                    </Parrafo>
                    <TextoSuave>
                      Subí el PDF{Platform.OS === 'web' && ancha ? ' o arrastralo acá' : ''}: la app lee {unFallo ? 'la carátula, el tribunal y la fecha' : 'el nombre y el artículo'} y vos confirmás. Queda en «Mis fuentes» y lo ve solo tu cuenta. Subí {unFallo ? 'el fallo publicado' : 'la norma publicada'}, sin
                      datos reservados.
                    </TextoSuave>
                    <View style={estilos.fila}>
                      <Boton titulo="Subir el PDF" icono="adjunto" chico onPress={elegirArchivo} />
                      {pendiente ? null : <Boton titulo="No tengo el PDF" variante="secundario" chico onPress={() => setAMano(true)} />}
                    </View>
                  </View>
                </ZonaParaSoltar>
              </>
            )}

            {elegida || (formulario && !ocupado) ? (
              <>
                <Selector
                  etiqueta="¿Cómo juega en el caso?"
                  opciones={[
                    { valor: 'a_favor', etiqueta: 'A favor' },
                    { valor: 'en_contra', etiqueta: 'En contra' },
                  ]}
                  valor={posicion}
                  onCambio={(v) => v && setPosicion(v)}
                />
                <Campo etiqueta="Por qué sirve (opcional)" multiline value={nota} onChangeText={setNota} />
                {error ? <Aviso texto={error} /> : null}
                <Boton titulo={elegida || pdf ? 'Sumar al análisis' : 'Anotar para conseguir'} cargando={guardando} onPress={guardar} />
                {elegida || pdf ? <TextoSuave chico>Ya cuenta para los escritos. Para que también la conclusión lo tenga en cuenta, tocá después «Analizar de nuevo».</TextoSuave> : null}
              </>
            ) : error ? (
              <Aviso texto={error} />
            ) : null}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function ElPdf({ pdf, unFallo }: { pdf: Subido; unFallo: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radio.chico, backgroundColor: color.primarioSuave }}>
        {pdf.estado === 'listo' ? <Icono nombre="adjunto" tam={18} tinta={color.primario} /> : <ActivityIndicator color={color.primario} />}
        <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>
          {pdf.estado === 'subiendo' ? 'Subiendo ' : pdf.estado === 'leyendo' ? 'Leyendo ' : ''}
          {pdf.nombre}
        </Text>
      </View>
      {pdf.aviso ? <Aviso texto={pdf.aviso} /> : null}
      {pdf.lectura ? <TextoSuave>Esto leyó la app. Revisalo y corregí lo que haga falta.</TextoSuave> : null}
      {pdf.lectura?.no_parece ? <Aviso texto={`No parece ${unFallo ? 'un fallo' : 'una norma'}. Fijate si es el archivo correcto.`} /> : null}
      {pdf.lectura?.escaneado ? <Aviso texto="Es un PDF escaneado: no se pudo sacar un pasaje textual. Cotejá los datos con el documento." /> : null}
    </View>
  );
}

type Busqueda = { inicial: string; fuentes: FuenteProblema[]; onElegir: (h: Hallada) => void; onVolverAUsar: (f: FuenteProblema) => void };

function Resultado({ h, fuentes, onElegir, onVolverAUsar }: { h: Hallada } & Omit<Busqueda, 'inicial'>) {
  const esta = yaEsta(h, fuentes);
  return (
    <Item>
      <Text selectable style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>
        {h.titulo}
      </Text>
      <TextoSuave chico>{h.detalle}</TextoSuave>
      {h.extracto ? <TextoSuave>{resumen(h.extracto)}</TextoSuave> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 2 }}>
        {!esta ? (
          <BotonSuave texto="Elegir este" accesible={`Elegir: ${h.titulo}`} onPress={() => onElegir(h)} />
        ) : esta.decision === 'descartada' ? (
          <BotonSuave texto="Lo habías sacado: volver a usarlo" accesible={`Volver a usar: ${h.titulo}`} onPress={() => onVolverAUsar(esta)} />
        ) : (
          <Etiqueta texto="Ya está en este análisis" tono="ok" />
        )}
      </View>
    </Item>
  );
}

function BuscarFallo({ inicial, ...resto }: Busqueda) {
  const [texto, setTexto] = useState(inicial);
  const [halladas, setHalladas] = useState<Hallada[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const buscar = async () => {
    if (texto.trim().length < 3) return setError('Escribí al menos tres letras o números.');
    setBuscando(true);
    setError(null);
    try {
      setHalladas(await buscarFalloFaltante(texto));
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setBuscando(false);
    }
  };
  return (
    <View style={{ gap: 12 }}>
      <Campo etiqueta="Buscalo en la Biblioteca" value={texto} onChangeText={setTexto} onSubmitEditing={buscar} returnKeyType="search" placeholder="Carátula, expediente o palabras" />
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Buscar" icono="buscar" chico cargando={buscando} onPress={buscar} />
      </View>
      {error ? <Aviso texto={error} /> : null}
      {halladas?.length === 0 ? <TextoSuave>No encontré ninguno con eso. Probá con otras palabras o subí el PDF.</TextoSuave> : null}
      {halladas?.map((h) => <Resultado key={claveDeHallada(h)} h={h} {...resto} />)}
    </View>
  );
}

function BuscarNorma({ inicial, numeroInicial, ...resto }: Busqueda & { numeroInicial: string }) {
  const [texto, setTexto] = useState(inicial);
  const [normas, setNormas] = useState<NormaElegible[] | null>(null);
  const [norma, setNorma] = useState<NormaElegible | null>(null);
  const [numero, setNumero] = useState(numeroInicial);
  const [hallada, setHallada] = useState<Hallada | 'no' | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    normasParaElegir().then(setNormas, (e) => setError(mensaje(e)));
  }, []);
  const { normas: lista, articulo } = normasQueCoinciden(texto, normas ?? []);

  const buscar = async () => {
    const n = numeroDeArticulo(numero);
    if (!norma || !n) return setError('Escribí el número de artículo.');
    setBuscando(true);
    setError(null);
    try {
      setHallada((await buscarArticuloFaltante(norma, n)) ?? 'no');
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setBuscando(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      {norma ? (
        <>
          <View style={{ gap: 6 }}>
            <Parrafo>
              <Negrita>{norma.titulo}</Negrita>
            </Parrafo>
            <View style={{ flexDirection: 'row' }}>
              <BotonSuave
                texto="Cambiar la ley"
                onPress={() => {
                  setNorma(null);
                  setHallada(null);
                }}
              />
            </View>
          </View>
          <Campo
            etiqueta="Artículo"
            value={numero}
            onChangeText={(v) => {
              setNumero(v);
              setHallada(null);
            }}
            onSubmitEditing={buscar}
            placeholder="Por ejemplo: 14 bis"
          />
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Buscar el artículo" icono="buscar" chico cargando={buscando} onPress={buscar} />
          </View>
          {hallada === 'no' ? <TextoSuave>Ese artículo no está cargado en la Biblioteca. Revisá el número o subí el PDF.</TextoSuave> : hallada ? <Resultado h={hallada} {...resto} /> : null}
        </>
      ) : (
        <>
          <Campo etiqueta="¿Qué ley o código?" value={texto} onChangeText={setTexto} placeholder="Nombre o número" ayuda="También podés escribir el artículo: «art. 544 civil y comercial»." />
          {texto.trim() && normas && lista.length === 0 ? <TextoSuave>No hay ninguna con ese nombre en la Biblioteca.</TextoSuave> : null}
          {lista.map((n) => (
            <Pressable
              key={n.id}
              accessibilityRole="button"
              onPress={() => {
                setNorma(n);
                if (articulo) setNumero(articulo);
              }}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde, backgroundColor: pressed ? color.primarioSuave : color.superficie })}>
              <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{n.titulo}</Text>
              {n.ambito ? <TextoSuave chico>{n.ambito}</TextoSuave> : null}
            </Pressable>
          ))}
        </>
      )}
      {error ? <Aviso texto={error} /> : null}
    </View>
  );
}
