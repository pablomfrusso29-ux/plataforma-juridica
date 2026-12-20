import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Cargando, Etiqueta, Pantalla, Tarjeta, TextoSuave } from '@/components/ui';
import { borrarCliente, listarCasosDeCliente, obtenerCliente } from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_ETAPA, NOMBRE_RESULTADO, NOMBRE_TIPO_CLIENTE } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function FichaCliente() {
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  const { datos, error, cargando } = useCarga(async () => {
    const [cliente, casos] = await Promise.all([obtenerCliente(clienteId), listarCasosDeCliente(clienteId)]);
    return { cliente, casos };
  }, clienteId);
  const [verCerrados, setVerCerrados] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos?.cliente) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'El cliente no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }
  const c = datos.cliente;
  const abiertos = datos.casos.filter((k) => k.etapa !== 'cerrado');
  const cerrados = datos.casos.filter((k) => k.etapa === 'cerrado');
  const lista = verCerrados ? cerrados : abiertos;
  const telefono = c.telefono?.replace(/[^\d+]/g, '') ?? '';

  return (
    <Pantalla arriba={false}>
      <Stack.Screen options={{ title: c.tipo === 'empresa' ? 'Empresa' : 'Cliente' }} />

      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 24, fontWeight: '600', color: color.texto, letterSpacing: -0.3 }}>{c.nombre}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Etiqueta texto={NOMBRE_TIPO_CLIENTE[c.tipo]} tono="primario" />
          {c.documento ? <Etiqueta texto={c.documento} /> : null}
        </View>
        {c.contacto ? <TextoSuave>Contacto: {c.contacto}</TextoSuave> : null}
        {c.domicilio ? <TextoSuave>{c.domicilio}</TextoSuave> : null}
        {c.email ? <TextoSuave>{c.email}</TextoSuave> : null}
        {c.observaciones ? <Text style={{ fontSize: 14, color: color.texto }}>{c.observaciones}</Text> : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {telefono ? (
          <Boton
            titulo="WhatsApp"
            variante="secundario"
            chico
            onPress={() => Linking.openURL(`https://wa.me/${telefono.replace('+', '')}`)}
          />
        ) : null}
        {telefono ? (
          <Boton titulo="Llamar" variante="secundario" chico onPress={() => Linking.openURL(`tel:${telefono}`)} />
        ) : null}
        <Boton
          titulo="Editar datos"
          variante="secundario"
          chico
          onPress={() => router.push({ pathname: '/clientes/[clienteId]/editar', params: { clienteId } })}
        />
      </View>

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <Seccion titulo="Casos">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Boton
            titulo="Nuevo caso"
            chico
            onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/nuevo', params: { clienteId } })}
          />
          {cerrados.length > 0 ? (
            <Boton
              titulo={verCerrados ? `Ver abiertos (${abiertos.length})` : `Ver cerrados (${cerrados.length})`}
              variante="texto"
              chico
              onPress={() => setVerCerrados(!verCerrados)}
            />
          ) : null}
        </View>
        {lista.length === 0 ? (
          <TextoSuave>
            {verCerrados ? 'No hay casos cerrados.' : 'No hay casos abiertos. Abrí uno con la primera consulta.'}
          </TextoSuave>
        ) : null}
      </Seccion>

      {lista.map((k) => (
        <Tarjeta
          key={k.id}
          onPress={() =>
            router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: k.id } })
          }>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{k.titulo}</Text>
          <TextoSuave chico>
            {[k.materia, k.contraparte && `Frente a ${k.contraparte}`, `Desde ${formatoCorto(k.fecha_inicio)}`]
              .filter(Boolean)
              .join(' · ')}
          </TextoSuave>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
            <Etiqueta texto={NOMBRE_ETAPA[k.etapa]} tono={k.etapa === 'cerrado' ? 'neutro' : 'primario'} />
            {k.resultado ? <Etiqueta texto={NOMBRE_RESULTADO[k.resultado]} tono="ok" /> : null}
            {k.expedientes.map((e) => (
              <Etiqueta key={e.id} texto={e.numero ? `Exp. ${e.numero}` : 'Expediente'} />
            ))}
          </View>
        </Tarjeta>
      ))}

      <View style={{ marginTop: 16, gap: 6 }}>
        <TextoSuave chico>Borrar el cliente elimina todos sus casos, expedientes, audios y archivos.</TextoSuave>
        <BotonBorrar
          titulo="Borrar cliente"
          onConfirmar={async () => {
            try {
              await borrarCliente(clienteId);
              router.back();
            } catch (e) {
              setErrorAccion(e instanceof Error ? e.message : String(e));
            }
          }}
        />
      </View>
    </Pantalla>
  );
}
