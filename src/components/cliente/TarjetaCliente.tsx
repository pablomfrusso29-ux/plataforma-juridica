// Un cliente en la lista: quién es, cómo paga, cómo contactarlo y sus asuntos.
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { montos } from '@/components/Honorarios';
import { Icono } from '@/components/Icono';
import { Enlace } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, estilos, Etiqueta, TextoSuave, useEscritorio } from '@/components/ui';
import type { ClienteConAsuntos } from '@/lib/asuntos';
import type { CasoDelCliente, cuidadosDelCliente } from '@/lib/avisosCliente';
import { empezarCaso } from '@/lib/empezar-caso';
import { numeroDeWhatsApp } from '@/lib/mensajeCliente';
import { NOMBRE_TIPO_CLIENTE } from '@/lib/tipos';

import { CuidadoAlContactar } from './CuidadoAlContactar';
import { CuentaCorriente } from './CuentaCorriente';
import { FilaAsunto } from './FilaAsunto';

/** Con más asuntos que estos, el resto se despliega. */
const A_LA_VISTA = 3;

export function TarjetaCliente({
  x,
  cuidados,
  errorCuidados,
  recargarCuidados,
  importes,
  onCobro,
}: {
  x: ClienteConAsuntos;
  /** Nulo mientras no se sabe si es seguro escribirle. */
  cuidados: ReturnType<typeof cuidadosDelCliente<CasoDelCliente>> | null;
  errorCuidados: string | null;
  recargarCuidados: () => Promise<void>;
  /** Si los importes están a la vista. */
  importes: boolean;
  onCobro: () => void;
}) {
  const { cliente: c, asuntos, pago } = x;
  const ancha = useEscritorio();
  const [abierta, setAbierta] = useState(true);
  const [cuenta, setCuenta] = useState(false);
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
          backgroundColor: color.superficieSuave,
        }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: ancha ? 360 : '100%', minWidth: 0, flexDirection: 'row', gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${abierta ? 'Plegar' : 'Desplegar'} los casos de ${c.nombre}`}
            aria-expanded={abierta}
            onPress={() => setAbierta(!abierta)}
            hitSlop={8}
            style={{
              width: ancha ? 30 : 40,
              height: ancha ? 30 : 40,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radio.chico,
              borderWidth: 1,
              borderColor: color.bordeFuerte,
              backgroundColor: color.superficie,
            }}>
            <Icono nombre={abierta ? 'abierto' : 'cerrado'} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, columnGap: 10 }}>
            <Pressable accessibilityRole="link" accessibilityHint="Abre la ficha del cliente" onPress={() => router.push({ pathname: '/clientes/[clienteId]', params })}>
              <Text style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', color: color.texto }}>{c.nombre}</Text>
            </Pressable>
            {pago.modalidades.map((m) => (
              <Etiqueta key={m} redonda texto={m} {...(m === 'Abono mensual' && { tono: 'fuerte', icono: 'abono' })} />
            ))}
            {pago.estado === 'debe' ? <Etiqueta redonda icono="alerta" texto={importes ? `Saldo pendiente: ${montos(pago.saldo)}` : 'Saldo pendiente'} tono="peligro" /> : null}
            {pago.estado === 'al_dia' ? <Etiqueta redonda icono="bien" texto="Al día" tono="ok" /> : null}
          </View>
          <TextoSuave>{[NOMBRE_TIPO_CLIENTE[c.tipo], c.documento, c.contacto, pago.consumo].filter(Boolean).join(' · ')}</TextoSuave>
          </View>
        </View>
        <View style={{ maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {numero ? (
            <Boton
              titulo="WhatsApp"
              accesible={`WhatsApp a ${c.nombre}`}
              variante="exito"
              icono="whatsapp"
              chico
              onPress={() => {
                const url = `https://wa.me/${numero}`;
                if (libre) Linking.openURL(url);
                else setFrenado(url);
              }}
            />
          ) : null}
          <Boton
            titulo={ancha ? 'Cuenta corriente' : 'Cuenta'}
            accesible={`Cuenta corriente de ${c.nombre}`}
            variante="secundario"
            icono="honorarios"
            chico
            onPress={() => setCuenta(true)}
          />
          <Boton titulo={ancha ? 'Empezar un caso' : 'Caso'} icono="sumar" accesible={`Empezar un caso de ${c.nombre}`} chico cargando={empezando} onPress={empezar} />
        </View>
      </View>
      {cuenta ? <CuentaCorriente cliente={c} onCerrar={() => setCuenta(false)} onCobro={onCobro} /> : null}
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
      {(abierta ? visibles : []).map((a) => (
        <FilaAsunto key={a.clave} a={a} clienteId={c.id} />
      ))}
      {abierta && asuntos.length === 0 ? (
        <View style={estilos.renglon}>
          <TextoSuave>Sin casos abiertos.</TextoSuave>
        </View>
      ) : null}
      {abierta && asuntos.length > A_LA_VISTA ? (
        <View style={[estilos.renglon, { paddingVertical: 4 }]}>
          <Enlace texto={resto > 0 ? `Ver ${resto} más` : 'Ver menos'} onPress={() => setVerTodos(!verTodos)} />
        </View>
      ) : null}
    </View>
  );
}
