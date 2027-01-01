// Cuánto gasta la app en IA: por mes, por trabajo, por modelo y por cuenta.
import { useState } from 'react';
import { View } from 'react-native';

import { TarjetaNumero } from '@/components/TarjetaNumero';
import { Aviso, Columnas, Selector, TextoSuave } from '@/components/ui';
import { dolares, meses, nombreDelMes, porCuenta, porModelo, porTrabajo, totalDe } from '@/lib/costoIA';
import { hoyISO } from '@/lib/fechas';
import type { Resumen } from '@/lib/tableroAdmin';

import { Barras, Panel } from './piezas';

export function CostoIA({ resumen }: { resumen: Resumen }) {
  const hoy = hoyISO().slice(0, 7);
  const lista = meses(resumen.uso, hoy);
  const [mes, setMes] = useState(hoy);
  const delMes = resumen.uso.filter((u) => u.mes === mes);
  const total = totalDe(delMes);
  const pedidos = delMes.reduce((s, u) => s + u.pedidos, 0);
  const actual = mes === hoy;
  return (
    <>
      {lista.length > 1 ? <Selector enTira opciones={[...lista].reverse().map((m) => ({ valor: m, etiqueta: nombreDelMes(m) }))} valor={mes} onCambio={(m) => setMes(m ?? hoy)} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <TarjetaNumero base="40%" icono="ia" rotulo={actual ? 'Este mes, hasta hoy' : nombreDelMes(mes)} valor={dolares(total)} />
        <TarjetaNumero base="40%" icono="creditos" rotulo="Pedidos a la IA" valor={pedidos.toLocaleString('es-AR')} detalle={pedidos ? `${dolares(total / pedidos)} cada uno, en promedio` : undefined} />
      </View>
      {pedidos === 0 ? (
        <Aviso tono="primario" texto={actual ? 'Este mes todavía no se usó la IA.' : 'Ese mes no se usó la IA.'} />
      ) : (
        <Columnas
          izquierda={
            <Panel titulo="En qué se fue">
              <Barras filas={porTrabajo(delMes)} />
            </Panel>
          }
          derecha={
            <Panel titulo="Con qué modelo">
              <Barras filas={porModelo(delMes)} />
            </Panel>
          }
        />
      )}
      {lista.length > 1 ? (
        <Panel titulo="Mes por mes">
          <Barras
            filas={[...lista].reverse().map((m) => {
              const u = resumen.uso.filter((x) => x.mes === m);
              return { nombre: nombreDelMes(m), dolares: totalDe(u), pedidos: u.reduce((s, x) => s + x.pedidos, 0) };
            })}
          />
        </Panel>
      ) : null}
      {actual && resumen.uso_por_cuenta.length ? (
        <Panel titulo="Quiénes la usan más" bajada="Este mes. Se ve cuánto gastó cada cuenta, no en qué casos.">
          <Barras filas={porCuenta(resumen.uso_por_cuenta).slice(0, 10)} />
        </Panel>
      ) : null}
      <TextoSuave chico>Lo calcula la app con los precios de lista de cada modelo. Lo que te cobran Anthropic y Deepgram puede variar un poco, por impuestos y por las pruebas que se hacen fuera de la app.</TextoSuave>
    </>
  );
}
