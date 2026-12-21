import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { color, fuenteTitulo, radio } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Pantalla, Rotulo, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import { agendaPendiente, marcarVencimiento } from '@/lib/datos';
import { diasEntre, formatoDiaSemana, formatoLargo, hoyISO } from '@/lib/fechas';
import type { VencimientoConCaso } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function Hoy() {
  const hoy = hoyISO();
  const { datos, error, cargando, recargar } = useCarga(agendaPendiente);

  const lista = datos ?? [];
  const atrasados = lista.filter((v) => v.fecha < hoy);
  const deHoy = lista.filter((v) => v.fecha === hoy);
  const semana = lista.filter((v) => v.fecha > hoy);

  return (
    <Pantalla>
      <View>
        <TextoSuave>{formatoLargo(hoy)}</TextoSuave>
        <Titulo>Hoy</Titulo>
      </View>

      <Boton titulo="Analizar un caso" onPress={() => router.push('/clientes/analizar')} />

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Contador numero={deHoy.length + atrasados.length} texto={atrasados.length ? 'vencen hoy o atrasados' : 'vencen hoy'} urgente />
        <Contador numero={semana.length} texto="próximos 7 días" />
      </View>

      {error ? <Aviso texto={`No se pudo cargar la agenda: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}

      {datos && lista.length === 0 ? (
        <Tarjeta>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Sin vencimientos esta semana</Text>
          <TextoSuave>Los vencimientos se cargan desde cada caso.</TextoSuave>
        </Tarjeta>
      ) : null}

      {atrasados.length > 0 ? <Rotulo>Atrasados</Rotulo> : null}
      {atrasados.map((v) => (
        <FilaVencimiento key={v.id} v={v} hoy={hoy} onCambio={recargar} />
      ))}

      {deHoy.length > 0 ? <Rotulo>Vencen hoy</Rotulo> : null}
      {deHoy.map((v) => (
        <FilaVencimiento key={v.id} v={v} hoy={hoy} onCambio={recargar} />
      ))}

      {semana.length > 0 ? <Rotulo>Esta semana</Rotulo> : null}
      {semana.map((v) => (
        <FilaVencimiento key={v.id} v={v} hoy={hoy} onCambio={recargar} />
      ))}

      <TextoSuave chico>
        Los vencimientos los cargás vos. El control del plazo es siempre del profesional.
      </TextoSuave>
    </Pantalla>
  );
}

function Contador({ numero, texto, urgente }: { numero: number; texto: string; urgente?: boolean }) {
  // Si hay algo que vence, el contador urgente va en naranja lleno para que no se pase por alto.
  const alerta = urgente && numero > 0;
  return (
    <View
      style={{
        flex: 1,
        borderRadius: radio.medio,
        borderWidth: 1,
        paddingVertical: 12,
        paddingHorizontal: 14,
        backgroundColor: alerta ? color.urgenteFuerte : color.superficie,
        borderColor: alerta ? color.urgenteFuerte : color.borde,
      }}>
      <Text style={{ fontFamily: fuenteTitulo, fontSize: 32, lineHeight: 36, color: alerta ? '#FFFFFF' : color.texto }}>
        {numero}
      </Text>
      <Text style={{ fontSize: 14, color: alerta ? '#FFFFFF' : color.textoSuave }}>{texto}</Text>
    </View>
  );
}

function FilaVencimiento({ v, hoy, onCambio }: { v: VencimientoConCaso; hoy: string; onCambio: () => void }) {
  const caso = v.casos;
  const exp = v.expedientes;
  const dif = diasEntre(hoy, v.fecha);
  const urgente = dif <= 0;
  const etiqueta = dif < 0 ? `Venció hace ${-dif} ${-dif === 1 ? 'día' : 'días'}` : dif === 0 ? 'Vence hoy' : null;
  const diaSemana = formatoDiaSemana(v.fecha).split(' ')[0];

  return (
    <Tarjeta
      urgente={urgente}
      onPress={
        caso
          ? () =>
              router.push(
                exp
                  ? {
                      pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]',
                      params: { clienteId: caso.cliente_id, casoId: caso.id, id: exp.id },
                    }
                  : { pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId: caso.cliente_id, casoId: caso.id } },
                { withAnchor: true },
              )
          : undefined
      }>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        {/* Columna de la fecha, como en una agenda de papel. */}
        <View style={{ width: 44, alignItems: 'center' }}>
          <Text style={{ fontFamily: fuenteTitulo, fontSize: 28, lineHeight: 32, color: urgente ? color.urgente : color.texto }}>
            {Number(v.fecha.slice(8))}
          </Text>
          <Text style={{ fontSize: 13, color: urgente ? color.urgente : color.textoSuave }}>{diaSemana}</Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          {etiqueta ? <Etiqueta texto={etiqueta} tono="urgente" /> : null}
          <Text style={{ fontSize: 16, fontWeight: '700', color: color.texto }}>{v.titulo}</Text>
          {caso ? (
            <Text style={{ fontSize: 14, color: color.texto }}>
              {caso.clientes ? `${caso.clientes.nombre} · ` : ''}
              {caso.titulo}
            </Text>
          ) : null}
          {exp ? (
            <TextoSuave chico>
              {[exp.organismo, exp.numero && `Exp. ${exp.numero}`].filter(Boolean).join(' · ') || exp.caratula}
            </TextoSuave>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              await marcarVencimiento(v.id, true);
              onCambio();
            }}
            hitSlop={8}
            style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: color.primario, fontSize: 15, fontWeight: '600' }}>Marcar como cumplido</Text>
          </Pressable>
        </View>
      </View>
    </Tarjeta>
  );
}
