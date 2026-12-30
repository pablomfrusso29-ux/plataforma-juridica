// Un cliente en la lista: quién es, cómo paga, cómo contactarlo y sus asuntos.
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { Enlace } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, estilos, Etiqueta, TextoSuave, useEscritorio } from '@/components/ui';
import type { ClienteConAsuntos } from '@/lib/asuntos';
import type { CasoDelCliente, cuidadosDelCliente } from '@/lib/avisosCliente';
import { empezarCaso } from '@/lib/empezar-caso';
import { numeroDeWhatsApp } from '@/lib/mensajeCliente';
import { NOMBRE_TIPO_CLIENTE } from '@/lib/tipos';

import { CuidadoAlContactar } from './CuidadoAlContactar';
import { FilaAsunto } from './FilaAsunto';

/** Con más asuntos que estos, el resto se despliega. */
const A_LA_VISTA = 3;

export function TarjetaCliente({
  x,
  cuidados,
  errorCuidados,
  recargarCuidados,
}: {
  x: ClienteConAsuntos;
  /** Nulo mientras no se sabe si es seguro escribirle. */
  cuidados: ReturnType<typeof cuidadosDelCliente<CasoDelCliente>> | null;
  errorCuidados: string | null;
  recargarCuidados: () => Promise<void>;
}) {
  const { cliente: c, asuntos, pago } = x;
  const ancha = useEscritorio();
  const [verTodos, setVerTodos] = useState(false);
  /** El enlace que se tocó y no se abrió. */
  const [frenado, setFrenado] = useState<string | null>(null);
  const [empezando, setEmpezando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const params = { clienteId: c.id };
  const numero = numeroDeWhatsApp(c.telefono) ?? (c.telefono?.replace(/\D/g, '') || null);
  const libre = !!cuidados && !cuidados.porAcordar.length && !cuidados.acordados.length && !cuidados.consulta;
  const visibles = verTodos ? asuntos : asuntos.slice(0, A_LA_VISTA);
  const resto = asuntos.length - visibles.length;

  async function empezar() {
    setEmpezando(true);
    setError(null);
    try {
      await empezarCaso(c.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setEmpezando(false);
  }

  return (
    <View style={estilos.lista}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
          columnGap: 20,
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: '#F7F8FA',
        }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: ancha ? 360 : '100%', minWidth: 0, gap: 3 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, columnGap: 10 }}>
            <Pressable accessibilityRole="link" accessibilityHint="Abre la ficha del cliente" onPress={() => router.push({ pathname: '/clientes/[clienteId]', params })}>
              <Text style={{ fontSize: 18, lineHeight: 25, fontWeight: '700', color: color.primario }}>{c.nombre}</Text>
            </Pressable>
            {pago.modalidades.map((m) => (
              <Etiqueta key={m} texto={m} tono={m === 'Abono mensual' ? 'primario' : 'neutro'} />
            ))}
            {pago.estado === 'debe' ? <Etiqueta texto="Saldo pendiente" tono="urgente" /> : null}
            {pago.estado === 'al_dia' ? <Etiqueta texto="Al día" tono="ok" /> : null}
          </View>
          <TextoSuave>{[NOMBRE_TIPO_CLIENTE[c.tipo], c.documento, c.contacto, pago.consumo].filter(Boolean).join(' · ')}</TextoSuave>
        </View>
        <View style={{ maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {numero ? (
            <Boton
              titulo="WhatsApp"
              accesible={`WhatsApp a ${c.nombre}`}
              variante="secundario"
              chico
              onPress={() => {
                const url = `https://wa.me/${numero}`;
                if (libre) Linking.openURL(url);
                else setFrenado(url);
              }}
            />
          ) : null}
          <Boton
            titulo="Honorarios"
            accesible={`Honorarios de ${c.nombre}`}
            variante="secundario"
            chico
            onPress={() => router.push({ pathname: '/clientes/[clienteId]/honorarios', params })}
          />
          <Boton titulo={ancha ? 'Empezar un caso' : '+ Caso'} accesible={`Empezar un caso de ${c.nombre}`} variante="secundario" chico cargando={empezando} onPress={empezar} />
        </View>
      </View>
      {error ? (
        <View style={{ padding: 12 }}>
          <Aviso texto={error} />
        </View>
      ) : null}
      {frenado ? (
        <View style={{ padding: 12 }}>
          <CuidadoAlContactar url={frenado} cuidados={cuidados} error={errorCuidados} recargar={recargarCuidados} onCerrar={() => setFrenado(null)} />
        </View>
      ) : null}
      {visibles.map((a) => (
        <FilaAsunto key={a.clave} a={a} clienteId={c.id} />
      ))}
      {asuntos.length === 0 ? (
        <View style={estilos.renglon}>
          <TextoSuave>Sin casos abiertos.</TextoSuave>
        </View>
      ) : null}
      {asuntos.length > A_LA_VISTA ? (
        <View style={[estilos.renglon, { paddingVertical: 4 }]}>
          <Enlace texto={resto > 0 ? `Ver ${resto} más` : 'Ver menos'} onPress={() => setVerTodos(!verTodos)} />
        </View>
      ) : null}
    </View>
  );
}
