// Qué es cada columna. La app lo propone; lo que no reconoce lo dice y va a una nota.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { SelectorJurisdiccion } from '@/components/SelectorJurisdiccion';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo as CampoDeTexto, Columnas, Etiqueta, Fila, Lista, Selector, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import { CAMPOS, elegirCampo, NOMBRE_CAMPO, type Campo, type Mapa, type Reconocida } from '@/lib/importar/columnas';
import type { Hoja } from '@/lib/importar/planilla';
import type { Jurisdiccion } from '@/lib/portales/portales';

const A_NOTA = 'nota';

export function ElegirColumnas({
  archivo,
  hojas,
  hoja,
  onHoja,
  reconocida: r,
  onMapa,
  jurisdiccion,
  onJurisdiccion,
  clienteUnico,
  onClienteUnico,
  maximo,
  onSeguir,
  onOtra,
}: {
  archivo: string;
  hojas: Hoja[];
  hoja: number;
  onHoja: (k: number) => void;
  reconocida: Reconocida;
  onMapa: (m: Mapa) => void;
  jurisdiccion: Jurisdiccion | null;
  onJurisdiccion: (j: Jurisdiccion) => void;
  clienteUnico: string;
  onClienteUnico: (t: string) => void;
  maximo: number;
  onSeguir: () => void;
  onOtra: () => void;
}) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const conDatos = r.encabezados.map((_, k) => r.filas.find((f) => !f.corrida && f.celdas[k])?.celdas[k] ?? null);
  // Una columna sin encabezado y sin datos no es nada.
  const columnas = r.encabezados.map((e, k) => ({ k, encabezado: e, ejemplo: conDatos[k] })).filter((c) => c.encabezado || c.ejemplo);
  const sinCliente = !r.mapa.includes('cliente');
  const falta =
    r.filas.length === 0
      ? 'Esta hoja no tiene causas debajo del encabezado.'
      : r.filas.length > maximo
        ? `Tiene ${r.filas.length.toLocaleString('es-AR')} filas y se importan hasta ${maximo.toLocaleString('es-AR')} por vez. Dividila en dos planillas.`
        : !r.mapa.includes('caratula')
          ? 'Decí qué columna es la carátula.'
          : null;

  return (
    <Columnas
      proporcion={1.4}
      izquierda={
        <Lista titulo="¿Qué es cada columna?">
          {columnas.map(({ k, encabezado, ejemplo }) => {
            const campo = r.mapa[k];
            return (
              <Fila key={k}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${encabezado || `Columna ${k + 1}`}: ${campo ? NOMBRE_CAMPO[campo] : 'va a una nota'}. Cambiar`}
                  aria-expanded={abierta === k}
                  onPress={() => setAbierta(abierta === k ? null : k)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{encabezado || `Columna ${k + 1}, sin encabezado`}</Text>
                    <Text numberOfLines={1} style={{ fontSize: 13, lineHeight: 18, color: color.textoSuave }}>
                      {ejemplo ? `Ej.: ${ejemplo}` : 'Vacía'}
                    </Text>
                  </View>
                  <View style={{ flexShrink: 1, maxWidth: '48%' }}>
                    <Etiqueta texto={campo ? NOMBRE_CAMPO[campo] : ejemplo ? 'Va a una nota' : 'Sin datos'} tono={campo ? 'primario' : ejemplo ? 'urgente' : 'neutro'} />
                  </View>
                  <Icono nombre={abierta === k ? 'abierto' : 'cerrado'} />
                </Pressable>
                {abierta === k ? (
                  <Selector<Campo | typeof A_NOTA>
                    etiqueta="Es…"
                    opciones={[...CAMPOS.map((c) => ({ valor: c, etiqueta: NOMBRE_CAMPO[c] })), { valor: A_NOTA, etiqueta: 'Otra cosa: que vaya a una nota' }]}
                    valor={campo ?? A_NOTA}
                    onCambio={(v) => {
                      onMapa(elegirCampo(r.mapa, k, v === A_NOTA ? null : v));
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
        <Tarjeta style={{ gap: 14 }}>
          <View style={{ gap: 2 }}>
            <Subtitulo>{archivo}</Subtitulo>
            <TextoSuave>
              {r.filas.length === 1 ? '1 fila' : `${r.filas.length.toLocaleString('es-AR')} filas`}
              {r.salteadas.length ? `. Arriba del encabezado había otra cosa y no se carga: «${r.salteadas.join(' / ')}»` : ''}
            </TextoSuave>
          </View>
          {hojas.length > 1 ? <Selector etiqueta="Hoja" opciones={hojas.map((h, k) => ({ valor: String(k), etiqueta: h.nombre }))} valor={String(hoja)} onCambio={(v) => v !== null && Number(v) !== hoja && onHoja(Number(v))} /> : null}
          {sinCliente ? (
            <CampoDeTexto
              etiqueta="No encontré la columna del cliente"
              value={clienteUnico}
              onChangeText={onClienteUnico}
              placeholder="Nombre o razón social"
              ayuda="Si son todas del mismo, escribilo acá. Si no, elegí cuál es la columna, o decilo fila por fila en el próximo paso."
            />
          ) : null}
          <SelectorJurisdiccion
            etiqueta={r.mapa.includes('jurisdiccion') ? '¿De dónde son las que no lo dicen?' : '¿De qué justicia son?'}
            valor={jurisdiccion}
            onCambio={onJurisdiccion}
          />
          {falta ? <Aviso texto={falta} /> : null}
          <Boton titulo="Revisar las causas" deshabilitado={!!falta} onPress={onSeguir} />
          <Boton titulo="Elegir otra planilla" variante="texto" onPress={onOtra} />
        </Tarjeta>
      }
    />
  );
}
