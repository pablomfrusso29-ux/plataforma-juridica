// Un casillero por cada rubro del gasto de los hijos. El total lo suma la app.
import { useState } from 'react';
import { View } from 'react-native';

import { Aviso, Campo, useEscritorio } from '@/components/ui';
import { hayDetalle, partirGastos, totalDelMes, unirGastos, type Detalle } from '@/lib/gastos-del-hijo';
import { leerNumero, numero, pesos } from '@/lib/liquidacion';
import { color } from '@/components/tema';

import { RUBROS, type Rubro } from '../../../supabase/functions/_shared/estimado';

import { Negrita, Parrafo } from './piezas';

export type TextosDeGastos = Partial<Record<Rubro, string>>;
export const textosDeGastos = (d: Detalle): TextosDeGastos => Object.fromEntries(Object.entries(d).map(([k, n]) => [k, numero(n)]));

/** Lo escrito, en números; en `mal`, el primer rubro que no lo es. */
export function leerTextosDeGastos(t: TextosDeGastos): { detalle: Detalle; mal: string | null } {
  const leidos = RUBROS.map((r) => ({ ...r, n: leerNumero((t[r.clave] ?? '').trim()) }));
  return { detalle: Object.fromEntries(leidos.flatMap((r) => (r.n ? [[r.clave, r.n]] : []))), mal: leidos.find((r) => r.n === null)?.nombre ?? null };
}

export function GastosPorRubro({ textos, cargado = 0, editable = true, onTextos, onSalir }: { textos: TextosDeGastos; /** El total que se cargó aparte: los rubros lo reparten. */ cargado?: number; editable?: boolean; onTextos: (t: TextosDeGastos) => void; onSalir?: () => void }) {
  const ancha = useEscritorio();
  const { detalle, mal } = leerTextosDeGastos(textos);
  const { total, falta, sobra } = totalDelMes(cargado, detalle);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {RUBROS.map((r) => (
          <View key={r.clave} style={{ flexGrow: 1, flexBasis: ancha ? 200 : '45%', minWidth: 0 }}>
            <Campo etiqueta={r.nombre} accessibilityLabel={`${r.nombre}, por mes`} value={textos[r.clave] ?? ''} onChangeText={(t) => onTextos({ ...textos, [r.clave]: t })} onBlur={onSalir} editable={editable} inputMode="decimal" />
          </View>
        ))}
      </View>
      {mal ? <Parrafo tinta={color.urgente}>Revisá «{mal}»: poné solo el número.</Parrafo> : null}
      {total ? (
        <Parrafo>
          <Negrita>Total por mes: </Negrita>
          {pesos(total)}
          {falta && hayDetalle(detalle) ? `. Falta detallar ${pesos(falta)}.` : ''}
        </Parrafo>
      ) : null}
      {sobra ? <Aviso texto={`Los rubros suman ${pesos(sobra)} más que el gasto total que cargaste (${pesos(cargado)}). Corregí lo que esté mal; si no, se usa la suma de los rubros.`} /> : null}
    </View>
  );
}

/** Para contestar la pregunta por los gastos. Lo que no es un rubro, como un total solo, va en el texto libre. */
export function RespuestaDeGastos({ pregunta, valor, editable, onValor, onListo }: { pregunta: string; valor: string; editable?: boolean; onValor: (t: string) => void; onListo: (t: string) => void }) {
  const { detalle, resto } = partirGastos(valor);
  const [textos, setTextos] = useState(() => textosDeGastos(detalle));
  const [vista, setVista] = useState(valor);
  // Cambió por otro lado, por ejemplo al cargar los montos: se muestra lo nuevo.
  if (valor !== vista) {
    setVista(valor);
    setTextos(textosDeGastos(detalle));
  }
  const poner = (t: string) => {
    setVista(t);
    onValor(t);
  };
  const salir = () => {
    if (!leerTextosDeGastos(textos).mal) onListo(valor);
  };
  return (
    <View style={{ gap: 10 }}>
      <GastosPorRubro
        textos={textos}
        editable={editable}
        onTextos={(t) => {
          setTextos(t);
          poner(unirGastos(leerTextosDeGastos(t).detalle, resto));
        }}
        onSalir={salir}
      />
      <Campo
        etiqueta="Si solo sabe el total, o para aclarar algo"
        accessibilityLabel={`Total o aclaración: ${pregunta}`}
        value={resto}
        onChangeText={(t) => poner(unirGastos(detalle, t))}
        onBlur={salir}
        editable={editable}
        multiline
        maxLength={4000}
        style={{ minHeight: 48 }}
      />
    </View>
  );
}
