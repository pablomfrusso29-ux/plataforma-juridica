// Lo que mandó el cliente, ya leído, y la revisión de su contrato. Se completa a
// medida que el servidor avanza: se puede salir y volver desde la ficha.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { ConfirmarLoQuePide } from '@/components/contrato/Confirmar';
import { ResultadoDeLaRevision } from '@/components/contrato/Resultado';
import { color } from '@/components/tema';
import { Aviso, Boton, Cargando, estilos, Pantalla, Tarjeta, TextoSuave } from '@/components/ui';
import { leerLoQueMando, obtenerContrato, revisarContrato, seCorto, seguirComoCaso } from '@/lib/contratos';
import { GASTOS } from '@/lib/saldoIA';
import { useCarga } from '@/lib/useCarga';
import { confirmarGasto } from '@/lib/useSaldoIA';

import type { DatosDelContrato } from '../../../../../../supabase/functions/_shared/contrato';

export default function ContratoDelCliente() {
  const { clienteId, consultaId } = useLocalSearchParams<{ clienteId: string; consultaId: string }>();
  const { datos, error, cargando, recargar } = useCarga(() => obtenerContrato(consultaId), consultaId);
  const [cambiando, setCambiando] = useState(false);
  const [clausula, setClausula] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);

  const c = datos?.contrato ?? null;
  const cortado = !!c && seCorto(c);
  const trabajando = !!c && !cortado && (c.estado === 'leyendo' || c.estado === 'revisando');
  useEffect(() => {
    if (!trabajando) return;
    const reloj = setInterval(() => void recargar(), 4_000);
    return () => clearInterval(reloj);
  }, [trabajando, recargar]);

  async function hacer(f: () => Promise<unknown>) {
    setOcupado(true);
    setFalla(null);
    try {
      await f();
    } catch (e) {
      setFalla(e instanceof Error ? e.message : String(e));
    }
    await recargar();
    setOcupado(false);
  }

  const leer = async () => {
    if (await confirmarGasto(GASTOS.loQueMando)) await hacer(() => leerLoQueMando(consultaId));
  };
  const revisar = async (d: DatosDelContrato) => {
    if (!(await confirmarGasto(GASTOS.contrato))) return;
    await hacer(async () => {
      await revisarContrato(consultaId, d);
      setCambiando(false);
    });
  };
  const comoCaso = () =>
    hacer(async () => {
      await seguirComoCaso(consultaId);
      router.replace({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId } });
    });

  if (!datos) {
    return (
      <Pantalla arriba={false}>
        {error ? <Aviso texto={error} /> : cargando ? <Cargando /> : <Aviso texto="No existe o no tenés acceso." />}
      </Pantalla>
    );
  }

  const listo = c?.estado === 'listo' && !!c.revision && !!c.datos && !cambiando;
  const titulo = listo || c?.estado === 'revisando' ? datos.consulta.titulo : c?.lectura ? 'Esto te mandó' : 'Lo que te mandó';
  const problema = falla ?? (c?.estado === 'error' ? c.error : cortado ? 'Se cortó antes de terminar. Probá de nuevo.' : null);
  return (
    <Pantalla arriba={false} vista={`${listo}${clausula}`} doble={listo} sobre={datos.cliente.nombre} titulo={titulo}>
      <Stack.Screen options={{ title: listo ? 'Contrato' : 'Lo que te mandó' }} />
      {error ? <Aviso texto={`No se pudo actualizar: ${error}`} /> : null}
      {problema ? <Aviso texto={problema} /> : null}
      {trabajando ? (
        <Tarjeta style={{ gap: 10, padding: 24, alignItems: 'center' }}>
          <ActivityIndicator color={color.primario} />
          <Text style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', textAlign: 'center', color: color.texto }}>
            {c.estado === 'leyendo' ? (datos.audios.length ? 'Escucho el audio y leo los papeles' : 'Leo lo que mandó') : 'Reviso el contrato cláusula por cláusula'}
          </Text>
          <TextoSuave>Tarda unos minutos. Podés salir: queda en «Sus casos y contratos».</TextoSuave>
        </Tarjeta>
      ) : listo ? (
        <ResultadoDeLaRevision consultaId={consultaId} cliente={datos.cliente} datos={c.datos!} revision={c.revision!} cambios={c.cambios} elegida={clausula} onElegir={setClausula} onCambiar={() => setCambiando(true)} />
      ) : c?.lectura ? (
        <ConfirmarLoQuePide
          key={c.iniciado_at}
          clienteId={clienteId}
          consultaId={consultaId}
          lectura={c.lectura}
          previos={c.datos}
          mensaje={datos.consulta.relato}
          documentos={datos.documentos}
          audios={datos.audios}
          ocupado={ocupado}
          onRevisar={revisar}
          onCaso={comoCaso}
          onVolver={cambiando ? () => setCambiando(false) : undefined}
        />
      ) : (
        <View style={estilos.fila}>
          <Boton titulo={c ? 'Leer de nuevo' : 'Leer lo que mandó'} cargando={ocupado} onPress={leer} />
          <Boton titulo="Cargar otro archivo" variante="secundario" onPress={() => router.replace({ pathname: '/clientes/[clienteId]/lo-que-mando', params: { clienteId, consultaId } })} />
          <Boton titulo="Seguir como un caso" variante="suave" onPress={comoCaso} />
        </View>
      )}
    </Pantalla>
  );
}
