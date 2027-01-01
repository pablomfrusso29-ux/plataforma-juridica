import { useState } from 'react';
import { View } from 'react-native';

import { formatoCorto, leerFecha } from '@/lib/fechas';
import { NOMBRE_TIPO_FUENTE, opciones, type DatosFuente, type TipoFuente } from '@/lib/tipos';

import { SelectorVoces } from './SelectorVoces';
import { Aviso, Boton, Campo, Selector, TextoSuave } from './ui';

const AYUDA_TITULO: Record<TipoFuente, string> = {
  norma: 'Ej.: Ley provincial 141 de Procedimiento Administrativo, art. 102',
  fallo: 'Carátula completa, como figura en la sentencia',
  dictamen: 'Ej.: Dictamen PTN y su número',
  doctrina: 'Autor, obra, edición y página',
  otro: 'Cómo la vas a reconocer',
};

export function FormularioFuente({
  inicial,
  conPdf,
  textoBoton,
  onGuardar,
}: {
  inicial?: Partial<DatosFuente>;
  /** Tiene su PDF guardado: el enlace es optativo. */
  conPdf?: boolean;
  textoBoton: string;
  onGuardar: (datos: DatosFuente) => Promise<void>;
}) {
  const [tipo, setTipo] = useState<TipoFuente>(inicial?.tipo ?? 'norma');
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '');
  const [organismo, setOrganismo] = useState(inicial?.organismo ?? '');
  const [jurisdiccion, setJurisdiccion] = useState(inicial?.jurisdiccion ?? '');
  const [fecha, setFecha] = useState(inicial?.fecha ? formatoCorto(inicial.fecha) : '');
  const [identificador, setIdentificador] = useState(inicial?.identificador ?? '');
  const [url, setUrl] = useState(inicial?.url ?? '');
  const [sumario, setSumario] = useState(inicial?.sumario ?? '');
  const [texto, setTexto] = useState(inicial?.texto ?? '');
  const [voces, setVoces] = useState<string[]>(inicial?.voces ?? []);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setError(null);
    if (!titulo.trim()) return setError('Poné la cita o el título de la fuente.');
    if (!(conPdf && !url.trim()) && !/^https?:\/\/\S+$/i.test(url.trim())) {
      return setError('Falta el enlace a la fuente pública (tiene que empezar con http:// o https://).');
    }
    let iso: string | null = null;
    if (fecha.trim()) {
      iso = leerFecha(fecha);
      if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa o dejala vacía.');
    }
    setGuardando(true);
    try {
      await onGuardar({
        tipo,
        titulo: titulo.trim(),
        organismo: organismo.trim() || null,
        jurisdiccion: jurisdiccion.trim() || null,
        fecha: iso,
        identificador: identificador.trim() || null,
        url: url.trim() || null,
        sumario: sumario.trim() || null,
        texto: texto.trim() || null,
        voces,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      <Selector
        etiqueta="Tipo"
        opciones={opciones(NOMBRE_TIPO_FUENTE)}
        valor={tipo}
        onCambio={(v) => v && setTipo(v)}
      />
      <Campo etiqueta="Cita o título" value={titulo} onChangeText={setTitulo} placeholder={AYUDA_TITULO[tipo]} multiline />
      <Campo
        etiqueta="Enlace a la fuente pública"
        value={url}
        onChangeText={setUrl}
        placeholder="https://…"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        ayuda={conPdf ? 'Optativo: ya tiene el PDF que subiste.' : 'Obligatorio: sin enlace no se guarda. Mejor el sitio oficial (Legislatura, Poder Judicial, InfoLEG, SAIJ, CSJN).'}
      />
      <Campo
        etiqueta={tipo === 'doctrina' ? 'Autor' : 'Tribunal u organismo'}
        value={organismo}
        onChangeText={setOrganismo}
        placeholder={tipo === 'fallo' ? 'Ej.: Superior Tribunal de Justicia' : 'Ej.: Legislatura provincial'}
      />
      <Campo etiqueta="Jurisdicción" value={jurisdiccion} onChangeText={setJurisdiccion} placeholder="Ej.: Tierra del Fuego, Nacional" />
      <Campo
        etiqueta="Número o identificador"
        value={identificador}
        onChangeText={setIdentificador}
        placeholder="Número de ley, de expediente o de dictamen; Fallos tomo:página"
      />
      <Campo
        etiqueta="Fecha"
        value={fecha}
        onChangeText={setFecha}
        placeholder="dd/mm/aaaa"
        keyboardType="numbers-and-punctuation"
        ayuda="De sanción, de la sentencia o del dictamen."
      />
      <SelectorVoces voces={voces} onCambio={setVoces} />
      <Campo
        etiqueta="Sumario"
        value={sumario}
        onChangeText={setSumario}
        multiline
        placeholder="Qué dice o qué se resolvió y con qué fundamento, en tus palabras."
      />
      <Campo
        etiqueta="Texto o pasaje (opcional)"
        value={texto}
        onChangeText={setTexto}
        multiline
        placeholder="El artículo o el considerando que vas a citar, copiado de la fuente."
      />
      <TextoSuave chico>La fuente queda como «sin cotejar» hasta que la marques como cotejada en su ficha.</TextoSuave>
      {error ? <Aviso texto={error} /> : null}
      <Boton titulo={textoBoton} onPress={guardar} cargando={guardando} />
    </View>
  );
}
