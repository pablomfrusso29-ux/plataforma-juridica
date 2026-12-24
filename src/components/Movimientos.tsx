import * as DocumentPicker from 'expo-document-picker';
import { createElement, useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';

import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { enlaceAdjunto, leerMovimiento, type ArchivoAdjunto } from '@/lib/datos';
import type { MovimientoPropuesto } from '@/lib/kayen/movimiento';
import { NOMBRE_TIPO_MOVIMIENTO, opciones, type Adjunto, type Movimiento, type TipoMovimiento } from '@/lib/tipos';

import { Desplegable, Item } from './secciones';
import { color, radio } from './tema';
import { Aviso, Boton, BotonBorrar, Campo, Rotulo, Selector, TextoSuave } from './ui';
import { VisorDocumento } from './VisorDocumento';

export type NuevoMovimiento = { fecha: string; tipo: TipoMovimiento; titulo: string; descripcion: string | null };
/** Guarda el movimiento con su archivo; si algo falla, lanza el error y no queda nada a medias. */
type Guardar = (m: NuevoMovimiento, archivo: ArchivoAdjunto | null) => Promise<void>;

export function FormMovimiento({ onGuardar }: { onGuardar: Guardar }) {
  const [archivo, setArchivo] = useState<ArchivoAdjunto | null>(null);
  return (
    <Desplegable titulo="Nuevo movimiento">
      {(cerrar) => {
        const terminar = () => {
          setArchivo(null);
          cerrar();
        };
        return (
          <CamposMovimiento
            onCancelar={terminar}
            onGuardar={async (m) => {
              await onGuardar(m, archivo);
              terminar();
            }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Boton
                titulo={archivo ? 'Cambiar adjunto' : 'Adjuntar archivo'}
                variante="secundario"
                chico
                onPress={async () => {
                  const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
                  if (!r.canceled && r.assets[0]) setArchivo(comoAdjunto(r.assets[0]));
                }}
              />
              {archivo ? <TextoSuave chico>{archivo.name}</TextoSuave> : null}
            </View>
          </CamposMovimiento>
        );
      }}
    </Desplegable>
  );
}

/**
 * «Subir PDF del expediente»: la IA del servidor lee el documento que el
 * abogado bajó de Kayen y propone el movimiento. Se guarda solo si lo confirma,
 * con el PDF adjunto. Si la lectura falla, se completa a mano.
 */
export function SubirDocumento({ numero, onGuardar }: { numero: string | null; onGuardar: Guardar }) {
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
            : 'Subí la actuación que bajaste de Kayen. La IA la lee y propone el movimiento; vos lo confirmás. Cuenta como una lectura de cédula del cupo mensual.'}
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

function comoAdjunto(a: DocumentPicker.DocumentPickerAsset): ArchivoAdjunto {
  return { uri: a.uri, name: a.name, mimeType: a.mimeType ?? null, size: a.size ?? null };
}

function CamposMovimiento({
  inicial,
  textoGuardar = 'Guardar',
  onGuardar,
  onCancelar,
  children,
}: {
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
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const iso = leerFecha(fecha);
    if (!titulo.trim()) return setError('Escribí un título.');
    if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
    setError(null);
    setGuardando(true);
    try {
      await onGuardar({ fecha: iso, tipo, titulo: titulo.trim(), descripcion: descripcion.trim() || null });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <Selector etiqueta="Tipo" opciones={opciones(NOMBRE_TIPO_MOVIMIENTO)} valor={tipo} onCambio={(v) => v && setTipo(v)} />
      <Campo etiqueta="Título" value={titulo} onChangeText={setTitulo} placeholder="Ej.: Traslado de la demanda" />
      <Campo
        etiqueta="Fecha"
        value={fecha}
        onChangeText={setFecha}
        placeholder="dd/mm/aaaa"
        keyboardType="numbers-and-punctuation"
      />
      <Campo etiqueta="Detalle (opcional)" value={descripcion} onChangeText={setDescripcion} multiline />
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
  onBorrar,
  onError,
}: {
  m: Movimiento;
  /** De qué expediente es, cuando se ven varios juntos. */
  origen?: string | null;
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
          {(m.adjuntos ?? []).map((a) => (
            <FilaAdjunto key={a.id} a={a} onError={onError} />
          ))}
        </View>
        <BotonBorrar onConfirmar={onBorrar} />
      </View>
    </Item>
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
        <Text style={{ color: color.primario, fontSize: 13, textDecorationLine: 'underline' }}>📎 {a.nombre}</Text>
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
