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
  let numero = 0;
  return (
    <View style={{ gap: 10 }}>
      {van.map((d) => (
        <View key={d.titulo} style={{ gap: 6, padding: 14, borderRadius: radio.medio, borderWidth: 1, borderColor: d.rol === 'principal' ? color.primario : color.bordeFuerte }}>
          <View style={{ flexDirection: 'row' }}>
            <Etiqueta texto={d.por_decidir ? 'Falta que decidas si va' : NOMBRE_ROL[d.rol]} tono={d.rol === 'principal' ? 'primario' : undefined} />
          </View>
          <Text selectable style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
            {d.por_decidir ? '' : `${++numero}. `}
            {d.titulo}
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
          {d.admite ? (
            <Parrafo>
              <Negrita>Admite: </Negrita>
              {d.admite}
            </Parrafo>
          ) : null}
          {van.length > 1 && !d.por_decidir ? (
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

/** Una defensa que reconoce deber algo no va sola al escrito: lo resuelve el abogado, con lo que implica cada camino. */
export function DecidirDefensa({ defensa: d, onDecidir }: { defensa: DefensaDelCaso; onDecidir: (titulo: string, va: boolean) => Promise<unknown> }) {
  const [guardando, setGuardando] = useState<'va' | 'no' | null>(null);
  const decidir = async (va: boolean) => {
    setGuardando(va ? 'va' : 'no');
    await onDecidir(d.titulo, va);
    setGuardando(null);
  };
  return (
    <View style={{ gap: 6 }}>
      <Text selectable style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', color: color.texto }}>
        ¿Planteás «{d.titulo}» por si no prospera la principal?
      </Text>
      <Parrafo>
        <Negrita>Admite: </Negrita>
        {d.admite}
      </Parrafo>
      {d.si_va ? (
        <Parrafo>
          <Negrita>Si la planteás: </Negrita>
          {d.si_va}
        </Parrafo>
      ) : null}
      {d.si_se_calla ? (
        <Parrafo>
          <Negrita>Si no la planteás: </Negrita>
          {d.si_se_calla}
        </Parrafo>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Boton titulo="Plantearla en subsidio" accesible={`Plantear en subsidio: ${d.titulo}`} variante="secundario" chico cargando={guardando === 'va'} deshabilitado={!!guardando} onPress={() => decidir(true)} />
        <Boton titulo="No plantearla" accesible={`No plantear: ${d.titulo}`} variante="secundario" chico cargando={guardando === 'no'} deshabilitado={!!guardando} onPress={() => decidir(false)} />
      </View>
    </View>
  );
}
