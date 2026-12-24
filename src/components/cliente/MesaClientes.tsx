// Clientes en escritorio: la lista por urgencia a la izquierda y la ficha del
// elegido al lado, cada una con su propio desplazamiento. En el celular, solo la lista.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, estilos, Pantalla, TextoSuave, useEscritorio } from '@/components/ui';
import { agruparClientes, coincideCliente } from '@/lib/clientes';
import { clientesConPendientes } from '@/lib/datos';
import { hoyISO } from '@/lib/fechas';
import { useCarga } from '@/lib/useCarga';

import { FichaCliente } from './FichaCliente';
import { ListaClientes } from './ListaClientes';

const nuevoCliente = () => router.push('/clientes/nuevo');

export function MesaClientes({ elegido, onElegir }: { elegido?: string; onElegir: (id: string) => void }) {
  const escritorio = useEscritorio();
  const [busqueda, setBusqueda] = useState('');
  const { datos, error, cargando, recargar } = useCarga(clientesConPendientes);

  const todos = datos ?? [];
  const grupos = agruparClientes(todos.filter((c) => coincideCliente(c, busqueda)), hoyISO());
  // Sin uno elegido, se abre el más urgente. La búsqueda no cambia la ficha abierta.
  const actual = elegido ?? agruparClientes(todos, hoyISO())[0]?.filas[0].cliente.id;

  const lista = (
    <>
      <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
        <Campo
          etiqueta="Buscar"
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Cliente, DNI, caso o expediente"
          autoCorrect={false}
        />
      </View>
      {error ? (
        <View style={{ padding: 16 }}>
          <Aviso texto={`No se pudieron cargar los clientes: ${error}`} />
        </View>
      ) : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos && grupos.length === 0 ? (
        <View style={{ padding: 16, gap: 4 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
            {busqueda ? 'No hay clientes que coincidan' : 'Todavía no cargaste clientes'}
          </Text>
          {!busqueda ? (
            <TextoSuave>
              Tocá «Nuevo cliente» para cargar el primero. Después, dentro del cliente, abrís un caso por cada asunto, aunque
              todavía no haya expediente.
            </TextoSuave>
          ) : null}
        </View>
      ) : null}
      <ListaClientes grupos={grupos} elegido={escritorio ? actual : undefined} onElegir={onElegir} />
    </>
  );

  if (!escritorio) {
    return (
      <Pantalla titulo="Clientes" acciones={<Boton titulo="Nuevo cliente" chico onPress={nuevoCliente} />}>
        <View style={[estilos.lista, { marginHorizontal: -8 }]}>{lista}</View>
      </Pantalla>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.fondo }}>
      <View style={[estilos.franja, { justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 14 }]}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Clientes
        </Text>
        <Boton titulo="Nuevo cliente" chico onPress={nuevoCliente} />
      </View>
      <View style={{ flex: 1, minHeight: 0, flexDirection: 'row' }}>
        <ScrollView
          style={{ width: 360, flexGrow: 0, flexShrink: 0, backgroundColor: color.superficie, borderRightWidth: 1, borderRightColor: color.borde }}
          contentContainerStyle={{ paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled">
          {lista}
        </ScrollView>
        <View style={{ flex: 1, minWidth: 0 }}>
          {actual ? (
            // La clave rehace la ficha: nunca se ven datos de un cliente con las acciones de otro.
            <FichaCliente
              key={actual}
              clienteId={actual}
              alBorrar={() => {
                router.replace('/clientes');
                recargar();
              }}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}
