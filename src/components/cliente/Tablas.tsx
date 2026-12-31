// Las listas para cuando hay muchos: casos y clientes, un renglón cada uno, de
// a una página. En el celular, los mismos datos en dos o tres líneas.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { color } from '@/components/tema';
import { Boton, estilos, Etiqueta, TextoSuave, useEscritorio } from '@/components/ui';
import { POR_PAGINA, type ClienteConAsuntos, type FilaDeCaso, type OrdenDeCasos } from '@/lib/asuntos';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_TIPO_CLIENTE } from '@/lib/tipos';

import { abrirAsunto, EtiquetaVia, FilaAsunto } from './FilaAsunto';

const ANCHO = { vence: 96, cliente: 210, via: 142, paso: 190, movimiento: 104, cuantos: 80, paga: 250 };

const texto = { fontSize: 14, lineHeight: 20, color: color.texto } as const;

function Renglon({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 52,
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderTopWidth: 1,
        borderTopColor: color.lineaSuave,
        backgroundColor: pressed ? color.primarioSuave : hovered ? color.superficieSuave : color.superficie,
      })}>
      {children}
    </Pressable>
  );
}

function Encabezado({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, backgroundColor: color.superficieSuave }}>{children}</View>;
}

function Columna({ titulo, ancho, orden, onOrdenar }: { titulo: string; ancho?: number; orden?: boolean; onOrdenar?: () => void }) {
  const caja = ancho ? { width: ancho } : { flex: 1, minWidth: 0 };
  const letra = { fontSize: 13, fontWeight: '700', color: orden ? color.primario : color.textoSuave } as const;
  if (!onOrdenar) return <Text style={[caja, letra]}>{titulo}</Text>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Ordenar por ${titulo.toLowerCase()}`} aria-pressed={!!orden} onPress={onOrdenar} style={[caja, { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
      <Text style={letra}>{titulo}</Text>
      <Icono nombre={orden ? 'abierto' : 'ordenar'} tam={13} tinta={letra.color} />
    </Pressable>
  );
}

export function TablaDeCasos({ filas, orden, onOrdenar }: { filas: FilaDeCaso[]; orden: OrdenDeCasos; onOrdenar: (o: OrdenDeCasos) => void }) {
  const ancha = useEscritorio();
  if (!ancha) {
    return (
      <View style={estilos.lista}>
        {filas.map(({ asunto, cliente }) => (
          <FilaAsunto key={asunto.clave} a={asunto} clienteId={cliente.id} cliente={cliente.nombre} />
        ))}
      </View>
    );
  }
  const columna = (o: OrdenDeCasos) => ({ orden: orden === o, onOrdenar: () => onOrdenar(o) });
  return (
    <View style={estilos.lista}>
      <Encabezado>
        <Columna titulo="Vence" ancho={ANCHO.vence} {...columna('urgencia')} />
        <Columna titulo="Caso y qué sigue" {...columna('titulo')} />
        <Columna titulo="Cliente" ancho={ANCHO.cliente} {...columna('cliente')} />
        <Columna titulo="Vía" ancho={ANCHO.via} />
        <Columna titulo="En qué está" ancho={ANCHO.paso} />
        <Columna titulo="Movimiento" ancho={ANCHO.movimiento} {...columna('quietos')} />
      </Encabezado>
      {filas.map(({ asunto: a, cliente }) => (
        <Renglon key={a.clave} onPress={() => abrirAsunto(a, cliente.id)}>
          <Text style={[texto, { width: ANCHO.vence, fontVariant: ['tabular-nums'] }, a.proximo.fecha ? { fontWeight: '700' } : { color: color.textoAyuda }, a.proximo.urgente && { color: color.urgente }]}>
            {a.proximo.fecha ? formatoCorto(a.proximo.fecha) : '–'}
          </Text>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={[texto, { fontWeight: '700' }]}>
              {a.titulo}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 13, lineHeight: 18, color: a.proximo.urgente ? color.urgente : color.textoSuave }}>
              {a.proximo.titulo}
            </Text>
          </View>
          <Text numberOfLines={1} style={[texto, { width: ANCHO.cliente }]}>
            {cliente.nombre}
          </Text>
          <View style={{ width: ANCHO.via }}>{a.via ? <EtiquetaVia via={a.via} /> : null}</View>
          <View style={{ width: ANCHO.paso, gap: 3 }}>
            <Etiqueta texto={a.paso} tono={a.tono} />
            {a.documentos > 0 ? <Text style={{ fontSize: 13, lineHeight: 17, color: color.urgente }}>{a.documentos === 1 ? 'Falta 1 documento' : `Faltan ${a.documentos} documentos`}</Text> : null}
          </View>
          <Text style={[texto, { width: ANCHO.movimiento, color: color.textoSuave, fontVariant: ['tabular-nums'] }]}>{formatoCorto(a.ultimo)}</Text>
        </Renglon>
      ))}
    </View>
  );
}

export function TablaDeClientes({ filas }: { filas: ClienteConAsuntos[] }) {
  const ancha = useEscritorio();
  return (
    <View style={estilos.lista}>
      {ancha ? (
        <Encabezado>
          <View style={{ minHeight: 44, flex: 1, minWidth: 0, justifyContent: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: color.textoSuave }}>Cliente</Text>
          </View>
          <Columna titulo="Abiertos" ancho={ANCHO.cuantos} />
          <Columna titulo="Lo próximo" />
          <Columna titulo="Cómo paga" ancho={ANCHO.paga} />
        </Encabezado>
      ) : null}
      {filas.map(({ cliente: c, asuntos, pago }) => {
        const proximo = asuntos[0]?.proximo;
        const sigue = proximo ? (
          <Text numberOfLines={1} style={[texto, ancha && { flex: 1, minWidth: 0 }, { color: proximo.urgente ? color.urgente : color.neutroTexto }]}>
            {proximo.fecha ? `${formatoCorto(proximo.fecha)} · ` : ''}
            {proximo.titulo}
          </Text>
        ) : (
          <Text style={[texto, ancha && { flex: 1 }, { color: color.textoAyuda }]}>Sin casos abiertos</Text>
        );
        const paga = (
          <View style={{ width: ancha ? ANCHO.paga : undefined, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {pago.modalidades.map((m) => (
              <Etiqueta key={m} texto={m} />
            ))}
            {pago.estado ? <Etiqueta texto={pago.estado === 'debe' ? 'Saldo pendiente' : 'Al día'} tono={pago.estado === 'debe' ? 'peligro' : 'ok'} /> : null}
          </View>
        );
        return (
          <Renglon key={c.id} onPress={() => router.push({ pathname: '/clientes/[clienteId]', params: { clienteId: c.id } })}>
            <View style={{ flex: 1, minWidth: 0, gap: ancha ? 0 : 3 }}>
              <Text numberOfLines={ancha ? 1 : 2} style={[texto, { fontWeight: '700', color: color.primario }]}>
                {c.nombre}
              </Text>
              <TextoSuave>{[NOMBRE_TIPO_CLIENTE[c.tipo], c.documento, !ancha && asuntos.length > 0 && `${asuntos.length} ${asuntos.length === 1 ? 'abierto' : 'abiertos'}`].filter(Boolean).join(' · ')}</TextoSuave>
              {ancha ? null : sigue}
              {ancha || (!pago.estado && !pago.modalidades.length) ? null : paga}
            </View>
            {ancha ? (
              <>
                <Text style={[texto, { width: ANCHO.cuantos }]}>{asuntos.length || '–'}</Text>
                {sigue}
                {paga}
              </>
            ) : null}
          </Renglon>
        );
      })}
    </View>
  );
}

export function Paginas({ total, pagina, de = POR_PAGINA, onPagina }: { total: number; pagina: number; /** Cuántos por página. */ de?: number; onPagina: (n: number) => void }) {
  if (total <= de) return null;
  const desde = pagina * de;
  const n = (x: number) => x.toLocaleString('es-AR');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <Boton titulo="Anterior" variante="secundario" chico deshabilitado={pagina === 0} onPress={() => onPagina(pagina - 1)} />
      <TextoSuave>
        {n(desde + 1)} a {n(Math.min(desde + de, total))} de {n(total)}
      </TextoSuave>
      <Boton titulo="Siguiente" variante="secundario" chico deshabilitado={desde + de >= total} onPress={() => onPagina(pagina + 1)} />
    </View>
  );
}
