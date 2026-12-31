// Contestar el traslado de una medida cautelar: los papeles, qué hay que
// contestar, el análisis y el escrito. Se puede salir y volver desde el expediente.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { AnalisisDeCautelar } from '@/components/cautelar/Analisis';
import { PapelesDeCautelar } from '@/components/cautelar/Papeles';
import { QueSeContesta } from '@/components/cautelar/QueSeContesta';
import { Caja } from '@/components/recorrido/piezas';
import { color } from '@/components/tema';
import { Aviso, Boton, Cargando, estilos, Pantalla, Tarjeta, TextoSuave } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { analizarCautelar, conCautelarIA, guardarCambiosDeCautelar, guardarEscritoDeCautelar, leerPapeles, obtenerCautelar, redactarCautelar, seCorto, trabajando } from '@/lib/cautelares';
import { modeloDelVencimiento } from '@/lib/ficha-expediente';
import { GASTOS } from '@/lib/saldoIA';
import { useCarga } from '@/lib/useCarga';
import { confirmarGasto } from '@/lib/useSaldoIA';

import type { CambiosDeCautelar } from '../../../../../../../../../supabase/functions/_shared/cautelar';

const HACIENDO = {
  leyendo: 'Leo los papeles y busco qué hay que contestar',
  analizando: 'Analizo el pedido: qué dice, qué se contesta, qué falta y qué riesgos hay',
  redactando: 'Redacto la contestación y la controlo contra los papeles',
};

export default function ContestarCautelar() {
  const { clienteId, casoId, id, notificado } = useLocalSearchParams<{ clienteId: string; casoId: string; id: string; notificado?: string }>();
  const { sesion } = useAuth();
  const { datos, error, cargando, recargar } = useCarga(() => obtenerCautelar(id, casoId), id);
  const [volverA, setVolverA] = useState<'papeles' | 'contestar' | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);
  // Lo que se acaba de elegir, hasta que la base lo confirma.
  const [cambios, setCambios] = useState<CambiosDeCautelar | null>(null);

  const c = datos?.cautelar ?? null;
  const cortado = !!c && seCorto(c);
  const enCurso = !!c && trabajando(c) && !cortado;
  useEffect(() => {
    if (!enCurso) return;
    const reloj = setInterval(() => void recargar(), 4_000);
    return () => clearInterval(reloj);
  }, [enCurso, recargar]);

  if (!datos || !sesion) return <Pantalla arriba={false}>{error ? <Aviso texto={error} /> : cargando ? <Cargando /> : <Aviso texto="No existe o no tenés acceso." />}</Pantalla>;
  const { expediente } = datos;
  if (!expediente || !conCautelarIA(expediente)) return <Pantalla arriba={false}><Aviso texto="Por ahora esto funciona con causas contencioso administrativas de Tierra del Fuego en las que representás a la demandada. Usá la plantilla del expediente." /></Pantalla>;

  async function hacer(f: () => Promise<unknown>) {
    setOcupado(true);
    setFalla(null);
    try {
      await f();
      setVolverA(null);
    } catch (e) {
      setFalla(e instanceof Error ? e.message : String(e));
    }
    await recargar();
    setOcupado(false);
  }

  const actual = c && cambios ? { ...c, cambios } : c;
  const guardar = async (nuevos: CambiosDeCautelar) => {
    setCambios(nuevos);
    setFalla(null);
    try {
      await guardarCambiosDeCautelar(id, nuevos);
    } catch (e) {
      setCambios(null);
      setFalla(e instanceof Error ? e.message : String(e));
    }
  };
  const redactar = async () => {
    if (await confirmarGasto(GASTOS.cautelarRedactar)) await hacer(() => redactarCautelar(id));
  };
  const abrirEscrito = () =>
    hacer(async () => {
      const escritoId = await guardarEscritoDeCautelar({ userId: sesion.user.id, expediente, cautelar: c! });
      router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]', params: { clienteId, casoId, id, escritoId } });
    });

  const paso = volverA ?? (c?.mapa ? 'analisis' : c?.lectura ? 'contestar' : 'papeles');
  const problema = falla ?? (c?.estado === 'error' ? c.error : cortado ? 'Se cortó antes de terminar. Probá de nuevo.' : null);
  const agendado = datos.vencimientos.find((v) => !v.cumplido && modeloDelVencimiento(v.titulo, expediente.tipo) === 'contesta-cautelar')?.fecha ?? null;
  return (
    <Pantalla arriba={false} vista={`${paso}${enCurso}`} sobre={expediente.caratula} titulo="Contestar la cautelar">
      <Stack.Screen options={{ title: 'Contestar la cautelar' }} />
      {error ? <Aviso texto={`No se pudo actualizar: ${error}`} /> : null}
      {problema ? <Aviso texto={problema} /> : null}
      {enCurso ? (
        <Tarjeta style={{ gap: 10, padding: 24, alignItems: 'center' }}>
          <ActivityIndicator color={color.primario} />
          <Text style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', textAlign: 'center', color: color.texto }}>{HACIENDO[c.estado as keyof typeof HACIENDO]}</Text>
          <TextoSuave>Tarda unos minutos. Podés salir y volver desde el expediente.</TextoSuave>
        </Tarjeta>
      ) : paso === 'papeles' ? (
        <PapelesDeCautelar
          clienteId={clienteId}
          casoId={casoId}
          consultaId={datos.consultaId}
          documentos={datos.documentos}
          adjuntos={datos.adjuntos}
          ocupado={ocupado}
          recargar={recargar}
          onLeer={async (consultaId, adjuntos) => {
            if (!(await confirmarGasto(GASTOS.cautelarLeer))) return;
            setCambios(null);
            await hacer(() => leerPapeles({ userId: sesion.user.id, expedienteId: id, consultaId, adjuntos }));
          }}
          onVolver={c?.lectura ? () => setVolverA(null) : undefined}
        />
      ) : paso === 'contestar' ? (
        <QueSeContesta
          key={c!.iniciado_at}
          c={c!}
          notificado={notificado ?? null}
          agendado={agendado}
          ocupado={ocupado}
          onPapeles={() => setVolverA('papeles')}
          onAnalizar={async (partes, fecha) => {
            if (!(await confirmarGasto(GASTOS.cautelarAnalizar))) return;
            setCambios(null);
            await hacer(() => analizarCautelar({ userId: sesion.user.id, expedienteId: id, partes, notificado: fecha }));
          }}
        />
      ) : (
        <>
          {c!.escrito ? (
            <Caja titulo="El escrito está listo para revisar" tono="elegido" detalle={c!.escrito.avisos.length ? `Tiene ${c!.escrito.avisos.length === 1 ? '1 cosa' : `${c!.escrito.avisos.length} cosas`} para controlar antes de presentar.` : undefined}>
              <View style={estilos.fila}>
                <Boton titulo="Abrir el escrito" icono="documento" cargando={ocupado} onPress={abrirEscrito} />
                <Boton titulo="Redactar de nuevo" variante="texto" deshabilitado={ocupado} onPress={redactar} />
              </View>
            </Caja>
          ) : null}
          <AnalisisDeCautelar c={actual!} onCambios={guardar} />
          <View style={estilos.fila}>
            {c!.escrito ? null : <Boton titulo="Redactar la contestación" icono="ia" cargando={ocupado} onPress={redactar} />}
            <Boton titulo="Cambiar qué se lee" variante="secundario" onPress={() => setVolverA('contestar')} />
            <Boton titulo="Sumar papeles" variante="texto" onPress={() => setVolverA('papeles')} />
          </View>
        </>
      )}
    </Pantalla>
  );
}
