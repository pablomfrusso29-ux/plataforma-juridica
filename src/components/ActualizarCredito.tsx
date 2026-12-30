// Actualiza un capital laboral con intereses: una liquidación, una condena o lo que
// falta pagar. Lo que el caso ya tiene viene cargado. No usa IA y no guarda nada.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Detalle, Fundamento } from '@/components/recorrido/Actualizacion';
import { Caja, Parrafo } from '@/components/recorrido/piezas';
import { SelectorJurisdiccion } from '@/components/SelectorJurisdiccion';
import { color } from '@/components/tema';
import { Campo, Cargando, TextoSuave, useEscritorio } from '@/components/ui';
import { actualizar, regimenDe } from '@/lib/creditos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { leerNumero, pesos, REFORMA } from '@/lib/liquidacion';
import type { Jurisdiccion } from '@/lib/portales/portales';
import { useIndices } from '@/lib/useIndices';

export type CreditoInicial = { capital: number; inicio: string; inicioJuicio: string; jurisdiccion: Jurisdiccion };

export function ActualizarCredito({ inicial }: { inicial: CreditoInicial }) {
  const ancha = useEscritorio();
  const hoy = hoyISO();
  const [capital, setCapital] = useState(inicial.capital ? inicial.capital.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '');
  const [desde, setDesde] = useState(formatoCorto(inicial.inicio));
  const [hasta, setHasta] = useState(formatoCorto(hoy));
  const [juicio, setJuicio] = useState(formatoCorto(inicial.inicioJuicio));
  const [jurisdiccion, setJurisdiccion] = useState(inicial.jurisdiccion);

  const monto = leerNumero(capital);
  const inicio = leerFecha(desde);
  const fin = leerFecha(hasta);
  const empezo = juicio.trim() ? leerFecha(juicio) : '';
  const regimen = inicio && empezo !== null ? regimenDe(inicio, empezo) : null;
  const problema =
    monto === null
      ? 'Revisá el capital: poné solo el número.'
      : !monto
        ? 'Cargá el capital.'
        : !inicio
          ? 'Cargá desde cuándo corren los intereses, como 04/03/2025.'
          : !fin || fin > hoy
            ? 'Revisá hasta cuándo: no puede ser un día que todavía no llegó.'
            : fin < inicio
              ? 'La fecha final es anterior a la inicial.'
              : empezo === null || (empezo && empezo > hoy)
                ? 'Revisá cuándo empezó el juicio.'
                : !regimen
                  ? `Falta cuándo empezó el juicio: de eso depende la cuenta. Si todavía no empezó, poné la fecha de hoy.`
                  : null;
  const { r, cargando, error } = useIndices((buscar) => (problema ? null : actualizar({ capital: monto!, inicio: inicio!, hoy: fin!, regimen: regimen!, jurisdiccion }, buscar)));

  const campo = { flexGrow: 1, flexBasis: ancha ? 220 : ('100%' as const), minWidth: 0 };
  return (
    <>
      <Caja titulo="Datos">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          <View style={campo}>
            <Campo etiqueta="Capital" value={capital} onChangeText={setCapital} inputMode="decimal" ayuda="Lo que se debe, sin intereses." />
          </View>
          <View style={campo}>
            <Campo etiqueta="Intereses desde (dd/mm/aaaa)" value={desde} onChangeText={setDesde} ayuda="El primer día de mora." />
          </View>
          <View style={campo}>
            <Campo etiqueta="Hasta (dd/mm/aaaa)" value={hasta} onChangeText={setHasta} />
          </View>
          <View style={campo}>
            <Campo etiqueta="Cuándo empezó el juicio" value={juicio} onChangeText={setJuicio} ayuda={`Si fue antes del ${formatoCorto(REFORMA)}, va el art. 55.`} />
          </View>
        </View>
        <SelectorJurisdiccion etiqueta="Dónde tramita" valor={jurisdiccion} onCambio={setJurisdiccion} />
      </Caja>
      <Caja titulo="Resultado">
        {problema ? (
          <Parrafo>{problema}</Parrafo>
        ) : error ? (
          <Parrafo tinta={color.urgente}>{error}</Parrafo>
        ) : cargando ? (
          <Cargando />
        ) : !r ? (
          <Parrafo tinta={color.urgente}>No hay índices para todo ese período, así que no se puede calcular. El CER empieza el 2/2/2002.</Parrafo>
        ) : (
          <>
            <Text selectable accessibilityLiveRegion="polite" style={{ fontSize: 28, lineHeight: 36, fontWeight: '700', color: color.texto, fontVariant: ['tabular-nums'] }}>
              {pesos(r.total)}
            </Text>
            <TextoSuave>
              {pesos(monto!)} de capital y {pesos(r.total - monto!)} de actualización e intereses.
            </TextoSuave>
            <Detalle a={r} hoy={fin!} />
          </>
        )}
        {regimen && !problema ? <Fundamento regimen={regimen} jurisdiccion={jurisdiccion} /> : null}
      </Caja>
    </>
  );
}
