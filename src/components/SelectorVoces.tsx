import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { normalizar } from '@/lib/tesauro';
import { buscarVoces, sinonimoQueCoincide, useVoces, vozPorNombre, type Voz } from '@/lib/voces';

import { Icono } from '@/components/Icono';
import { color } from './tema';
import { Campo, TextoSuave, estilos } from './ui';

/**
 * Elige voces del tesauro (tabla voces), buscando también por sinónimos. Se
 * puede sumar una voz que no está en el tesauro: queda marcada para
 * proponerla después como voz nueva.
 */
export function SelectorVoces({ voces, onCambio }: { voces: string[]; onCambio: (v: string[]) => void }) {
  const { voces: tesauro, error } = useVoces();
  const [texto, setTexto] = useState('');
  const sugeridas = buscarVoces(tesauro, texto).filter((v) => !voces.some((x) => normalizar(x) === normalizar(v.nombre)));
  const libre = texto.trim();
  const libreYaEsta =
    !libre || voces.some((x) => normalizar(x) === normalizar(libre)) || !!vozPorNombre(tesauro, libre);

  function sumar(v: string) {
    onCambio([...voces, v]);
    setTexto('');
  }

  return (
    <View style={{ gap: 8 }}>
      <Campo
        etiqueta="Voces del tesauro"
        value={texto}
        onChangeText={setTexto}
        placeholder="Escribí para buscar: silencio, despido, licitación…"
        autoCorrect={false}
      />
      {error ? <TextoSuave chico>No se pudo cargar el tesauro: {error}</TextoSuave> : null}
      {voces.length > 0 ? (
        <View style={estilos.fila}>
          {voces.map((v) => (
            <ChipVoz key={v} voz={v} onQuitar={() => onCambio(voces.filter((x) => x !== v))} />
          ))}
        </View>
      ) : null}
      {sugeridas.length > 0 ? (
        <ListaVoces voces={sugeridas} texto={texto} onElegir={(v) => sumar(v.nombre)} />
      ) : null}
      {!libreYaEsta && tesauro.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => sumar(libre)} style={{ paddingVertical: 8 }}>
          <Text style={{ fontSize: 14, color: color.primario, fontWeight: '600' }}>
            + Sumar «{libre}» (no está en el tesauro)
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Resultados de una búsqueda de voces, con el sinónimo que coincidió. */
export function ListaVoces({ voces, texto, onElegir }: { voces: Voz[]; texto: string; onElegir: (v: Voz) => void }) {
  return (
    <View style={{ gap: 2 }}>
      {voces.map((v) => {
        const sinonimo = sinonimoQueCoincide(v, texto);
        return (
          <Pressable
            key={v.id}
            accessibilityRole="button"
            onPress={() => onElegir(v)}
            style={({ pressed }) => [
              { paddingVertical: 10, paddingHorizontal: 8, borderRadius: 8 },
              pressed && { backgroundColor: color.neutroSuave },
            ]}>
            <Text style={{ fontSize: 15, color: color.texto }}>+ {v.nombre}</Text>
            <TextoSuave chico>{[v.materia, sinonimo && `sinónimo: ${sinonimo}`].filter(Boolean).join(' · ')}</TextoSuave>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Chip de una voz. Con vozId lleva a la pantalla de la voz; sugerida la marca
 * como sin revisar; si el nombre no está en el tesauro, «fuera del tesauro».
 */
export function ChipVoz({
  voz,
  vozId,
  sugerida,
  onQuitar,
  onPress,
}: {
  voz: string;
  vozId?: number;
  sugerida?: boolean;
  onQuitar?: () => void;
  onPress?: () => void;
}) {
  const { voces } = useVoces();
  const fuera = !vozId && voces.length > 0 && !vozPorNombre(voces, voz);
  const irAVoz = vozId ? () => router.push({ pathname: '/biblioteca/voz/[id]', params: { id: String(vozId) } }) : undefined;
  const accion = onQuitar ?? onPress ?? irAVoz;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={onQuitar ? `Quitar ${voz}` : sugerida ? `${voz}, voz sugerida sin revisar` : voz}
      onPress={accion}
      disabled={!accion}
      style={[estilos.opcion, { minHeight: 36, paddingVertical: 6 }, (fuera || sugerida) && { borderStyle: 'dashed' }]}>
      <Text style={[estilos.opcionTexto, { fontSize: 14 }]}>
        {voz}
        {fuera ? ' · fuera del tesauro' : ''}
        {onQuitar ? '  ' : ''}
        {onQuitar ? <Icono nombre="cerrar" tam={13} /> : null}
      </Text>
    </Pressable>
  );
}

/** Chips de las voces de una fuente, con la leyenda si son sugeridas. */
export function VocesDeFuente({ voces }: { voces: { id: number; nombre: string; sugerida: boolean }[] }) {
  if (voces.length === 0) return <TextoSuave>Sin voces asignadas todavía.</TextoSuave>;
  const sinRevisar = voces.every((v) => v.sugerida);
  return (
    <View style={{ gap: 6 }}>
      <View style={estilos.fila}>
        {voces.map((v) => (
          <ChipVoz key={v.id} voz={v.nombre} vozId={v.id} sugerida={v.sugerida} />
        ))}
      </View>
      {sinRevisar ? <TextoSuave chico>{voces.length === 1 ? 'Voz sugerida, sin revisar' : 'Voces sugeridas, sin revisar'}</TextoSuave> : null}
    </View>
  );
}
