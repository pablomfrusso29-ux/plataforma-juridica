import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Etiqueta, Pantalla, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import { listarClientes } from '@/lib/datos';
import { NOMBRE_ETAPA, type ClienteConCasos } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function Clientes() {
  const [busqueda, setBusqueda] = useState('');
  const { datos, error, cargando } = useCarga(listarClientes);

  const q = normalizar(busqueda);
  const lista = (datos ?? []).filter((c) => !q || coincide(c, q));

  return (
    <Pantalla>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <Titulo>Clientes</Titulo>
        <Boton titulo="Nuevo" onPress={() => router.push('/clientes/nuevo')} />
      </View>

      <Campo
        etiqueta="Buscar"
        value={busqueda}
        onChangeText={setBusqueda}
        placeholder="Cliente, DNI/CUIT, caso o número de expediente"
        autoCorrect={false}
      />

      {error ? <Aviso texto={`No se pudieron cargar los clientes: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}

      {datos && lista.length === 0 ? (
        <Tarjeta>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
            {busqueda ? 'No hay clientes que coincidan' : 'Todavía no cargaste clientes'}
          </Text>
          {!busqueda ? (
            <TextoSuave>
              Tocá «Nuevo» para cargar el primero. Después, dentro del cliente, abrís un caso por cada asunto, aunque
              todavía no haya expediente.
            </TextoSuave>
          ) : null}
        </Tarjeta>
      ) : null}

      {lista.map((c) => {
        const abiertos = c.casos.filter((k) => k.etapa !== 'cerrado');
        return (
          <Tarjeta
            key={c.id}
            onPress={() => router.push({ pathname: '/clientes/[clienteId]', params: { clienteId: c.id } })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>{c.nombre}</Text>
              {c.tipo === 'empresa' ? <Etiqueta texto="Empresa" /> : null}
            </View>
            <TextoSuave chico>
              {abiertos.length === 0
                ? c.casos.length === 0
                  ? 'Sin casos'
                  : `${c.casos.length} ${c.casos.length === 1 ? 'caso cerrado' : 'casos cerrados'}`
                : `${abiertos.length} ${abiertos.length === 1 ? 'caso abierto' : 'casos abiertos'}`}
            </TextoSuave>
            {abiertos.length > 0 ? (
              <View style={{ gap: 2, marginTop: 2 }}>
                {abiertos.slice(0, 3).map((k) => (
                  <Text key={k.id} numberOfLines={1} style={{ fontSize: 13, color: color.texto }}>
                    • {k.titulo} <Text style={{ color: color.textoSuave }}>({NOMBRE_ETAPA[k.etapa]})</Text>
                  </Text>
                ))}
                {abiertos.length > 3 ? <TextoSuave chico>y {abiertos.length - 3} más</TextoSuave> : null}
              </View>
            ) : null}
          </Tarjeta>
        );
      })}
    </Pantalla>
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
