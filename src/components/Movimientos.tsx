import * as DocumentPicker from 'expo-document-picker';
import { createElement, useState } from 'react';
import { Linking, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { enlaceAdjunto, leerMovimiento, type ArchivoAdjunto } from '@/lib/datos';
import { TITULOS_FRECUENTES } from '@/lib/ficha-expediente';
import type { MovimientoPropuesto } from '@/lib/kayen/movimiento';
import { NOMBRE_TIPO_MOVIMIENTO, opciones, type Adjunto, type Movimiento, type TipoMovimiento } from '@/lib/tipos';
import { GASTOS } from '@/lib/saldoIA';
import { confirmarGasto } from '@/lib/useSaldoIA';

import { Desplegable, Item } from './secciones';
import { Icono } from '@/components/Icono';
import { color, radio } from './tema';
import { Aviso, Boton, BotonBorrar, Campo, estilos, Rotulo, Selector, TextoSuave } from './ui';
import { VisorDocumento } from './VisorDocumento';

export type NuevoMovimiento = { fecha: string; tipo: TipoMovimiento; titulo: string; descripcion: string | null; impulsa: boolean | null };
/** Guarda el movimiento con su archivo; si algo falla, lanza el error y no queda nada a medias. */
type Guardar = (m: NuevoMovimiento, archivo: ArchivoAdjunto | null) => Promise<void>;

export function FormMovimiento({ judicial, onGuardar }: { judicial: boolean; onGuardar: Guardar }) {
  return <Desplegable titulo="Nuevo movimiento">{(cerrar) => <CargaManual judicial={judicial} onGuardar={onGuardar} onCerrar={cerrar} />}</Desplegable>;
}

/** El movimiento a mano, con su archivo. Se cierra al guardar o al cancelar. */
export function CargaManual({ judicial, onGuardar, onCerrar }: { judicial: boolean; onGuardar: Guardar; onCerrar: () => void }) {
  const [archivo, setArchivo] = useState<ArchivoAdjunto | null>(null);
  return (
    <CamposMovimiento
      judicial={judicial}
      textoGuardar="Guardar actuación"
      onCancelar={onCerrar}
      onGuardar={async (m) => {
        await onGuardar(m, archivo);
        onCerrar();
      }}
      pieDelDetalle={
        <>
          <Boton
            titulo={archivo ? 'Cambiar adjunto' : 'Adjuntar PDF u otro archivo'}
            icono="adjunto"
            variante="texto"
            chico
            onPress={async () => {
              const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
              if (!r.canceled && r.assets[0]) setArchivo(comoAdjunto(r.assets[0]));
            }}
          />
          {archivo ? (
            <View style={{ flexShrink: 1 }}>
              <TextoSuave chico>{archivo.name}</TextoSuave>
            </View>
          ) : null}
        </>
      }
    />
  );
}

/**
 * «Subir PDF del expediente»: la IA del servidor lee el documento que el
 * abogado bajó del portal y propone el movimiento. Se guarda solo si lo confirma,
 * con el PDF adjunto. Si la lectura falla, se completa a mano.
 */
export function SubirDocumento({ numero, judicial, onGuardar }: { numero: string | null; judicial: boolean; onGuardar: Guardar }) {
  const [archivo, setArchivo] = useState<ArchivoAdjunto | null>(null);
  const [propuesta, setPropuesta] = useState<MovimientoPropuesto | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function limpiar() {
    setArchivo(null);
    setPropuesta(null);
    setError(null);
  }

  async function elegir() {
    const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    if (r.canceled || !r.assets[0]) return;
    const a = comoAdjunto(r.assets[0]);
    if (!(await confirmarGasto(GASTOS.movimiento))) return;
    limpiar();
    setArchivo(a);
    setLeyendo(true);
    try {
      setPropuesta(await leerMovimiento(a, numero));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLeyendo(false);
    }
  }

  if (!archivo || leyendo) {
    return (
      <View style={{ gap: 6, alignItems: 'flex-start' }}>
        <Boton titulo="Subir PDF del expediente" variante="secundario" chico cargando={leyendo} onPress={elegir} />
        <TextoSuave chico>
          {leyendo
            ? `Leyendo ${archivo?.name ?? 'el PDF'}…`
            : 'Subí la actuación que bajaste del portal. La IA la lee y propone el movimiento; vos lo confirmás. Cuenta como una lectura de cédula del cupo mensual.'}
        </TextoSuave>
      </View>
    );
  }

  return (
    <View style={{ gap: 10, backgroundColor: color.neutroSuave, borderRadius: radio.medio, padding: 12 }}>
      <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>Revisá el movimiento</Text>
      <TextoSuave chico>{archivo.name}</TextoSuave>
      {error ? <Aviso texto={`${error} Podés completar el movimiento a mano y guardarlo con el PDF.`} /> : null}
      {propuesta?.avisos.map((a) => <Aviso key={a} texto={a} />)}
      {Platform.OS === 'web'
        ? createElement('iframe', {
            src: archivo.uri,
            title: 'PDF que estás por guardar',
            style: { border: `1px solid ${color.borde}`, borderRadius: radio.medio, width: '100%', height: 420, backgroundColor: '#FFFFFF' },
          })
        : null}
      <CamposMovimiento
        judicial={judicial}
        inicial={{
          tipo: propuesta?.tipo ?? 'otro',
          titulo: propuesta?.titulo ?? '',
          fecha: propuesta?.fecha ?? null,
          descripcion: propuesta?.descripcion ?? '',
        }}
        textoGuardar="Confirmar y guardar"
        onCancelar={limpiar}
        onGuardar={async (m) => {
          await onGuardar(m, archivo);
          limpiar();
        }}>
        {propuesta && propuesta.fragmentos.length > 0 ? (
          <View style={{ gap: 4 }}>
            <Rotulo>Fragmentos del documento</Rotulo>
            {propuesta.fragmentos.map((f) => (
              <Text key={f} style={{ fontSize: 13, color: color.textoSuave, fontStyle: 'italic' }}>
                «{f}»
              </Text>
            ))}
          </View>
        ) : null}
      </CamposMovimiento>
    </View>
  );
}

const SI_NO: { valor: 'si' | 'no'; etiqueta: string }[] = [
  { valor: 'si', etiqueta: 'Sí' },
  { valor: 'no', etiqueta: 'No' },
];

export function comoAdjunto(a: DocumentPicker.DocumentPickerAsset): ArchivoAdjunto {
  return { uri: a.uri, name: a.name, mimeType: a.mimeType ?? null, size: a.size ?? null };
}

/** «¿Impulsa el proceso?» dentro de un formulario; se puede dejar sin contestar. */
export function SelectorImpulso({ valor, onCambio }: { valor: boolean | null; onCambio: (v: boolean | null) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Selector
        etiqueta="¿Impulsa el proceso?"
        opciones={SI_NO}
        valor={valor === null ? null : valor ? 'si' : 'no'}
        onCambio={(v) => onCambio(v === null ? null : v === 'si')}
        permitirVacio
      />
      <TextoSuave chico>Si lo impulsa, el plazo de caducidad empieza de nuevo. Si no estás seguro, dejalo sin marcar.</TextoSuave>
    </View>
  );
}

export function CamposMovimiento({
  judicial,
  pieDelDetalle,
  inicial,
  textoGuardar = 'Guardar',
  onGuardar,
  onCancelar,
  children,
}: {
  /** En un juicio se pregunta si el movimiento impulsa el proceso. */
  judicial: boolean;
  /** Dentro del recuadro del detalle: el botón para adjuntar. */
  pieDelDetalle?: React.ReactNode;
  inicial?: { fecha: string | null; tipo: TipoMovimiento; titulo: string; descripcion: string };
  textoGuardar?: string;
  onGuardar: (m: NuevoMovimiento) => Promise<void>;
  onCancelar: () => void;
  children?: React.ReactNode;
}) {
  // Con una propuesta sin fecha, el campo queda vacío: no se supone que fue hoy.
  const [fecha, setFecha] = useState(formatoCorto(inicial ? inicial.fecha : hoyISO()));
  const [tipo, setTipo] = useState<TipoMovimiento>(inicial?.tipo ?? 'cedula');
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '');
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? '');
  const [impulsa, setImpulsa] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const iso = leerFecha(fecha);
    if (!titulo.trim()) return setError('Escribí un título.');
    if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
    setError(null);
    setGuardando(true);
    try {
      await onGuardar({ fecha: iso, tipo, titulo: titulo.trim(), descripcion: descripcion.trim() || null, impulsa });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <Selector etiqueta="Tipo" opciones={opciones(NOMBRE_TIPO_MOVIMIENTO)} valor={tipo} onCambio={(v) => v && setTipo(v)} enTira />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Campo etiqueta="Título" value={titulo} onChangeText={setTitulo} placeholder={TITULOS_FRECUENTES[tipo][0]} />
        </View>
        <View style={{ width: 126 }}>
          <Campo etiqueta="Fecha" value={fecha} onChangeText={setFecha} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
        </View>
      </View>
      {titulo.trim() ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {TITULOS_FRECUENTES[tipo].map((t) => (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityLabel={`Usar el título: ${t}`}
              onPress={() => setTitulo(t)}
              hitSlop={4}
              style={({ pressed }) => ({ minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radio.pildora, backgroundColor: color.primarioSuave, opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: color.primario }}>{t}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {pieDelDetalle ? (
        <View style={{ gap: 6 }}>
          <Text style={estilos.etiqueta}>Detalle (opcional)</Text>
          <View style={{ borderWidth: 1, borderColor: color.bordeFuerte, borderRadius: radio.chico, backgroundColor: color.superficie }}>
            <TextInput
              accessibilityLabel="Detalle (opcional)"
              value={descripcion}
              onChangeText={setDescripcion}
              multiline
              style={{ minHeight: 64, padding: 12, fontSize: 16, color: color.texto, textAlignVertical: 'top' }}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: color.linea }}>{pieDelDetalle}</View>
          </View>
        </View>
      ) : (
        <Campo etiqueta="Detalle (opcional)" value={descripcion} onChangeText={setDescripcion} multiline />
      )}
      {judicial ? (
        <SelectorImpulso valor={impulsa} onCambio={setImpulsa} />
      ) : null}
      {children}
      {error ? <Aviso texto={error} /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Boton titulo={textoGuardar} chico cargando={guardando} onPress={guardar} />
        <Boton titulo="Cancelar" variante="texto" chico onPress={onCancelar} />
      </View>
    </>
  );
}

export function FilaMovimiento({
  m,
  origen,
  onImpulso,
  onBorrar,
  onError,
}: {
  m: Movimiento;
  /** De qué expediente es, cuando se ven varios juntos. */
  origen?: string | null;
  /** Solo en los juicios: confirma o corrige si impulsó el proceso. */
  onImpulso?: (impulsa: boolean) => Promise<void>;
  onBorrar: () => Promise<void>;
  onError: (e: string) => void;
}) {
  return (
    <Item>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            marginTop: 5,
            backgroundColor: m.tipo === 'cedula' ? color.urgenteFuerte : color.bordeFuerte,
          }}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 14, fontWeight: '500', color: color.texto }}>
            {NOMBRE_TIPO_MOVIMIENTO[m.tipo]}: {m.titulo}
          </Text>
          <TextoSuave chico>{[formatoCorto(m.fecha), origen].filter(Boolean).join(' · ')}</TextoSuave>
          {m.descripcion ? <Text style={{ fontSize: 13, color: color.texto }}>{m.descripcion}</Text> : null}
          {onImpulso ? <Impulso valor={m.impulsa} onCambio={onImpulso} /> : null}
          {(m.adjuntos ?? []).map((a) => (
            <FilaAdjunto key={a.id} a={a} onError={onError} />
          ))}
        </View>
        <BotonBorrar onConfirmar={onBorrar} />
      </View>
    </Item>
  );
}

