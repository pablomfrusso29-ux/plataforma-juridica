// Facturación: queda el lugar. Los números llegan con el cobro por Mercado Pago;
// hasta entonces no se muestra ningún monto.
import { View } from 'react-native';

import { abrirAparte } from '@/components/CitaVerificable';
import { TarjetaNumero } from '@/components/TarjetaNumero';
import { Aviso, Boton, Columnas, estilos, TextoSuave } from '@/components/ui';
import type { Resumen } from '@/lib/tableroAdmin';

import { Dato, Panel } from './piezas';

/** Ingreso de ARCA a la cuenta corriente del monotributo. Pide la clave fiscal allá. */
const ARCA = 'https://auth.afip.gob.ar/contribuyente_/login.xhtml?action=SYSTEM&system=ccam';

const PLANES: Record<string, string> = { gratuito: 'Gratuito', pago: 'Pago', pruebas: 'De pruebas' };

export function Facturacion({ resumen }: { resumen: Resumen }) {
  const { cuentas, planes } = resumen;
  return (
    <>
      <Aviso tono="primario" texto="Todavía no hay cobros. Cuando definas los precios y se conecte Mercado Pago, acá vas a ver lo que entró, lo que salió y los pagos rechazados." />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <TarjetaNumero base="30%" icono="clientes" rotulo="Cuentas" valor={cuentas.total.toLocaleString('es-AR')} detalle={`${cuentas.nuevas.toLocaleString('es-AR')} de este mes`} />
        <TarjetaNumero base="30%" icono="hoy" rotulo="Entraron hace poco" valor={cuentas.activas.toLocaleString('es-AR')} detalle="En los últimos 30 días" />
        <TarjetaNumero base="30%" icono="cobro" rotulo="Abonados que pagan" valor="Sin cobros" />
      </View>
      <Columnas
        izquierda={
          <Panel titulo="Cuentas por plan">
            <View>
              {Object.entries(planes).map(([p, n]) => (
                <Dato key={p} nombre={PLANES[p] ?? p} valor={n.toLocaleString('es-AR')} />
              ))}
            </View>
          </Panel>
        }
        derecha={
          <Panel titulo="Monotributo e Ingresos Brutos" bajada="Se paga un monto fijo por mes según tu categoría, y los dos van juntos en ARCA.">
            <TextoSuave>La categoría y el monto van a aparecer acá cuando haya facturación. Mientras tanto, los ves en ARCA, con tu clave fiscal: la app no la guarda ni la ve.</TextoSuave>
            <View style={estilos.fila}>
              <Boton titulo="Pagar en ARCA" icono="afuera" chico variante="secundario" onPress={() => abrirAparte(ARCA)} />
            </View>
          </Panel>
        }
      />
    </>
  );
}
