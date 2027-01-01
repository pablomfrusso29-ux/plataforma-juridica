// Un bloque de la lista «Qué va en el escrito»: la casilla, por qué se propone
// y, si se pide, qué exige la norma y cuándo no conviene usarlo.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { BotonSuave, Enlace } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, TextoSuave } from '@/components/ui';
import type { Bloque } from '@/lib/escritos/bloques';

export function BloqueElegible({
  bloque: b,
  marcado,
  porque,
  aviso,
  onCambio,
  citados,
  onFallos,
}: {
  bloque: Bloque;
  marcado: boolean;
  porque: string;
  aviso: string | null;
  onCambio: (v: boolean) => void;
  /** Cuántos fallos se citan; sin `onFallos`, el bloque no tiene voces donde buscar. */
  citados: number;
  onFallos?: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10, gap: 6 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: marcado }}
        aria-checked={marcado}
        accessibilityLabel={`${b.titulo}. ${porque}`}
        onPress={() => onCambio(!marcado)}
        style={{ flexDirection: 'row', gap: 10, minHeight: 44 }}>
        <View
          style={{
            width: 22,
            height: 22,
            marginTop: 1,
            borderRadius: 5,
            borderWidth: 2,
            borderColor: marcado ? color.primario : color.bordeFuerte,
            backgroundColor: marcado ? color.primario : color.superficie,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {marcado ? <Icono nombre="hecho" tam={15} tinta="#FFFFFF" /> : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{b.titulo}</Text>
          <TextoSuave>{porque}</TextoSuave>
        </View>
      </Pressable>
      {aviso ? <Aviso texto={aviso} /> : null}
      <View style={{ paddingLeft: 32, gap: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <BotonSuave texto={abierto ? 'Ocultar' : 'Cuándo usarlo'} onPress={() => setAbierto(!abierto)} />
          {onFallos && marcado ? <BotonSuave texto={citados ? `Fallos (${citados} en el escrito)` : 'Buscar fallos'} onPress={onFallos} /> : null}
        </View>
        {abierto ? (
          <View style={{ gap: 8, padding: 12, borderRadius: radio.chico, backgroundColor: color.neutroSuave }}>
            <Dato titulo="Qué exige la norma" texto={b.exige} />
            <Dato titulo="Con qué se prueba" texto={b.prueba} />
            <Dato titulo="Cuándo no usarlo" texto={b.cuandoNo} />
            {b.fallos.map((f) => (
              <View key={f.id + f.dice} style={{ gap: 2 }}>
                <Dato titulo="Fallo que podés citar" texto={f.dice} />
                <Enlace texto={f.cita} onPress={() => router.push({ pathname: '/biblioteca/fallos/[id]', params: { id: f.id } })} />
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Dato({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
      <Text style={{ fontWeight: '700' }}>{titulo}: </Text>
      {texto}
    </Text>
  );
}
