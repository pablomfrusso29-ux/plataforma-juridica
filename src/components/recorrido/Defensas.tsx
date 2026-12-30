// Las defensas de la contestación, en capas: se acumulan en el mismo escrito y
// el abogado saca las que no quiere.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Boton, Etiqueta, TextoSuave } from '@/components/ui';
import { color, radio } from '@/components/tema';
import type { DefensaDelCaso, RolDeDefensa } from '../../../supabase/functions/_shared/defensas';

import { Negrita, Parrafo } from './piezas';

export const NOMBRE_ROL: Record<RolDeDefensa, string> = { principal: 'Principal', subsidiaria: 'Si la anterior no prospera', aparte: 'Va aparte' };

export function Defensas({ defensas, onSacar }: { defensas: DefensaDelCaso[]; onSacar: (titulo: string, sacada: boolean) => Promise<unknown> }) {
  const [guardando, setGuardando] = useState<string | null>(null);
  const van = defensas.filter((d) => !d.sacada);
  const fuera = defensas.filter((d) => d.sacada);
  const cambiar = async (titulo: string, sacada: boolean) => {
    setGuardando(titulo);
    await onSacar(titulo, sacada);
    setGuardando(null);
  };
  return (
    <View style={{ gap: 10 }}>
      {van.map((d, i) => (
        <View key={d.titulo} style={{ gap: 6, padding: 14, borderRadius: radio.medio, borderWidth: 1, borderColor: d.rol === 'principal' ? color.primario : color.bordeFuerte }}>
          <View style={{ flexDirection: 'row' }}>
            <Etiqueta texto={NOMBRE_ROL[d.rol]} tono={d.rol === 'principal' ? 'primario' : undefined} />
          </View>
          <Text selectable style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
            {i + 1}. {d.titulo}
          </Text>
          {d.sostiene ? <Parrafo>{d.sostiene}</Parrafo> : null}
          {d.requiere ? (
            <Parrafo>
              <Negrita>Pide: </Negrita>
              {d.requiere}
            </Parrafo>
          ) : null}
          {d.en_contra ? (
            <Parrafo>
              <Negrita>En contra: </Negrita>
              {d.en_contra}
            </Parrafo>
          ) : null}
          {van.length > 1 ? (
            <View style={{ flexDirection: 'row' }}>
              <Boton titulo="Sacar" accesible={`Sacar la defensa: ${d.titulo}`} variante="secundario" chico cargando={guardando === d.titulo} deshabilitado={!!guardando} onPress={() => cambiar(d.titulo, true)} />
            </View>
          ) : null}
        </View>
      ))}
      {fuera.length > 0 ? <TextoSuave>Las que sacaste no van en el escrito:</TextoSuave> : null}
      {fuera.map((d) => (
        <View key={d.titulo} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, color: color.textoSuave, textDecorationLine: 'line-through' }}>{d.titulo}</Text>
          <Boton titulo="Volver a poner" accesible={`Volver a poner la defensa: ${d.titulo}`} variante="secundario" chico cargando={guardando === d.titulo} deshabilitado={!!guardando} onPress={() => cambiar(d.titulo, false)} />
        </View>
      ))}
    </View>
  );
}
