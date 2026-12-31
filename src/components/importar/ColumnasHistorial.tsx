// Las columnas del historial: qué es cada una y cuáles entran. Lo que puede traer
// notas propias (detalle, montos, terceros) no entra si el abogado no lo marca.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Columnas, Etiqueta, Fila, Lista, Selector, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { CAMPOS_HISTORIAL, elegirDestino, NOMBRE_CAMPO_HISTORIAL, type ColumnaHistorial, type Destino } from '@/lib/importar/historial';
import type { HojaHistorial } from '@/lib/importar/libro';

const NOMBRE: Record<Destino, string> = { ...NOMBRE_CAMPO_HISTORIAL, sumar: 'Se suma al detalle' };

export function ColumnasHistorial({ hojas, onColumnas }: { hojas: HojaHistorial[]; onColumnas: (c: ColumnaHistorial[]) => void }) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const { encabezados, columnas } = hojas[0].r;
  const filas = hojas.flatMap((h) => h.r.filas);
  const entra = (es: Destino) => columnas.some((c) => c.es === es && c.entra);
  const visibles = columnas.map((c, k) => ({ c, k, ejemplo: filas.find((f) => !f.corrida && f.celdas[k])?.celdas[k] ?? null })).filter((x) => x.ejemplo || encabezados[x.k]);
  return (
    <Columnas
      proporcion={1.4}
      izquierda={
        <Lista titulo="¿Qué columnas entran?">
          {visibles.map(({ c, k, ejemplo }) => {
            const nombre = encabezados[k] || `Columna ${k + 1}, sin encabezado`;
            return (
              <Fila key={k}>
                <View style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{nombre}</Text>
                      <Text numberOfLines={1} style={{ fontSize: 13, lineHeight: 18, color: color.textoSuave }}>
                        {ejemplo ? `Ej.: ${ejemplo}` : 'Vacía'}
                      </Text>
                    </View>
                    <Etiqueta texto={!ejemplo ? 'Sin datos' : c.entra ? NOMBRE[c.es] : 'No entra'} tono={c.entra && ejemplo ? 'primario' : 'neutro'} />
                  </View>
                  {c.ajena && !c.entra ? <TextoSuave chico>Lleva a un sitio que no es un portal judicial: queda afuera, salvo que la sumes.</TextoSuave> : null}
                  {ejemplo ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
                      <Boton
                        titulo={c.entra ? 'Dejar afuera' : 'Que entre'}
                        accesible={`${c.entra ? 'Dejar afuera' : 'Que entre'}: ${nombre}`}
                        variante="texto"
                        chico
                        onPress={() => onColumnas(columnas.map((x, i) => (i === k ? { ...x, entra: !x.entra } : x)))}
                      />
                      <Boton titulo="Es otra cosa" accesible={`Es otra cosa: ${nombre}`} variante="texto" chico onPress={() => setAbierta(abierta === k ? null : k)} />
                    </View>
                  ) : null}
                </View>
                {abierta === k ? (
                  <Selector<Destino>
                    etiqueta="Es…"
                    opciones={[...CAMPOS_HISTORIAL, 'sumar' as const].map((valor) => ({ valor, etiqueta: NOMBRE[valor] }))}
                    valor={c.es}
                    onCambio={(v) => {
                      if (v) onColumnas(elegirDestino(columnas, k, v));
                      setAbierta(null);
                    }}
                  />
                ) : null}
              </Fila>
            );
          })}
        </Lista>
      }
      derecha={
        <Tarjeta style={{ gap: 10 }}>
          <Subtitulo>{hojas.length === 1 ? hojas[0].nombre : `${hojas.length} hojas con las mismas columnas`}</Subtitulo>
          <TextoSuave>
            {filas.length === 1 ? '1 fila' : `${filas.length.toLocaleString('es-AR')} filas`}
            {hojas.length > 1 ? `: ${hojas.slice(0, 4).map((h) => h.nombre).join(', ')}${hojas.length > 4 ? '…' : ''}` : ''}
          </TextoSuave>
          <TextoSuave>El detalle, los montos y lo demás no entran si no los marcás: fijate que no haya notas internas ni datos que no puedas sacar de donde están.</TextoSuave>
          {!entra('numero') && !entra('caratula') ? <Aviso tono="primario" texto="No dice de qué causa es cada fila: se toma del nombre de la hoja, y si no se reconoce, te lo pregunta después." /> : null}
          {!entra('fecha') && !entra('enlace') ? <Aviso texto="Decí qué columna es la fecha. Si está escrita adentro del texto, la app la separa." /> : null}
        </Tarjeta>
      }
    />
  );
}
