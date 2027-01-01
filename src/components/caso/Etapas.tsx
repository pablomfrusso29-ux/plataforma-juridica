// Las etapas del caso según su tipo, y qué se puede hacer en la actual.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { BotonSuave, Item, Seccion } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Boton, Selector, TextoSuave } from '@/components/ui';
import type { VistaCaso } from '@/lib/caso';
import {
  accionesDelPaso,
  elegirTipo,
  irAlPaso,
  loQueFalta,
  NOMBRE_TIPO_CASO,
  pasosConEstado,
  type AccionDePaso,
  type EstadoPaso,
  type Guia,
} from '@/lib/etapas';
import { formatoCorto , marcaDeEntrada } from '@/lib/fechas';
import { NOMBRE_ETAPA, NOMBRE_TIPO_EXPEDIENTE, opciones, type EtapaCaso, type TipoExpediente } from '@/lib/tipos';

import type { DatosFicha } from './tipos';

const GENERALES: EtapaCaso[] = (Object.keys(NOMBRE_ETAPA) as EtapaCaso[]).filter((e) => e !== 'cerrado');

export function Etapas({
  etapa,
  guia,
  onEtapa,
  onGuia,
  onCerrar,
}: {
  etapa: EtapaCaso;
  guia: Guia | null;
  /** Mover un caso sin tipo entre las etapas generales. */
  onEtapa: (e: EtapaCaso) => void;
  onGuia: (g: Guia) => void;
  onCerrar: () => void;
}) {
  const [eligiendo, setEligiendo] = useState(false);
  const cerrado = etapa === 'cerrado';

  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {guia
          ? pasosConEstado(guia, cerrado).map((p) => (
              <Ficha
                key={p.id}
                nombre={p.nombre}
                estado={p.estado}
                onPress={() => {
                  if (p.estado !== 'actual') onGuia(irAlPaso(guia, p.id));
                }}
              />
            ))
          : GENERALES.map((e) => (
              <Ficha
                key={e}
                nombre={NOMBRE_ETAPA[e]}
                // Sin tipo de caso no se sabe por cuáles pasó: no se tilda ninguna.
                estado={e === etapa ? 'actual' : 'falta'}
                onPress={() => {
                  if (e !== etapa) onEtapa(e);
                }}
              />
            ))}
        <Ficha
          nombre={NOMBRE_ETAPA.cerrado}
          estado={cerrado ? 'actual' : 'falta'}
          onPress={() => {
            if (!cerrado) onCerrar();
          }}
        />
      </View>
      {guia && !eligiendo ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6 }}>
          <TextoSuave>Tipo de caso: {NOMBRE_TIPO_CASO[guia.tipo]}</TextoSuave>
          <BotonSuave texto="Cambiar el tipo" onPress={() => setEligiendo(true)} />
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Selector
            etiqueta={guia ? 'Tipo de caso' : 'Elegí el tipo de caso para ver sus etapas y qué hacer en cada una'}
            opciones={opciones(NOMBRE_TIPO_CASO)}
            valor={guia?.tipo ?? null}
            onCambio={(t) => {
              setEligiendo(false);
              if (t && t !== guia?.tipo) onGuia(elegirTipo(t, etapa, guia));
            }}
          />
          <TextoSuave chico>
            Es una guía: podés avanzar, volver o saltear etapas. Cambiar el tipo no toca los documentos, las actuaciones ni los plazos.
          </TextoSuave>
        </View>
      )}
    </>
  );
}

const ESTILO: Record<EstadoPaso, { borde: string; fondo: string; texto: string }> = {
  actual: { borde: color.primario, fondo: color.primario, texto: '#FFFFFF' },
  hecho: { borde: color.primarioBorde, fondo: color.primarioSuave, texto: color.primario },
  salteado: { borde: color.bordeFuerte, fondo: color.superficie, texto: color.textoSuave },
  falta: { borde: color.bordeFuerte, fondo: color.superficie, texto: color.texto },
};

function Ficha({ nombre, estado, onPress }: { nombre: string; estado: EstadoPaso; onPress: () => void }) {
  const e = ESTILO[estado];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: estado === 'actual' }}
      onPress={onPress}
      style={{
        borderRadius: radio.chico,
        borderWidth: 1,
        borderStyle: estado === 'salteado' ? 'dashed' : 'solid',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderColor: e.borde,
        backgroundColor: e.fondo,
      }}>
      <Text style={{ fontSize: 13, fontWeight: estado === 'actual' ? '700' : '500', color: e.texto }}>
        {estado === 'hecho' ? <Icono nombre="hecho" tam={13} tinta={e.texto} /> : null}
        {estado === 'hecho' ? ' ' : ''}
        {nombre}
        {estado === 'salteado' ? ' (salteada)' : ''}
      </Text>
    </Pressable>
  );
}

