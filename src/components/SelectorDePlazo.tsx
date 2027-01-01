import { useState } from 'react';
import { View } from 'react-native';

import { Aviso, Boton, Campo, Selector, TextoSuave } from '@/components/ui';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import {
  calcularPlazo,
  FALTA_CARGAR,
  NOMBRE_TIPO_DIAS,
  normaDelRegimen,
  REGIMENES,
  regimenesDe,
  type JurisdiccionConPlazos,
  type ReglaRegimen,
  type ResultadoPlazo,
} from '@/lib/plazos';
import { NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import { opciones } from '@/lib/tipos';

const OTRO = 'otro';
const { otra: _sinPlazos, ...JURISDICCIONES } = NOMBRE_JURISDICCION;

/** Qué plazo se eligió, desde cuándo corre y la cuenta. */
export function usePlazo(regimenId: string, inicial: { reglaId?: string | null; desde?: string | null; dias?: number | null; norma?: string | null } = {}) {
  const [elegido, setElegido] = useState({ regimenId, reglaId: inicial.reglaId ?? null });
  const [desde, setDesde] = useState(inicial.desde === null ? '' : formatoCorto(inicial.desde ?? hoyISO()));
  const [dias, setDias] = useState(inicial.dias ? String(inicial.dias) : '');
  const [normaLibre, setNormaLibre] = useState(inicial.norma ?? '');

  // Al cambiar de régimen, el plazo elegido ya no vale.
  const reglaId = elegido.regimenId === regimenId ? elegido.reglaId : null;
  const regimen = REGIMENES.find((r) => r.id === regimenId) ?? REGIMENES[0];
  const regla = regimen.reglas.find((r) => r.id === reglaId) ?? null;
  const esOtro = reglaId === OTRO;
  const inicio = leerFecha(desde);
  const cuantos = esOtro ? Number(dias) : regla?.dias;

  const { resultado, error } = ((): { resultado?: ResultadoPlazo; error?: string } => {
    if (!reglaId) return {};
    if (!inicio) return { error: 'Escribí la fecha como dd/mm/aaaa.' };
    if (!cuantos) return esOtro ? { error: 'Indicá la cantidad de días del plazo.' } : {};
    try {
      return { resultado: calcularPlazo({ notificacion: inicio, dias: cuantos, regimen, tipoDias: regla?.tipoDias }) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  })();
  const norma = regla ? normaDelRegimen(regimen, regla) : esOtro ? normaLibre.trim() : '';

  return {
    regimen,
    regla,
    reglaId,
    esOtro,
    elegir: (id: string | null) => setElegido({ regimenId, reglaId: id }),
    desde,
    setDesde,
    dias,
    setDias,
    normaLibre,
    setNormaLibre,
    resultado: resultado ?? null,
    error: error ?? null,
    /** Lo que se guarda como norma; vacío si falta. */
    norma,
    /** Lo que se guarda, o null si falta algo. */
    calculado:
      resultado && norma
        ? { fecha: resultado.vencimiento, plazo_dias: resultado.dias, tipo_dias: resultado.tipoDias, norma, cuenta_desde: resultado.notificacion }
        : null,
    titulo: regla?.titulo ?? (cuantos ? `Plazo de ${cuantos} días` : ''),
  };
}
export type Plazo = ReturnType<typeof usePlazo>;

/** Provincia, régimen, plazo y fecha. Con `onRegimen` ausente, la provincia y el régimen ya se saben. */
export function SelectorDePlazo({
  plazo: p,
  onRegimen,
  comunes,
  sinFecha,
}: {
  plazo: Plazo;
  onRegimen?: (id: string) => void;
  /** Los que se muestran primero; los demás, con «Ver todos». */
  comunes?: ReglaRegimen[];
  /** La fecha se pide en otro lado de la pantalla. */
  sinFecha?: boolean;
}) {
  const [todos, setTodos] = useState(false);
  const { regimen, regla } = p;
  const j = regimen.jurisdiccion;
  const cortos = comunes && !todos && comunes.length < regimen.reglas.length;
  const visibles = cortos ? [...comunes, ...(regla && !comunes.includes(regla) ? [regla] : [])] : regimen.reglas;
  // En la Ciudad también rigen los regímenes nacionales: la provincia elegida se recuerda aparte.
  const [provincia, setProvincia] = useState<JurisdiccionConPlazos>(j);
  const actual = regimenesDe(provincia).some((r) => r.id === regimen.id) ? provincia : j;
  const lista = regimenesDe(actual);
  return (
    <>
      {onRegimen ? (
        <>
          <Selector
            etiqueta="Jurisdicción"
            opciones={opciones<JurisdiccionConPlazos>(JURISDICCIONES)}
            valor={actual}
            onCambio={(v) => {
              if (!v) return;
              setProvincia(v);
              onRegimen(regimenesDe(v)[0].id);
            }}
          />
          <Selector etiqueta="Tipo de proceso" opciones={lista.map((r) => ({ valor: r.id, etiqueta: r.nombre }))} valor={regimen.id} onCambio={(v) => v && onRegimen(v)} />
        </>
      ) : null}
      {FALTA_CARGAR[j] && !cortos ? <TextoSuave chico>{FALTA_CARGAR[j]}</TextoSuave> : null}
      <Selector
        etiqueta="¿Qué plazo es?"
        opciones={[...visibles.map((r) => ({ valor: r.id, etiqueta: `${r.titulo} (${r.dias})` })), { valor: OTRO, etiqueta: 'Otro plazo' }]}
        valor={p.reglaId}
        onCambio={p.elegir}
      />
      {cortos ? <Boton titulo={`Ver los ${regimen.reglas.length} plazos de este proceso`} variante="suave" chico onPress={() => setTodos(true)} /> : null}
      {p.esOtro ? (
        <View style={{ gap: 12 }}>
          <Campo etiqueta={`Cantidad de ${NOMBRE_TIPO_DIAS[regimen.tipoDias]}`} keyboardType="number-pad" value={p.dias} onChangeText={p.setDias} />
          <Campo
            etiqueta="Norma que fija el plazo"
            ayuda="Obligatoria para agendarlo. Escribí ley y artículo."
            value={p.normaLibre}
            onChangeText={p.setNormaLibre}
            placeholder="Ej.: Ley 000, art. 00"
          />
        </View>
      ) : null}
      {p.reglaId && !sinFecha ? (
        <Campo
          etiqueta={regla ? `Fecha de ${regla.desde}` : 'Fecha de notificación'}
          value={p.desde}
          onChangeText={p.setDesde}
          placeholder="dd/mm/aaaa"
          keyboardType="numbers-and-punctuation"
        />
      ) : null}
      {p.error ? <Aviso texto={p.error} /> : null}
    </>
  );
}
