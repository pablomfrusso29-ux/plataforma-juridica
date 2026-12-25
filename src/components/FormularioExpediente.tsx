import { useState } from 'react';
import { View } from 'react-native';

import { formatoCorto, leerFecha } from '@/lib/fechas';
import { leerEnlaceKayen } from '@/lib/kayen/enlace';
import {
  NOMBRE_ROL,
  NOMBRE_TIPO_EXPEDIENTE,
  opciones,
  type DatosExpediente,
  type RolParte,
  type TipoExpediente,
} from '@/lib/tipos';

import { Aviso, Boton, Campo, Selector, TextoSuave } from './ui';

export function FormularioExpediente({
  inicial,
  sugerir,
  textoBoton,
  onGuardar,
}: {
  inicial?: Partial<DatosExpediente>;
  /** En el alta: lo que se propone para cada tipo con los datos del caso. */
  sugerir?: (tipo: TipoExpediente) => Partial<DatosExpediente>;
  textoBoton: string;
  onGuardar: (datos: DatosExpediente) => Promise<void>;
}) {
  const [caratula, setCaratula] = useState(inicial?.caratula ?? '');
  const [numero, setNumero] = useState(inicial?.numero ?? '');
  const [tipo, setTipo] = useState<TipoExpediente>(inicial?.tipo ?? 'judicial');
  const [organismo, setOrganismo] = useState(inicial?.organismo ?? '');
  const [fuero, setFuero] = useState(inicial?.fuero ?? '');
  const [rol, setRol] = useState<RolParte | null>(inicial?.rol_cliente ?? null);
  const [fecha, setFecha] = useState(formatoCorto(inicial?.fecha_inicio));
  const [enlace, setEnlace] = useState(inicial?.enlace_kayen ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  function cambiarTipo(nuevo: TipoExpediente) {
    const antes = sugerir?.(tipo);
    const ahora = sugerir?.(nuevo);
    setTipo(nuevo);
    if (!antes || !ahora) return;
    // Solo cambia lo propuesto que el abogado no tocó.
    if (caratula === (antes.caratula ?? '')) setCaratula(ahora.caratula ?? '');
    if (organismo === (antes.organismo ?? '')) setOrganismo(ahora.organismo ?? '');
    if (rol === (antes.rol_cliente ?? null)) setRol(ahora.rol_cliente ?? null);
  }

  async function guardar() {
    setError(null);
    if (!caratula.trim()) {
      setError('La carátula es obligatoria.');
      return;
    }
    let fechaISO: string | null = null;
    if (fecha.trim()) {
      fechaISO = leerFecha(fecha);
      if (!fechaISO) {
        setError('La fecha de inicio no es válida. Usá el formato dd/mm/aaaa.');
        return;
      }
    }
    const kayen = tipo === 'judicial' ? leerEnlaceKayen(enlace) : { enlace: null, error: null };
    if (kayen.error) {
      setError(kayen.error);
      return;
    }
    setGuardando(true);
    try {
      await onGuardar({
        caratula: caratula.trim(),
        numero: numero.trim() || null,
        tipo,
        organismo: organismo.trim() || null,
        fuero: fuero.trim() || null,
        rol_cliente: rol,
        fecha_inicio: fechaISO,
        enlace_kayen: kayen.enlace,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      <Campo
        etiqueta="Carátula"
        value={caratula}
        onChangeText={setCaratula}
        placeholder="Ej.: Actora c/ Provincia s/ amparo por mora"
      />
      <Selector
        etiqueta="Tipo"
        opciones={opciones(NOMBRE_TIPO_EXPEDIENTE)}
        valor={tipo}
        onCambio={(v) => v && cambiarTipo(v)}
      />
      <Campo etiqueta="Número" value={numero} onChangeText={setNumero} placeholder="Ej.: 1234/2026" />
      <Campo
        etiqueta={tipo === 'judicial' ? 'Juzgado o tribunal' : 'Organismo'}
        value={organismo}
        onChangeText={setOrganismo}
        placeholder={tipo === 'judicial' ? 'Ej.: Juzgado de Primera Instancia' : 'Ej.: Ministerio'}
      />
      <Campo
        etiqueta="Fuero o materia"
        value={fuero}
        onChangeText={setFuero}
        placeholder="Ej.: Contencioso administrativo"
      />
      <Selector
        etiqueta="Rol de tu cliente"
        opciones={opciones(NOMBRE_ROL)}
        valor={rol}
        onCambio={setRol}
        permitirVacio
      />
      <Campo
        etiqueta="Fecha de inicio"
        value={fecha}
        onChangeText={setFecha}
        placeholder="dd/mm/aaaa"
        keyboardType="numbers-and-punctuation"
      />
      {tipo === 'judicial' ? (
        <View style={{ gap: 4 }}>
          <Campo
            etiqueta="Enlace en Kayen (opcional)"
            value={enlace}
            onChangeText={setEnlace}
            placeholder="https://kayen.justierradelfuego.gov.ar/…"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <TextoSuave chico>Abrí el expediente en Kayen y copiá la dirección del navegador.</TextoSuave>
        </View>
      ) : null}
      {error ? <Aviso texto={error} /> : null}
      <Boton titulo={textoBoton} onPress={guardar} cargando={guardando} />
    </View>
  );
}
