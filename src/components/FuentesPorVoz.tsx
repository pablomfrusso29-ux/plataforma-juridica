import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { abrirResultado } from '@/lib/abrir-resultado';
import { buscarBiblioteca, CLASES } from '@/lib/biblioteca';
import { formatoCorto } from '@/lib/fechas';
import { useCarga } from '@/lib/useCarga';

import { InsigniaTipo } from './InsigniaTipo';
import { color } from './tema';
import { Boton, Cargando, Tarjeta, TextoSuave } from './ui';

/**
 * «Fuentes por voz»: los 3 mejores resultados de cada clase de la biblioteca
 * para unas voces del tesauro (por ejemplo, las de un problema jurídico).
 */
export function FuentesPorVoz({ voces }: { voces: number[] }) {
  const clave = [...voces].sort((a, b) => a - b).join(',');
  const { datos, error, cargando } = useCarga(() => (voces.length ? buscarBiblioteca('', voces, 3) : Promise.resolve([])), clave);
  if (voces.length === 0) return <TextoSuave>Sin voces asignadas: no hay fuentes por voz.</TextoSuave>;
  if (cargando && !datos) return <Cargando />;
  if (error) return <TextoSuave>No se pudo buscar en la biblioteca: {error}</TextoSuave>;
  const resultados = datos ?? [];
  return (
    <View style={{ gap: 10 }}>
      {CLASES.map((c) => {
        const de = resultados.filter((r) => r.clase === c);
        return (
          <View key={c} style={{ gap: 6 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>{c}</Text>
            {de.length === 0 ? <TextoSuave chico>Sin fuente encontrada.</TextoSuave> : null}
            {de.map((r) => (
              <Tarjeta key={`${r.tipo}-${r.fuente_id}`} onPress={() => abrirResultado(r)}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  <InsigniaTipo tipo={r.subtipo} chica />
                  <Text style={{ flex: 1, fontSize: 14, color: color.texto }}>{r.titulo.trim()}</Text>
                </View>
                <TextoSuave chico>
                  {[r.organo, r.fecha && formatoCorto(r.fecha), !r.enlace_publico && 'Sin enlace público'].filter(Boolean).join(' · ')}
                </TextoSuave>
              </Tarjeta>
            ))}
          </View>
        );
      })}
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Ver todo en Biblioteca"
          variante="secundario"
          chico
          onPress={() => router.push({ pathname: '/biblioteca', params: { voz: String(voces[0]) } })}
        />
      </View>
    </View>
  );
}
