import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { CifrasDelMes, Cronometro } from '@/components/Honorarios';
import { Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Cargando, Columnas, Etiqueta, Pantalla, TextoSuave } from '@/components/ui';
import { borrarCliente, honorariosDeCliente, listarCasosDeCliente, listarConsultasDeCliente, obtenerCliente } from '@/lib/datos';
import { formatoCorto, hoyISO } from '@/lib/fechas';
import { mesDe, nombreMes, resumenDelMes } from '@/lib/honorarios';
import { NOMBRE_ETAPA, NOMBRE_RESULTADO, NOMBRE_TIPO_CLIENTE } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function FichaCliente() {
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [cliente, casos, consultas, honorarios] = await Promise.all([
      obtenerCliente(clienteId),
      listarCasosDeCliente(clienteId),
      listarConsultasDeCliente(clienteId),
      honorariosDeCliente(clienteId),
    ]);
    return { cliente, casos, consultas, honorarios };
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
  const mes = mesDe(hoyISO());
  const resumen = resumenDelMes({ mes, ...datos.honorarios });
  const telefono = c.telefono?.replace(/[^\d+]/g, '') ?? '';

  return (
    <Pantalla
      arriba={false}
      doble
      titulo={c.nombre}
      detalle={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Etiqueta texto={NOMBRE_TIPO_CLIENTE[c.tipo]} />
          {c.documento ? <Etiqueta texto={c.documento} /> : null}
        </View>
      }
      acciones={
        <>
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
          <Boton
            titulo="Analizar un caso"
            chico
            onPress={() => router.push({ pathname: '/clientes/analizar', params: { clienteId } })}
          />
        </>
      }>
      <Stack.Screen options={{ title: c.tipo === 'empresa' ? 'Empresa' : 'Cliente' }} />

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <Columnas
        proporcion={1.6}
        izquierda={
          <>
            <Seccion titulo="Consultas">
              <View style={{ flexDirection: 'row' }}>
                <Boton
                  titulo="Nueva consulta"
                  chico
                  onPress={() => router.push({ pathname: '/clientes/[clienteId]/consultas/nueva', params: { clienteId } })}
                />
              </View>
              {datos.consultas.length === 0 ? (
                <TextoSuave>
                  Empezá por acá: subí el audio de WhatsApp o la entrevista, y la consulta te propone los problemas jurídicos y el
                  camino para cada uno.
                </TextoSuave>
              ) : null}
              {datos.consultas.map((q) => {
                const propuestos = q.problemas.filter((p) => p.estado === 'propuesto').length;
                const aceptados = q.problemas.filter((p) => p.estado === 'aceptado').length;
                return (
                  <Item key={q.id}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: '/clientes/[clienteId]/consultas/[consultaId]',
                          params: { clienteId, consultaId: q.id },
                        })
                      }
                      style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
                      <Text style={{ fontSize: 15, fontWeight: '600', color: color.primario }}>{q.titulo}</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <TextoSuave chico>{formatoCorto(q.fecha)}</TextoSuave>
                        {q.analisis_estado === 'generando' ? <Etiqueta texto="Analizando…" tono="primario" /> : null}
                        {!q.analisis_estado ? <Etiqueta texto="Sin analizar" /> : null}
                        {propuestos > 0 ? (
                          <Etiqueta
                            texto={`${propuestos} ${propuestos === 1 ? 'problema por decidir' : 'problemas por decidir'}`}
                            tono="urgente"
                          />
                        ) : null}
                        {aceptados > 0 ? (
                          <Etiqueta texto={`${aceptados} ${aceptados === 1 ? 'caso abierto' : 'casos abiertos'}`} tono="ok" />
                        ) : null}
                      </View>
                    </Pressable>
                  </Item>
                );
              })}
            </Seccion>

            <Seccion titulo="Casos">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <Boton
                  titulo="Nuevo caso a mano"
                  variante="secundario"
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
                  {verCerrados ? 'No hay casos cerrados.' : 'No hay casos abiertos. Se abren desde una consulta, o a mano.'}
                </TextoSuave>
              ) : null}
              {lista.map((k) => (
                <Item key={k.id}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: k.id } })
                    }
                    style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
                    <Text style={{ fontSize: 15, fontWeight: '600', color: color.primario }}>{k.titulo}</Text>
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
                  </Pressable>
                </Item>
              ))}
            </Seccion>
          </>
        }
        derecha={
          <>
            {c.contacto || c.domicilio || c.email || c.observaciones ? (
              <Seccion titulo="Datos">
                {c.contacto ? <TextoSuave>Contacto: {c.contacto}</TextoSuave> : null}
                {c.domicilio ? <TextoSuave>{c.domicilio}</TextoSuave> : null}
                {c.email ? <TextoSuave>{c.email}</TextoSuave> : null}
                {c.observaciones ? (
                  <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{c.observaciones}</Text>
                ) : null}
              </Seccion>
            ) : null}
            <Seccion titulo={`Honorarios y tiempo · ${nombreMes(mes)}`}>
              <CifrasDelMes r={resumen} />
              {datos.honorarios.acuerdos.length === 0 ? (
                <TextoSuave chico>Todavía no cargaste cómo le cobrás a este cliente.</TextoSuave>
              ) : null}
              <Cronometro clienteId={clienteId} enMarcha={resumen.cronometro} onCambio={recargar} />
              <View style={{ flexDirection: 'row' }}>
                <Boton
                  titulo="Ver honorarios y tiempo"
                  variante="secundario"
                  chico
                  onPress={() => router.push({ pathname: '/clientes/[clienteId]/honorarios', params: { clienteId } })}
                />
              </View>
            </Seccion>

            <View style={{ marginTop: 16, gap: 6 }}>
              <TextoSuave chico>
                Borrar el cliente elimina todas sus consultas, casos, expedientes, audios, archivos, honorarios y cobros.
              </TextoSuave>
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
          </>
        }
      />
    </Pantalla>
  );
}
