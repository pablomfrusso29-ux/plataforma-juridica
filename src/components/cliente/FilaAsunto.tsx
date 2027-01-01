// Un asunto del cliente en un renglón. Se toca entero y lleva a un solo lugar:
// el recorrido de cinco pasos, donde quedó.
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { color, colorVia } from '@/components/tema';
import { Etiqueta, useEscritorio } from '@/components/ui';
import { NOMBRE_VIA, type Asunto, type Via } from '@/lib/asuntos';

import { CajaFecha } from './CajaFecha';

export function EtiquetaVia({ via }: { via: Via }) {
  const t = colorVia[via];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderRadius: 6, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: t.fondo, borderColor: t.borde }}>
      <Icono nombre={via} tam={13} tinta={t.tinta} />
      <Text style={{ fontSize: 11, lineHeight: 16, fontWeight: '700', textTransform: 'uppercase', color: t.tinta }}>{NOMBRE_VIA[via]}</Text>
    </View>
  );
}

export function abrirAsunto(a: Asunto, clienteId: string) {
  if (a.contrato) {
    router.push({ pathname: '/clientes/[clienteId]/contratos/[consultaId]', params: { clienteId, consultaId: a.contrato.consultaId } });
  } else if (a.recorrido) {
    const { consultaId, problemaId } = a.recorrido;
    router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId, ...(problemaId && { problemaId }) } });
  } else {
    router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: a.caso!.id } });
  }
}

export function FilaAsunto({ a, clienteId, cliente }: { a: Asunto; clienteId: string; /** Fuera de la tarjeta del cliente hay que decir de quién es. */ cliente?: string }) {
  const ancha = useEscritorio();
  const { proximo } = a;
  // Si es una tarea sin fecha ya lo dice el cuadrito.
  const cuando = proximo.grupo === 'hacer' ? '' : proximo.cuando;
  const via = a.via ? <EtiquetaVia via={a.via} /> : null;
  // En la lista larga del celular la vía va abajo, con lo demás, para que entren más casos.
  const viaAbajo = !ancha && !!cliente;
  const estado = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: ancha ? 'flex-end' : 'flex-start', gap: 6 }}>
      {viaAbajo ? via : null}
      {a.documentos > 0 ? <Etiqueta texto={a.documentos === 1 ? 'Falta 1 documento' : `Faltan ${a.documentos} documentos`} tono="urgente" /> : null}
      <Etiqueta texto={a.paso} tono={a.tono} />
    </View>
  );
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => abrirAsunto(a, clienteId)}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexDirection: 'row',
        alignItems: ancha ? 'center' : 'flex-start',
        gap: 14,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: color.lineaSuave,
        backgroundColor: pressed || hovered ? color.primarioSuave : color.superficie,
      })}>
      <CajaFecha p={proximo} />
      {/* Ancho fijo para que los títulos queden alineados de un renglón a otro. */}
      {ancha ? <View style={{ width: 142 }}>{via}</View> : null}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        {ancha || viaAbajo ? null : via}
        <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>{a.titulo}</Text>
        {a.seDistingue ? <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: color.texto }}>{a.seDistingue}</Text> : null}
        {cliente ? <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{cliente}</Text> : null}
        <Text style={{ fontSize: 14, lineHeight: 20, color: proximo.urgente ? color.urgente : color.neutroTexto }}>
          {proximo.titulo}
          {cuando ? <Text style={{ color: proximo.urgente ? color.urgente : color.textoSuave }}> · {cuando}</Text> : null}
        </Text>
        {ancha ? null : <View style={{ paddingTop: 3 }}>{estado}</View>}
      </View>
      {ancha ? estado : null}
      <View style={{ alignSelf: 'center' }}>
        <Icono nombre="cerrado" tam={18} tinta={color.textoAyuda} />
      </View>
    </Pressable>
  );
}
