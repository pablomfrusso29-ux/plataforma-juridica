import { Link } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Campo, Pantalla, Selector, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { contarHabiles, fechaCorta, NOMBRE_TIPO_DIAS, type TipoDias } from '@/lib/plazos';
import { opciones } from '@/lib/tipos';

export default function DiasHabiles() {
  const [tipo, setTipo] = useState<TipoDias>('habiles_judiciales');
  const [desde, setDesde] = useState(formatoCorto(hoyISO()));
  const [hasta, setHasta] = useState('');

  const calculo = (() => {
    const d = leerFecha(desde);
    const h = leerFecha(hasta);
    if (!d || !h) return { error: hasta ? 'Escribí las fechas como dd/mm/aaaa.' : null };
    try {
      return { r: contarHabiles(d, h, tipo) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  })();

  return (
    <Pantalla>
      <Titulo>Días hábiles entre dos fechas</Titulo>
      <TextoSuave>Tierra del Fuego. Se cuenta desde el día siguiente a la fecha inicial hasta la final, inclusive.</TextoSuave>
      <Selector etiqueta="Tipo de días" opciones={opciones(NOMBRE_TIPO_DIAS)} valor={tipo} onCambio={(v) => v && setTipo(v)} />
      <Campo etiqueta="Desde" value={desde} onChangeText={setDesde} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
      <Campo etiqueta="Hasta" value={hasta} onChangeText={setHasta} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
      {calculo.error ? <Aviso texto={calculo.error} /> : null}
      {calculo.r ? (
        <>
          <Tarjeta style={{ gap: 6, paddingVertical: 16 }}>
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