function Impulso({ valor, onCambio }: { valor: boolean | null; onCambio: (impulsa: boolean) => Promise<void> }) {
  const [cambiando, setCambiando] = useState(false);
  if (cambiando) {
    return (
      <PreguntaImpulso
        onElegir={async (v) => {
          await onCambio(v);
          setCambiando(false);
        }}
      />
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 }}>
      <TextoSuave chico>{valor === null ? 'Sin confirmar si impulsa el proceso' : valor ? 'Impulsa el proceso' : 'No impulsa el proceso'}</TextoSuave>
      <Boton titulo={valor === null ? 'Confirmar' : 'Cambiar'} variante="texto" chico onPress={() => setCambiando(true)} />
    </View>
  );
}

/** «¿Impulsa el proceso?», con un toque para cada respuesta. */
export function PreguntaImpulso({ onElegir }: { onElegir: (impulsa: boolean) => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  async function elegir(v: boolean) {
    setOcupado(true);
    try {
      await onElegir(v);
    } finally {
      setOcupado(false);
    }
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      <TextoSuave chico>¿Impulsa el proceso?</TextoSuave>
      <Boton titulo="Sí" variante="secundario" chico deshabilitado={ocupado} onPress={() => elegir(true)} />
      <Boton titulo="No" variante="secundario" chico deshabilitado={ocupado} onPress={() => elegir(false)} />
    </View>
  );
}

/** El PDF se puede ver en la misma pantalla en la web; en el celular se abre aparte. */
export function FilaAdjunto({ a, onError }: { a: Adjunto; onError: (e: string) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const seVeAca = Platform.OS === 'web' && a.mime === 'application/pdf';

  async function conEnlace(f: (url: string) => unknown) {
    try {
      await f(await enlaceAdjunto(a.storage_path));
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <View style={{ gap: 6 }}>
      <Pressable accessibilityRole="link" onPress={() => conEnlace((u) => Linking.openURL(u))}>
        <Text style={{ color: color.primario, fontSize: 13, textDecorationLine: 'underline' }}><Icono nombre="adjunto" tinta={color.primario} /> {a.nombre}</Text>
      </Pressable>
      {seVeAca ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton
            titulo={url ? 'Ocultar el PDF' : 'Ver el PDF acá'}
            variante="secundario"
            chico
            onPress={() => (url ? setUrl(null) : conEnlace(setUrl))}
          />
        </View>
      ) : null}
      {url ? (
        <View style={{ height: 520 }}>
          <VisorDocumento key={url} url={url} />
        </View>
      ) : null}
    </View>
  );
}
