import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { color } from './tema';
import { Aviso, Boton, Campo, Pantalla, Selector, Tarjeta, TextoSuave } from './ui';
import { useAuth } from '@/lib/auth';
import { tomarCompartido } from '@/lib/compartido';
import { MAX_BYTES_AUDIO, mimeDeAudio, subirEntrevista } from '@/lib/datos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { NOMBRE_TIPO_AUDIO, opciones, type TipoAudioEntrevista } from '@/lib/tipos';
import { GASTOS } from '@/lib/saldoIA';
import { confirmarGasto } from '@/lib/useSaldoIA';

function tamano(bytes: number | undefined) {
  if (!bytes) return '';
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

const TITULO_SUGERIDO: Record<TipoAudioEntrevista, string> = {
  audio_cliente: 'Audio del cliente',
  entrevista: 'Entrevista con el cliente',
  dictado: 'Resumen de la entrevista',
};

/** Formulario para subir un audio a un caso o a una consulta. */
export function SubirAudio({
  casoId,
  consultaId,
  tipoInicial,
  alSubir,
}: {
  casoId?: string;
  consultaId?: string;
  tipoInicial?: string;
  /** Recibe el id de la entrevista y, si falló el pedido de transcripción, el aviso. */
  alSubir: (entrevistaId: string, aviso: string | null) => void;
}) {
  const { sesion } = useAuth();
  const [tipo, setTipo] = useState<TipoAudioEntrevista>(
    tipoInicial && tipoInicial in NOMBRE_TIPO_AUDIO ? (tipoInicial as TipoAudioEntrevista) : 'audio_cliente',
  );
  const esDelCliente = tipo === 'audio_cliente';
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  // Si el audio llegó con «Compartir» desde WhatsApp u otra app, ya viene elegido.
  const [archivo, setArchivo] = useState<Pick<DocumentPicker.DocumentPickerAsset, 'uri' | 'name' | 'mimeType' | 'size'> | null>(() => {
    const c = tomarCompartido();
    return c ? { uri: c.uri, name: c.name, mimeType: c.mimeType ?? undefined, size: c.size ?? undefined } : null;
  });
  const [consiente, setConsiente] = useState(false);
  const [fechaConsentimiento, setFechaConsentimiento] = useState(formatoCorto(hoyISO()));
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  async function elegirArchivo() {
    // Sin filtro de tipo: en el iPhone, con 'audio/*' Safari deja grisados audios
    // comunes (por ejemplo los .opus o .m4a de WhatsApp guardados en Archivos).
    // El tipo se controla después por la extensión con mimeDeAudio.
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    if (!mimeDeAudio(a.name, a.mimeType ?? null)) {
      setError('El archivo no parece ser un audio. Usá m4a, mp3, aac, ogg, opus, wav, webm, flac, amr o 3gp.');
      return;
    }
    if (a.size && a.size > MAX_BYTES_AUDIO) {
      setError('El audio pesa más de 50 MB. Probá exportarlo en m4a o mp3 con menor calidad.');
      return;
    }
    setError(null);
    setArchivo(a);
    if (!titulo.trim()) setTitulo(TITULO_SUGERIDO[tipo]);
  }

  async function guardar() {
    const isoFecha = leerFecha(fecha);
    const isoConsentimiento = leerFecha(fechaConsentimiento);
    if (!archivo) return setError('Elegí el archivo de audio.');
    if (!titulo.trim()) return setError('Escribí un título.');
    if (!isoFecha) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
    if (!consiente) return setError('Para subir el audio tenés que confirmar el consentimiento del cliente.');
    if (!isoConsentimiento) return setError('La fecha del consentimiento no es válida. Usá dd/mm/aaaa.');
    if (isoConsentimiento > hoyISO()) return setError('La fecha del consentimiento no puede ser futura.');
    const mime = mimeDeAudio(archivo.name, archivo.mimeType ?? null);
    if (!mime || !sesion) return;
    if (!(await confirmarGasto(GASTOS.audioConResumen))) return;

    setError(null);
    setSubiendo(true);
    try {
      const r = await subirEntrevista({
        userId: sesion.user.id,
        casoId,
        consultaId,
        uri: archivo.uri,
        nombre: archivo.name,
        mime,
        titulo: titulo.trim(),
        fechaEntrevista: isoFecha,
        tipoAudio: tipo,
        consentimientoFecha: isoConsentimiento,
      });
      alSubir(r.id, r.errorTranscripcion);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSubiendo(false);
    }
  }

  return (
    <Pantalla arriba={false}>
      <TextoSuave>
        {esDelCliente
          ? 'Subí el audio que te mandó el cliente por WhatsApp (en el celular: compartir el audio y guardarlo en Archivos). El servidor lo transcribe y arma un resumen de lo que cuenta.'
          : 'Subí la grabación de la entrevista o un resumen que hayas dictado. El servidor la transcribe, separa quién habla y la deja guardada.'}
      </TextoSuave>

      <Selector etiqueta="Qué vas a subir" opciones={opciones(NOMBRE_TIPO_AUDIO)} valor={tipo} onCambio={(v) => v && setTipo(v)} />

      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: color.texto }}>Audio</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Boton titulo={archivo ? 'Cambiar audio' : 'Elegir audio'} variante="secundario" chico onPress={elegirArchivo} />
          {archivo ? (
            <TextoSuave chico>
              {archivo.name}
              {archivo.size ? ` · ${tamano(archivo.size)}` : ''}
            </TextoSuave>
          ) : (
            <TextoSuave chico>m4a, mp3, ogg, opus, wav o webm, hasta 50 MB</TextoSuave>
          )}
        </View>
      </View>

      <Campo
        etiqueta="Título"
        value={titulo}
        onChangeText={setTitulo}
        placeholder={esDelCliente ? 'Ej.: Cuenta cómo fue el despido' : 'Ej.: Primera entrevista'}
      />
      <Campo
        etiqueta={esDelCliente ? 'Fecha en que lo mandó' : 'Fecha de la entrevista'}
        value={fecha}
        onChangeText={setFecha}
        placeholder="dd/mm/aaaa"
        keyboardType="numbers-and-punctuation"
      />

      <Tarjeta style={{ gap: 10 }} urgente={!consiente}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Consentimiento del cliente</Text>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consiente }}
          onPress={() => setConsiente(!consiente)}
          style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 5,
              borderWidth: 2,
              borderColor: consiente ? color.primario : color.bordeFuerte,
              backgroundColor: consiente ? color.primario : color.superficie,
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: 1,
            }}>
            {consiente ? <Icono nombre="hecho" tam={15} tinta="#FFFFFF" /> : null}
          </View>
          <Text style={{ flex: 1, fontSize: 14, color: color.texto }}>
            {esDelCliente
              ? 'El cliente autorizó que su audio se procese con un servicio externo de transcripción.'
              : 'El cliente prestó su consentimiento para grabar la entrevista y para que el audio se procese con un servicio externo de transcripción.'}
          </Text>
        </Pressable>
        <Campo
          etiqueta="Fecha del consentimiento"
          value={fechaConsentimiento}
          onChangeText={setFechaConsentimiento}
          placeholder="dd/mm/aaaa"
          keyboardType="numbers-and-punctuation"
        />
        <TextoSuave chico>Queda registrado junto al audio y no se puede cambiar después.</TextoSuave>
      </Tarjeta>

      {error ? <Aviso texto={error} /> : null}

      <Boton
        titulo={subiendo ? 'Subiendo…' : 'Subir y transcribir'}
        cargando={subiendo}
        deshabilitado={!archivo || !consiente}
        onPress={guardar}
      />
      <TextoSuave chico>
        La transcripción tarda unos minutos según el largo del audio. Podés salir de esta pantalla mientras tanto.
      </TextoSuave>
    </Pantalla>
  );
}
