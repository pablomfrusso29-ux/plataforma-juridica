import { useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, TextoSuave } from '@/components/ui';
import { buscarFallos, cantidadDeFallos, type FalloTdf } from '@/lib/fallos';
import { formatoCorto } from '@/lib/fechas';
import { useCarga } from '@/lib/useCarga';

/** Buscador del índice propio de fallos de Tierra del Fuego. */
export default function Fallos() {
  const { datos: total } = useCarga(cantidadDeFallos);
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<FalloTdf[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function buscar() {
    setError(null);
    setBuscando(true);
    try {
      setResultados(await buscarFallos({ texto }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBuscando(false);
    }
  }

  return (
    <Pantalla
      arriba={false}
      doble
      titulo="Fallos de Tierra del Fuego"
      detalle={
        <TextoSuave>
          Fallos publicados por el Poder Judicial de Tierra del Fuego. Cada ficha tiene un sumario propio y el enlace al texto
          oficial: leé siempre el fallo completo antes de citarlo.
        </TextoSuave>
      }>
      {total === 0 ? <Aviso tono="primario" texto="El índice todavía se está cargando." /> : null}
      {total ? <TextoSuave chico>{total} fallos indexados.</TextoSuave> : null}
      <Campo
        etiqueta="Buscar"
        value={texto}
        onChangeText={setTexto}
        placeholder="Ej.: empleo público cesantía"
        onSubmitEditing={buscar}
        returnKeyType="search"
      />
      <View style={{ flexDirection: 'row' }}>
        <Boton titulo="Buscar" chico cargando={buscando} onPress={buscar} />
      </View>
      {error ? <Aviso texto={error} /> : null}
      {buscando ? <Cargando /> : null}
      {resultados && resultados.length === 0 ? <TextoSuave>No hay fallos que coincidan.</TextoSuave> : null}
      {(resultados ?? []).map((f) => (
        <Tarjeta key={f.id} onPress={() => Linking.openURL(f.url)}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{f.caratula ?? 'Sin carátula'}</Text>
          <TextoSuave chico>
            {[f.tribunal, f.fecha ? formatoCorto(f.fecha) : null, f.numero, f.tipo_resolucion].filter(Boolean).join(' · ')}
          </TextoSuave>
          {f.sumario ? <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{f.sumario}</Text> : null}
          <Text style={{ fontSize: 13, color: color.primario }}>Abrir el fallo oficial</Text>
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
