// Clientes: una tarjeta por cliente con sus asuntos adentro, lo más urgente
// primero. Los filtros dicen cuántos quedan al elegir cada uno.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { TarjetaCliente } from '@/components/cliente/TarjetaCliente';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import { clientesConAsuntos, contar, filtrar, MOSTRAR, NOMBRE_VIA, type Filtros, type Via } from '@/lib/asuntos';
import { cuidadosDelCliente } from '@/lib/avisosCliente';
import { clientesConPendientes, honorariosDeTodos, paraContactarATodos } from '@/lib/datos';
import { hoyISO } from '@/lib/fechas';
import { mesDe } from '@/lib/honorarios';
import { useCarga } from '@/lib/useCarga';

const SIN_FILTROS: Filtros = { busqueda: '', mostrar: 'todos', via: null };
const SIN_HONORARIOS = { acuerdos: [], cobros: [], registros: [] };
const VIAS = Object.entries(NOMBRE_VIA) as [Via, string][];

export default function Clientes() {
  const ancha = useEscritorio();
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS);
  const { datos, error, cargando } = useCarga(clientesConPendientes);
  // Van aparte: si fallan, los clientes y sus casos se ven igual.
  const honorarios = useCarga(() => honorariosDeTodos(mesDe(hoyISO())));
  const contactos = useCarga(paraContactarATodos);
  const hoy = hoyISO();
  const todos = useMemo(() => clientesConAsuntos(datos ?? [], honorarios.datos ?? SIN_HONORARIOS, hoy), [datos, honorarios.datos, hoy]);
  const lista = filtrar(todos, filtros, hoy);
  const filtrando = !!filtros.busqueda.trim() || filtros.mostrar !== 'todos' || !!filtros.via;
  const cuantos = (f: Partial<Filtros>) => contar(todos, { ...filtros, ...f }, hoy);

  return (
    <Pantalla titulo="Clientes" doble acciones={<Boton titulo="Nuevo cliente" chico onPress={() => router.push('/clientes/nuevo')} />}>
      {error ? <Aviso texto={`No se pudieron cargar los clientes: ${error}`} /> : null}
      {honorarios.error ? <Aviso texto={`No se pudo cargar cómo paga cada cliente: ${honorarios.error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {todos.length > 0 ? (
        <Tarjeta style={{ gap: 12 }}>
          <Campo
            etiqueta="Buscar"
            value={filtros.busqueda}
            onChangeText={(busqueda) => setFiltros({ ...filtros, busqueda })}
            placeholder={ancha ? 'Cliente, DNI o CUIT, caso, contraparte o expediente' : 'Cliente, DNI, caso o expediente'}
            autoCorrect={false}
          />
          <Opciones titulo="Mostrar">
            {MOSTRAR.map((m) => (
              <Opcion
                key={m.valor}
                texto={m.etiqueta}
                cuenta={cuantos({ mostrar: m.valor })}
                activa={filtros.mostrar === m.valor}
                onPress={() => setFiltros({ ...filtros, mostrar: m.valor })}
              />
            ))}
          </Opciones>
          <Opciones titulo="Vía">
            <Opcion texto="Todas" activa={!filtros.via} onPress={() => setFiltros({ ...filtros, via: null })} />
            {VIAS.map(([via, nombre]) => (
              <Opcion key={via} texto={nombre} cuenta={cuantos({ via })} activa={filtros.via === via} onPress={() => setFiltros({ ...filtros, via })} />
            ))}
          </Opciones>
        </Tarjeta>
      ) : null}
      {datos && lista.length === 0 ? (
        <Tarjeta style={{ gap: 6 }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>
            {filtrando ? 'Nada coincide con lo que elegiste' : 'Todavía no cargaste clientes'}
          </Text>
          {filtrando ? (
            <Boton titulo="Ver todos" variante="texto" chico onPress={() => setFiltros(SIN_FILTROS)} />
          ) : (
            <TextoSuave>Tocá «Nuevo cliente» para cargar el primero. Después le abrís un caso por cada asunto, aunque todavía no haya expediente.</TextoSuave>
          )}
        </Tarjeta>
      ) : null}
      {lista.map((x) => {
        const de = contactos.error ? null : contactos.datos?.de(x.cliente.id);
        return (
          <TarjetaCliente
            key={x.cliente.id}
            x={x}
            cuidados={de ? cuidadosDelCliente(de.casos, de.sinCaso) : null}
            errorCuidados={contactos.error}
            recargarCuidados={contactos.recargar}
          />
        );
      })}
    </Pantalla>
  );
}

/** En la computadora entran todas; en el celular se deslizan, para no tapar la lista. */
function Opciones({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const ancha = useEscritorio();
  const rotulo = <Text style={{ width: ancha ? 60 : undefined, fontSize: 14, fontWeight: '600', color: color.textoSuave }}>{titulo}</Text>;
  if (ancha) {
    return (
      <View role="radiogroup" aria-label={titulo} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {rotulo}
        {children}
      </View>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      {rotulo}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} role="radiogroup" aria-label={titulo} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {children}
      </ScrollView>
    </View>
  );
}

function Opcion({ texto, cuenta, activa, onPress }: { texto: string; cuenta?: number; activa: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={activa}
      onPress={onPress}
      style={{
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: activa ? color.primario : color.borde,
        backgroundColor: activa ? color.primario : color.superficie,
      }}>
      <Text style={{ fontSize: 15, fontWeight: '600', color: activa ? '#FFFFFF' : color.texto }}>{texto}</Text>
      {cuenta === undefined ? null : <Text style={{ fontSize: 14, color: activa ? '#FFFFFF' : color.textoSuave }}>{cuenta}</Text>}
    </Pressable>
  );
}
