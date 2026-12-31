import { useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Etiqueta, Selector, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { anotarSeguimiento, borrarSeguimiento } from '@/lib/datos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import { enOrdenDeFecha, estadoDelVencimiento, NOMBRE_SEGUIMIENTO, sugerencia } from '@/lib/seguimiento-plazos';
import type { SeguimientoVencimiento, Vencimiento } from '@/lib/tipos';

type Anotable = 'pedido' | 'reiterado' | 'parcial';

/** En qué anda un vencimiento, con la fecha de cada cambio. «Cumplido» se marca con el botón de siempre. */
export function SeguimientoDelPlazo({ v, onCambio }: { v: Vencimiento & { seguimiento: SeguimientoVencimiento[] }; onCambio: () => Promise<unknown> }) {
  const hoy = hoyISO();
  const { estado } = estadoDelVencimiento(v);
  const [anotando, setAnotando] = useState(false);
  const [que, setQue] = useState<Anotable>('pedido');
  const [fecha, setFecha] = useState('');
  const [detalle, setDetalle] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const consejo = sugerencia(v, hoy);
  const dia = leerFecha(fecha);

  async function hacer(f: () => Promise<unknown>) {
    setGuardando(true);
    setError(null);
    try {
      await f();
      await onCambio();
      setAnotando(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  function abrir(x: Anotable) {
    setQue(x);
    setFecha(formatoCorto(hoy));
    setDetalle('');
    setError(null);
    setAnotando(true);
  }

  return (
    <Tarjeta style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Subtitulo>Seguimiento</Subtitulo>
        <Etiqueta texto={NOMBRE_SEGUIMIENTO[estado]} tono={estado === 'cumplido' ? 'ok' : consejo ? 'peligro' : estado === 'pendiente' ? 'neutro' : 'urgente'} />
      </View>
      {consejo ? <Aviso texto={consejo} /> : null}
      {v.seguimiento.length === 0 ? <TextoSuave>Anotá cuándo lo pediste y cada vez que lo reiteres. Queda la fecha de cada cambio.</TextoSuave> : null}
      {enOrdenDeFecha(v.seguimiento).map((x) => (
        <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>
              {x.estado === 'pendiente' ? 'Volvió a pendiente' : NOMBRE_SEGUIMIENTO[x.estado]} · {formatoCorto(x.fecha)}
            </Text>
            {x.detalle ? <TextoSuave chico>{x.detalle}</TextoSuave> : null}
          </View>
          {x.estado === 'pedido' || x.estado === 'reiterado' || x.estado === 'parcial' ? <BotonBorrar onConfirmar={() => hacer(() => borrarSeguimiento(x.id))} /> : null}
        </View>
      ))}
      {error ? <Aviso texto={error} /> : null}
      {v.cumplido ? null : anotando ? (
        <View style={{ gap: 12 }}>
          <Selector
            etiqueta="¿Qué pasó?"
            opciones={[
              { valor: 'pedido', etiqueta: 'Lo pedí' },
              { valor: 'reiterado', etiqueta: 'Lo reiteré' },
              { valor: 'parcial', etiqueta: 'Cumplieron en parte' },
            ]}
            valor={que}
            onCambio={(x) => x && setQue(x)}
          />
          <Campo etiqueta="Fecha" value={fecha} onChangeText={setFecha} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
          <Campo etiqueta="A quién o cómo (opcional)" value={detalle} onChangeText={setDetalle} maxLength={300} placeholder="Ej.: por nota a mesa de entradas" />
          {fecha.trim() && (!dia || dia > hoy) ? <TextoSuave chico>La fecha tiene que ser válida y no posterior a hoy.</TextoSuave> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton titulo="Guardar" chico cargando={guardando} deshabilitado={!dia || dia > hoy} onPress={() => hacer(() => anotarSeguimiento({ vencimiento_id: v.id, estado: que, fecha: dia!, detalle: detalle.trim() || null }))} />
            <Boton titulo="Cancelar" variante="texto" chico onPress={() => setAnotando(false)} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Boton titulo={estado === 'pendiente' ? 'Lo pedí' : 'Lo reiteré'} icono={estado === 'pendiente' ? undefined : 'reiterar'} variante={consejo ? 'primario' : 'secundario'} chico onPress={() => abrir(estado === 'pendiente' ? 'pedido' : 'reiterado')} />
          {estado === 'pendiente' ? null : <Boton titulo="Cumplieron en parte" variante="secundario" chico onPress={() => abrir('parcial')} />}
        </View>
      )}
    </Tarjeta>
  );
}
