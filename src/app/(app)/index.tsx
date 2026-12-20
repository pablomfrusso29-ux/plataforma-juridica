import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Cargando, Etiqueta, Pantalla, Rotulo, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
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
  return (
    <View
      style={{
        flex: 1,
        borderRadius: 14,
        borderWidth: 1,
        paddingVertical: 12,
        paddingHorizontal: 14,
        backgroundColor: urgente ? color.urgenteSuave : color.superficie,
        borderColor: urgente ? color.urgenteBorde : color.borde,
      }}>
      <Text style={{ fontSize: 28, fontWeight: '600', color: urgente ? color.urgente : color.primario }}>{numero}</Text>
      <Text style={{ fontSize: 13, color: urgente ? '#7C2D12' : color.textoSuave }}>{texto}</Text>
    </View>
  );
}

function FilaVencimiento({ v, hoy, onCambio }: { v: VencimientoConCaso; hoy: string; onCambio: () => void }) {
  const caso = v.casos;
  const exp = v.expedientes;
  const dif = diasEntre(hoy, v.fecha);
  const etiqueta =
    dif < 0 ? `Venció hace ${-dif} ${-dif === 1 ? 'día' : 'días'}` : dif === 0 ? 'Vence hoy' : formatoDiaSemana(v.fecha);

  return (
    <Tarjeta
      urgente={dif <= 0}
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
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto, flexShrink: 1 }}>{v.titulo}</Text>
        <Etiqueta texto={etiqueta} tono={dif <= 0 ? 'urgente' : 'primario'} />
      </View>
      {caso ? (
        <Text style={{ fontSize: 13, color: color.texto }}>
          {caso.clientes ? `${caso.clientes.nombre} · ` : ''}
          {caso.titulo}
        </Text>
      ) : null}
      {exp ? (
        <TextoSuave chico>{[exp.organismo, exp.numero && `Exp. ${exp.numero}`].filter(Boolean).join(' · ') || exp.caratula}</TextoSuave>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={async () => {
          await marcarVencimiento(v.id, true);
          onCambio();
        }}
        style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
        <Text style={{ color: color.primario, fontSize: 13, fontWeight: '600' }}>Marcar como cumplido</Text>
      </Pressable>
    </Tarjeta>
  );
}
