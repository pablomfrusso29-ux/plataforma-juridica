import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Etiqueta, Pantalla, Selector, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import { listarExpedientes } from '@/lib/datos';
import { NOMBRE_TIPO_EXPEDIENTE } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function Expedientes() {
  const [estado, setEstado] = useState<'activo' | 'archivado'>('activo');
  const [busqueda, setBusqueda] = useState('');
  const { datos, error, cargando } = useCarga(() => listarExpedientes(estado), estado);

  const q = normalizar(busqueda);
  const lista = (datos ?? []).filter(
    (e) =>
      !q ||
      normalizar(e.caratula).includes(q) ||
      normalizar(e.numero ?? '').includes(q) ||
      normalizar(e.organismo ?? '').includes(q),
  );

  return (
    <Pantalla>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <Titulo>Expedientes</Titulo>
        <Boton titulo="Nuevo" onPress={() => router.push('/expedientes/nuevo')} />
      </View>

      <Campo
        etiqueta="Buscar"
        value={busqueda}
        onChangeText={setBusqueda}
        placeholder="Carátula, número u organismo"
        autoCorrect={false}
      />
      <Selector
        opciones={[
          { valor: 'activo', etiqueta: 'Activos' },
          { valor: 'archivado', etiqueta: 'Archivados' },
        ]}
        valor={estado}
        onCambio={(v) => v && setEstado(v)}
      />

      {error ? <Aviso texto={`No se pudieron cargar los expedientes: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}

      {datos && lista.length === 0 ? (
        <Tarjeta>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
            {busqueda ? 'No hay expedientes que coincidan' : estado === 'activo' ? 'Todavía no cargaste expedientes' : 'No hay expedientes archivados'}
          </Text>
          {!busqueda && estado === 'activo' ? <TextoSuave>Tocá «Nuevo» para cargar el primero.</TextoSuave> : null}
        </Tarjeta>
      ) : null}

      {lista.map((e) => (
        <Tarjeta key={e.id} onPress={() => router.push({ pathname: '/expedientes/[id]', params: { id: e.id } })}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{e.caratula}</Text>
          <TextoSuave chico>
            {[e.organismo, e.numero && `Exp. ${e.numero}`].filter(Boolean).join(' · ') || 'Sin número'}
          </TextoSuave>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
            <Etiqueta texto={NOMBRE_TIPO_EXPEDIENTE[e.tipo]} tono="primario" />
            {e.fuero ? <Etiqueta texto={e.fuero} /> : null}
          </View>
        </Tarjeta>
      ))}
    </Pantalla>
  );
}

function normalizar(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