/** Lo que conviene hacer en la etapa actual; cada botón lleva a donde se hace. */
export function AccionesDeEtapa({ datos, guia, irA }: { datos: DatosFicha; guia: Guia; irA: (v: VistaCaso) => void }) {
  const { caso, problema, expedientes } = datos;
  const params = { clienteId: caso.cliente_id, casoId: caso.id };

  const analizar = () => router.push({ pathname: '/clientes/analizar', params });
  const sumarExpediente = (tipo: TipoExpediente) =>
    router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/nuevo', params: { ...params, tipo } });

  function abrir({ destino: d }: AccionDePaso) {
    switch (d.a) {
      case 'vista':
        return irA(d.vista);
      case 'audio':
        return router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/audio', params: { ...params, tipo: 'entrevista' } });
      case 'analisis':
        return problema ? irA('analisis') : analizar();
      case 'calcular':
        return router.push({ pathname: '/agregar-vencimiento', params: { caso: caso.id, nueva: marcaDeEntrada() } });
      case 'biblioteca':
        return router.navigate('/biblioteca');
      case 'redactar':
        if (!problema) return analizar();
        return router.push({
          pathname: '/clientes/[clienteId]/consultas/[consultaId]',
          params: {
            clienteId: caso.cliente_id,
            consultaId: problema.consulta_id,
            problemaId: problema.id,
            paso: '4',
            ...(d.tipo ? { tipo: d.tipo } : {}),
          },
        });
      case 'modelo':
      case 'expediente': {
        const suyos = expedientes.filter((e) => e.tipo === d.expediente);
        const exp = suyos.find((e) => e.estado === 'activo') ?? suyos[0];
        if (!exp) return sumarExpediente(d.expediente);
        return d.a === 'expediente'
          ? router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]', params: { ...params, id: exp.id } })
          : router.push({
              pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]',
              params: { ...params, id: exp.id, escritoId: 'nuevo', modelo: d.modelo },
            });
      }
    }
  }

  return (
    <Seccion titulo="Qué podés hacer en esta etapa">
      {accionesDelPaso(guia.paso).map((a, i) => {
        const falta = loQueFalta(a.destino, { analizado: !!problema, expedientes });
        return (
          <View
            key={a.titulo}
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 10,
              ...(i > 0 ? { borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10 } : {}),
            }}>
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 }}>
              <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.texto }}>{a.titulo}</Text>
              <TextoSuave>
                {falta === 'analisis'
                  ? 'Primero hay que analizar el caso: de ahí salen los hechos y las fuentes'
                  : falta === 'expediente'
                    ? 'Primero hay que cargar el expediente'
                    : a.detalle}
              </TextoSuave>
            </View>
            <Boton
              titulo={falta === 'analisis' ? 'Analizar' : falta === 'expediente' ? 'Cargar expediente' : 'Abrir'}
              accesible={`${falta === 'analisis' ? 'Analizar el caso para' : falta === 'expediente' ? 'Cargar el expediente para' : 'Abrir'}: ${a.titulo}`}
              variante={i === 0 ? undefined : 'secundario'}
              chico
              onPress={() => abrir(a)}
            />
          </View>
        );
      })}
    </Seccion>
  );
}

/** En un caso mixto, los dos carriles a la vista: el administrativo y el judicial. */
export function ExpedientesDelMixto({ datos }: { datos: DatosFicha }) {
  const { caso, expedientes, movimientos } = datos;
  const params = { clienteId: caso.cliente_id, casoId: caso.id };
  return (
    <Seccion titulo="Expedientes">
      {(['administrativo', 'judicial'] as const).map((tipo) => {
        const suyos = expedientes.filter((e) => e.tipo === tipo);
        return (
          <Item key={tipo}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: color.textoSuave }}>{NOMBRE_TIPO_EXPEDIENTE[tipo]}</Text>
            {suyos.map((e) => {
              const ultimo = movimientos.filter((m) => m.expediente_id === e.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
              return (
                <Pressable
                  key={e.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]', params: { ...params, id: e.id } })
                  }
                  style={({ pressed }) => [{ paddingVertical: 4 }, pressed && { opacity: 0.6 }]}>
                  <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.primario }}>
                    {e.caratula}
                    {e.numero ? ` (${e.numero})` : ''}
                  </Text>
                  <TextoSuave>{ultimo ? `Último movimiento: ${ultimo.titulo}, ${formatoCorto(ultimo.fecha)}` : 'Sin movimientos'}</TextoSuave>
                </Pressable>
              );
            })}
            {suyos.length === 0 ? (
              <BotonSuave
                texto={`+ Sumar expediente ${tipo}`}
                onPress={() =>
                  router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/nuevo', params: { ...params, tipo } })
                }
              />
            ) : null}
          </Item>
        );
      })}
    </Seccion>
  );
}
