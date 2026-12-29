// Un asunto del cliente en un renglón. Se toca entero y lleva a un solo lugar:
// el recorrido de cinco pasos, donde quedó.
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Etiqueta, useEscritorio } from '@/components/ui';
import { NOMBRE_VIA, type Asunto, type Via } from '@/lib/asuntos';

import { CajaFecha } from './CajaFecha';

const TONO_VIA: Record<Via, { fondo: string; borde: string; tinta: string }> = {
  judicial: { fondo: '#E4EDF8', borde: '#B9CFEA', tinta: '#1B4F8F' },
  administrativo: { fondo: '#F1EAFB', borde: '#D8C7F2', tinta: '#5B2A98' },
  extrajudicial: { fondo: '#DFF5F1', borde: '#A5DDD3', tinta: '#115E59' },
};

function EtiquetaVia({ via }: { via: Via }) {
  const t = TONO_VIA[via];
  return (
    <View style={{ alignSelf: 'flex-start', borderRadius: 6, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: t.fondo, borderColor: t.borde }}>
      <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: '700', color: t.tinta }}>{NOMBRE_VIA[via]}</Text>
    </View>
  );
}

function abrir(a: Asunto, clienteId: string) {
  if (a.recorrido) {
    const { consultaId, problemaId } = a.recorrido;
    router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId, ...(problemaId && { problemaId }) } });
  } else {
    router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: a.caso!.id } });
  }
}

export function FilaAsunto({ a, clienteId }: { a: Asunto; clienteId: string }) {
  const ancha = useEscritorio();
  const { proximo } = a;
  // Si es una tarea sin fecha ya lo dice el cuadrito.
  const cuando = proximo.grupo === 'hacer' ? '' : proximo.cuando;
  const estado = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: ancha ? 'flex-end' : 'flex-start', gap: 6 }}>
      {a.documentos > 0 ? <Etiqueta texto={a.documentos === 1 ? 'Falta 1 documento' : `Faltan ${a.documentos} documentos`} tono="urgente" /> : null}
      <Etiqueta texto={a.paso} tono={a.tono} />
    </View>
  );
  const via = a.via ? <EtiquetaVia via={a.via} /> : null;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => abrir(a, clienteId)}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexDirection: 'row',
        alignItems: ancha ? 'center' : 'flex-start',
        gap: 14,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: color.linea,
        backgroundColor: pressed ? color.primarioSuave : hovered ? '#F4F8FD' : color.superficie,
      })}>
      <CajaFecha p={proximo} />
      {/* Ancho fijo para que los títulos queden alineados de un renglón a otro. */}
      {ancha ? <View style={{ width: 118 }}>{via}</View> : null}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        {ancha ? null : via}
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{a.titulo}</Text>
        <Text style={{ fontSize: 15, lineHeight: 21, color: proximo.urgente ? color.urgente : color.neutroTexto }}>
          {proximo.titulo}
          {cuando ? <Text style={{ color: proximo.urgente ? color.urgente : color.textoSuave }}> · {cuando}</Text> : null}
        </Text>
        {ancha ? null : <View style={{ paddingTop: 3 }}>{estado}</View>}
      </View>
      {ancha ? estado : null}
      <Text aria-hidden style={{ alignSelf: 'center', fontSize: 22, lineHeight: 26, color: color.textoAyuda }}>
        ›
      </Text>
    </Pressable>
  );
}
