import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, Text } from 'react-native';

import { Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Cargando, Pantalla, TextoSuave } from '@/components/ui';
import { listarEscritos, obtenerExpediente } from '@/lib/datos';
import { MODELOS } from '@/lib/escritos/modelos';
import { ESCRITOS_POR_BLOQUES, PLANTILLAS_REEMPLAZADAS } from '@/lib/escritos/por-bloques';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_FUERO } from '@/lib/plazos';
import { useCarga } from '@/lib/useCarga';

/** Escritos del expediente y modelos para empezar uno nuevo. */
export default function EscritosDelExpediente() {
  const { clienteId, casoId, id } = useLocalSearchParams<{ clienteId: string; casoId: string; id: string }>();
  const { datos: escritos, error, cargando } = useCarga(() => listarEscritos(id), id);
  const { datos: expediente, error: errorExpediente } = useCarga(() => obtenerExpediente(id), id);
  // Los demás modelos citan normas de Tierra del Fuego.
  const deTdf = expediente?.jurisdiccion === 'tdf';
  const ruta = '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]' as const;

  const abrir = (escritoId: string, modelo?: string) =>
    router.push({ pathname: ruta, params: { clienteId, casoId, id, escritoId, ...(modelo ? { modelo } : {}) } });

  const generales = { titulo: 'Para cualquier fuero', modelos: MODELOS.filter((m) => !m.fuero) };
  const grupos: { titulo: string; modelos: typeof MODELOS }[] = !deTdf ? [generales] : [
    generales,
    { titulo: NOMBRE_FUERO.civil, modelos: MODELOS.filter((m) => m.fuero === 'civil' && !m.materia) },
    { titulo: 'Familia: alimentos para los hijos', modelos: MODELOS.filter((m) => m.materia === 'alimentos' && !PLANTILLAS_REEMPLAZADAS.includes(m.id)) },
    { titulo: NOMBRE_FUERO.contencioso, modelos: MODELOS.filter((m) => m.fuero === 'contencioso') },
    { titulo: NOMBRE_FUERO.administrativo, modelos: MODELOS.filter((m) => m.fuero === 'administrativo') },
  ];

  return (
    <Pantalla>
      <Stack.Screen options={{ title: 'Escritos' }} />
      {error ?? errorExpediente ? <Aviso texto={(error ?? errorExpediente)!} /> : null}

      <Seccion titulo="Escritos del expediente">
        {cargando && !escritos ? <Cargando /> : null}
        {escritos && escritos.length === 0 ? <TextoSuave>Todavía no hay escritos.</TextoSuave> : null}
        {(escritos ?? []).map((e) => (
          <Item key={e.id}>
            <Pressable accessibilityRole="button" onPress={() => abrir(e.id)}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{e.titulo}</Text>
              <TextoSuave chico>Modificado el {formatoCorto(e.updated_at.slice(0, 10))}</TextoSuave>
            </Pressable>
          </Item>
        ))}
      </Seccion>

      <Seccion titulo="Nuevo escrito">
        <TextoSuave chico>
          Los modelos se completan con los datos del expediente. Revisá siempre el texto antes de presentarlo.
        </TextoSuave>
        {expediente && !deTdf ? (
          <Aviso texto="Los modelos por fuero citan normas de Tierra del Fuego: en este expediente ves solo los generales." />
        ) : null}
        {deTdf ? (
          <Item>
            <Text style={{ fontSize: 13, fontWeight: '600', color: color.textoSuave }}>Por bloques, sin IA</Text>
            {ESCRITOS_POR_BLOQUES.map((e) => (
              <Pressable
                key={e.modelo}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: e.ruta, params: { clienteId, casoId, expedienteId: id } })}
                style={{ paddingVertical: 6 }}>
                <Text style={{ fontSize: 15, color: color.primario }}>{e.nombre}</Text>
              </Pressable>
            ))}
          </Item>
        ) : null}
        {grupos.map((g) => (
          <Item key={g.titulo}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: color.textoSuave }}>{g.titulo}</Text>
            {g.modelos.map((m) => (
              <Pressable key={m.id} accessibilityRole="button" onPress={() => abrir('nuevo', m.id)} style={{ paddingVertical: 6 }}>
                <Text style={{ fontSize: 15, color: color.primario }}>{m.titulo}</Text>
              </Pressable>
            ))}
          </Item>
        ))}
      </Seccion>
    </Pantalla>
  );
}
