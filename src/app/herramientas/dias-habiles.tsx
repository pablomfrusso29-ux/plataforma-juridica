import { Link } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Campo, Pantalla, Selector, Tarjeta, TextoSuave } from '@/components/ui';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { contarHabiles, fechaCorta, NOMBRE_TIPO_DIAS, tienePlazos, type JurisdiccionConPlazos, type TipoDias } from '@/lib/plazos';
import { NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import { opciones } from '@/lib/tipos';
import { useMiJurisdiccion } from '@/lib/useMiJurisdiccion';

const { otra: _sinPlazos, ...JURISDICCIONES } = NOMBRE_JURISDICCION;

export default function DiasHabiles() {
  const [tipo, setTipo] = useState<TipoDias>('habiles_judiciales');
  const mia = useMiJurisdiccion();
  const [elegida, setJurisdiccion] = useState<JurisdiccionConPlazos | null>(null);
  const jurisdiccion = elegida ?? (mia && tienePlazos(mia) ? mia : 'tdf');
  const [desde, setDesde] = useState(formatoCorto(hoyISO()));
  const [hasta, setHasta] = useState('');

  const calculo = (() => {
    const d = leerFecha(desde);
    const h = leerFecha(hasta);
    if (!d || !h) return { error: hasta ? 'Escribí las fechas como dd/mm/aaaa.' : null };
    try {
      return { r: contarHabiles(d, h, tipo, jurisdiccion) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  })();

  return (
    <Pantalla titulo="Días hábiles entre dos fechas">
      <TextoSuave>Se cuenta desde el día siguiente a la fecha inicial hasta la final, inclusive.</TextoSuave>
      <Selector
        etiqueta="Jurisdicción"
        opciones={opciones<JurisdiccionConPlazos>(JURISDICCIONES)}
        valor={jurisdiccion}
        onCambio={(v) => {
          if (!v) return;
          setJurisdiccion(v);
          // Fuera de Tierra del Fuego está cargado solo el calendario judicial.
          if (v !== 'tdf') setTipo('habiles_judiciales');
        }}
      />
      {jurisdiccion === 'tdf' ? (
        <Selector etiqueta="Tipo de días" opciones={opciones(NOMBRE_TIPO_DIAS).filter((o) => o.valor !== 'corridos')} valor={tipo} onCambio={(v) => v && setTipo(v)} />
      ) : null}
      <Campo etiqueta="Desde" value={desde} onChangeText={setDesde} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
      <Campo etiqueta="Hasta" value={hasta} onChangeText={setHasta} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
      {calculo.error ? <Aviso texto={calculo.error} /> : null}
      {calculo.r ? (
        <>
          <Tarjeta style={{ gap: 6 }}>
            <Text style={{ fontSize: 22, fontWeight: '600', color: color.texto }}>
              {calculo.r.habiles} {NOMBRE_TIPO_DIAS[tipo]}
            </Text>
            <TextoSuave>{calculo.r.corridos} días corridos.</TextoSuave>
          </Tarjeta>
          {calculo.r.inhabiles.length > 0 ? (
            <Tarjeta style={{ gap: 4 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Días inhábiles en el período (además de fines de semana)</Text>
              {calculo.r.inhabiles.map((i) => (
                <View key={i.fecha}>
                  <Text style={{ fontSize: 13, color: color.texto }}>
                    {fechaCorta(i.fecha)}: {i.motivo}
                    {i.fuente ? ` (${i.fuente.norma})` : ''}
                  </Text>
                </View>
              ))}
            </Tarjeta>
          ) : null}
          {calculo.r.avisos.map((a) => (
            <Aviso key={a} texto={a} />
          ))}
        </>
      ) : null}
      <Link href="/herramientas" style={{ color: color.primario, fontSize: 14 }}>
        Más herramientas
      </Link>
    </Pantalla>
  );
}
