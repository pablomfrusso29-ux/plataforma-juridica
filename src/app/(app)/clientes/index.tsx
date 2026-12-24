import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Etiqueta, Fila, Lista, Pantalla, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import { listarClientes } from '@/lib/datos';
import { NOMBRE_ETAPA, type ClienteConCasos } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function Clientes() {
  const [busqueda, setBusqueda] = useState('');
  const { datos, error, cargando } = useCarga(listarClientes);

  const q = normalizar(busqueda);
  const lista = (datos ?? []).filter((c) => !q || coincide(c, q));

  return (
    <Pantalla
      doble
      titulo="Clientes"
      acciones={<Boton titulo="Nuevo cliente" chico onPress={() => router.push('/clientes/nuevo')} />}>
      <View style={{ maxWidth: 640, width: '100%' }}>
        <Campo
          etiqueta="Buscar"
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Cliente, DNI/CUIT, caso o número de expediente"
          autoCorrect={false}
        />
      </View>

      {error ? <Aviso texto={`No se pudieron cargar los clientes: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}

      {datos && lista.length === 0 ? (
        <Tarjeta>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
            {busqueda ? 'No hay clientes que coincidan' : 'Todavía no cargaste clientes'}
          </Text>
          {!busqueda ? (
            <TextoSuave>
              Tocá «Nuevo cliente» para cargar el primero. Después, dentro del cliente, abrís un caso por cada asunto, aunque
              todavía no haya expediente.
            </TextoSuave>
          ) : null}
        </Tarjeta>
      ) : null}

      {lista.length > 0 ? (
        <Lista>
          {lista.map((c) => (
            <FilaCliente key={c.id} c={c} />
          ))}
        </Lista>
      ) : null}
    </Pantalla>
  );
}

/** En escritorio, un renglón de tabla: cliente, casos abiertos y cantidad. */
function FilaCliente({ c }: { c: ClienteConCasos }) {
  const escritorio = useEscritorio();
  const abiertos = c.casos.filter((k) => k.etapa !== 'cerrado');
  const cantidad =
    abiertos.length > 0
      ? `${abiertos.length} ${abiertos.length === 1 ? 'caso abierto' : 'casos abiertos'}`
      : c.casos.length === 0
        ? 'Sin casos'
        : `${c.casos.length} ${c.casos.length === 1 ? 'caso cerrado' : 'casos cerrados'}`;
  return (
    <Fila onPress={() => router.push({ pathname: '/clientes/[clienteId]', params: { clienteId: c.id } })}>
      <View style={{ flexDirection: escritorio ? 'row' : 'column', gap: escritorio ? 24 : 4 }}>
        <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }, escritorio && { flex: 1 }]}>
          <Text style={{ flexShrink: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.primario }}>{c.nombre}</Text>
          {c.tipo === 'empresa' ? <Etiqueta texto="Empresa" /> : null}
        </View>
        <View style={[{ gap: 2 }, escritorio && { flex: 1.6 }]}>
          {abiertos.slice(0, 3).map((k) => (
            <Text key={k.id} numberOfLines={1} style={{ fontSize: 14, lineHeight: 21, color: color.texto }}>
              {k.titulo} <Text style={{ color: color.textoSuave }}>({NOMBRE_ETAPA[k.etapa]})</Text>
            </Text>
          ))}
          {abiertos.length > 3 ? <TextoSuave chico>y {abiertos.length - 3} más</TextoSuave> : null}
        </View>
        <View style={escritorio && { width: 130, alignItems: 'flex-end' }}>
          <TextoSuave>{cantidad}</TextoSuave>
        </View>
      </View>
    </Fila>
  );
}

function coincide(c: ClienteConCasos, q: string) {
  const textos = [
    c.nombre,
    c.documento ?? '',
    c.contacto ?? '',
    ...c.casos.flatMap((k) => [k.titulo, ...k.expedientes.flatMap((e) => [e.numero ?? '', e.caratula])]),
  ];
  return textos.some((t) => normalizar(t).includes(q));
}

function normalizar(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
