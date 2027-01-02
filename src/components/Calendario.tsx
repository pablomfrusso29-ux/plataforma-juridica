import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { color, colorVia, radio } from '@/components/tema';
import { Boton, Columnas, Etiqueta, Fila, Lista, Tarjeta, TextoSuave, useEscritorio } from '@/components/ui';
import type { JuicioConCaducidad, TareaConCaso } from '@/lib/datos';
import { formatoDiaSemana, formatoLargo, hoyISO, marcaDeEntrada } from '@/lib/fechas';
import { motivoInhabil, tienePlazos } from '@/lib/plazos';
import type { VencimientoConCaso } from '@/lib/tipos';
import { useMiJurisdiccion } from '@/lib/useMiJurisdiccion';
import { claseDelVencimiento, semanasDelMes, sumarMeses, type ClaseEnCalendario } from '@/lib/vencimientos';

type Anotado = { id: string; titulo: string; fecha: string; clase: ClaseEnCalendario; detalle: string; abrir: (() => void) | null };

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

const TONO: Record<ClaseEnCalendario, { fondo: string; tinta: string; punto: string; nombre: string }> = {
  vence: { fondo: color.urgenteSuave, tinta: color.urgente, punto: color.urgenteFuerte, nombre: 'Vencimiento' },
  audiencia: { fondo: colorVia.judicial.fondo, tinta: colorVia.judicial.tinta, punto: color.primarioVivo, nombre: 'Audiencia' },
  tarea: { fondo: color.borde, tinta: color.neutroTexto, punto: color.textoAyuda, nombre: 'Tarea' },
  caducidad: { fondo: colorVia.administrativo.fondo, tinta: colorVia.administrativo.tinta, punto: '#9333EA', nombre: 'Caducidad' },
};
const ATRASADO = { fondo: color.peligroSuave, tinta: color.peligro, punto: '#DC2626' };
/** Cuántos renglones entran en un día de la computadora. */
const POR_DIA = 3;

function anotados(vencimientos: VencimientoConCaso[], tareas: TareaConCaso[], juicios: JuicioConCaducidad[]): Anotado[] {
  const detalle = (caso: { titulo: string; clientes: { nombre: string } | null } | null, mas?: string | null) =>
    [caso?.clientes?.nombre, caso?.titulo, mas].filter(Boolean).join(' · ');
  return [
    ...vencimientos.map((v) => ({
      id: v.id,
      titulo: v.titulo,
      fecha: v.fecha,
      clase: claseDelVencimiento(v),
      detalle: detalle(v.casos, v.expedientes?.numero && `Exp. ${v.expedientes.numero}`),
      abrir: () => router.push({ pathname: '/vencimiento', params: { id: v.id } }),
    })),
    ...tareas.flatMap((t) =>
      t.fecha
        ? [
            {
              id: t.id,
              titulo: t.titulo,
              fecha: t.fecha,
              clase: 'tarea' as const,
              detalle: detalle(t.casos),
              abrir: t.casos
                ? () =>
                    router.push(
                      { pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId: t.casos!.cliente_id, casoId: t.casos!.id, vista: 'plazos' } },
                      { withAnchor: true },
                    )
                : null,
            },
          ]
        : [],
    ),
    ...juicios.flatMap(({ juicio, estado }) =>
      estado.clase === 'corre' && !estado.vencida
        ? [
            {
              id: `caducidad-${juicio.id}`,
              titulo: estado.lado === 'impulsar' ? 'Último día para impulsar el juicio' : 'Se puede pedir la caducidad',
              fecha: estado.lado === 'impulsar' ? estado.ultimoHabil : estado.pedirDesde,
              clase: 'caducidad' as const,
              detalle: detalle(juicio.casos, juicio.numero && `Exp. ${juicio.numero}`),
              abrir: () =>
                router.push(
                  {
                    pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]',
                    params: { clienteId: juicio.casos.cliente_id, casoId: juicio.casos.id, id: juicio.id },
                  },
                  { withAnchor: true },
                ),
            },
          ]
        : [],
    ),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** El mes con todo lo pendiente y los días en que no corren los plazos judiciales. */
export function Calendario({
  vencimientos,
  tareas,
  juicios,
  diaInicial,
}: {
  vencimientos: VencimientoConCaso[];
  tareas: TareaConCaso[];
  juicios: JuicioConCaducidad[];
  diaInicial?: string;
}) {
  const escritorio = useEscritorio();
  const hoy = hoyISO();
  const mia = useMiJurisdiccion();
  const jurisdiccion = mia && tienePlazos(mia) ? mia : 'tdf';
  const [dia, setDia] = useState<string | null>(diaInicial ?? null);
  const [mes, setMes] = useState((diaInicial ?? hoy).slice(0, 7));

  const todo = anotados(vencimientos, tareas, juicios);
  const [a, m] = mes.split('-').map(Number);
  const inhabil = (f: string) => {
    const r = motivoInhabil(f, 'habiles_judiciales', jurisdiccion);
    return r.inhabil ? (r.motivo ?? 'Inhábil') : null;
  };
  /** «Feriado: Carnaval» → «Carnaval». El fin de semana no hace falta decirlo. */
  const corto = (motivo: string) => (motivo === 'Fin de semana' ? null : /^feria judicial/i.test(motivo) ? 'Feria' : motivo.replace(/^Feriado: /, ''));

  function irA(nuevo: string, elegido: string | null) {
    setMes(nuevo);
    setDia(elegido);
  }

  const lista = todo.filter((x) => (dia ? x.fecha === dia : x.fecha.startsWith(mes)));
  const motivoDelDia = dia ? inhabil(dia) : null;

  const flecha = (n: number, icono: 'volver' | 'cerrado', nombre: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nombre}
      onPress={() => irA(sumarMeses(mes, n), null)}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radio.chico,
        borderWidth: 1,
        borderColor: color.borde,
        backgroundColor: pressed ? color.primarioSuave : color.superficie,
      })}>
      <Icono nombre={icono} tam={18} tinta={color.texto} />
    </Pressable>
  );

  return (
    <Columnas
      proporcion={1.8}
      izquierda={
        <View style={{ backgroundColor: color.superficie, borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, paddingLeft: 16 }}>
            <Text accessibilityRole="header" style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>
              {MESES[m - 1]} {a}
            </Text>
            <Boton titulo="Hoy" accesible="Ir a hoy" variante="secundario" chico onPress={() => irA(hoy.slice(0, 7), hoy)} />
            {flecha(-1, 'volver', 'Mes anterior')}
            {flecha(1, 'cerrado', 'Mes siguiente')}
          </View>
          <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: color.linea }}>
            {DIAS.map((d) => (
              <Text key={d} style={{ flex: 1, textAlign: 'center', paddingVertical: 6, fontSize: 13, color: color.textoAyuda }}>
                {d}
              </Text>
            ))}
          </View>
          {semanasDelMes(mes).map((semana, i) => (
            <View key={semana[0]} style={{ flexDirection: 'row', borderTopWidth: i ? 1 : 0, borderTopColor: color.linea }}>
              {semana.map((f, j) => {
                const suyos = todo.filter((x) => x.fecha === f);
                const motivo = inhabil(f);
                const nombre = motivo && corto(motivo);
                const esHoy = f === hoy;
                const elegido = f === dia;
                const deOtroMes = !f.startsWith(mes);
                return (
                  <Pressable
                    key={f}
                    accessibilityRole="button"
                    accessibilityState={{ selected: elegido }}
                    accessibilityLabel={[formatoLargo(f), motivo, suyos.length ? `${suyos.length} en agenda` : null].filter(Boolean).join(', ')}
                    onPress={() => irA(f.slice(0, 7), f)}
                    style={({ pressed }) => ({
                      flex: 1,
                      minWidth: 0,
                      minHeight: escritorio ? 96 : 54,
                      padding: 4,
                      gap: 3,
                      alignItems: escritorio ? 'stretch' : 'center',
                      borderLeftWidth: j ? 1 : 0,
                      borderLeftColor: color.linea,
                      backgroundColor: elegido || pressed ? color.primarioSuave : motivo ? color.fondo : color.superficie,
                      // El recuadro del día elegido no corre el contenido.
                      ...(elegido ? { boxShadow: `inset 0 0 0 2px ${color.primarioVivo}` } : null),
                    })}>
                    <View
                      style={{
                        alignSelf: escritorio ? 'flex-start' : 'center',
                        minWidth: 24,
                        height: 24,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: esHoy ? color.primarioVivo : 'transparent',
                      }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: esHoy ? '#FFFFFF' : deOtroMes ? color.textoAyuda : color.texto }}>{Number(f.slice(8))}</Text>
                    </View>
                    {escritorio ? (
                      <>
                        {nombre ? (
                          <Text numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, color: color.textoAyuda }}>
                            {nombre}
                          </Text>
                        ) : null}
                        {suyos.slice(0, suyos.length > POR_DIA ? POR_DIA - 1 : POR_DIA).map((x) => {
                          const t = x.fecha < hoy ? ATRASADO : TONO[x.clase];
                          return (
                            <Text
                              key={x.id}
                              numberOfLines={2}
                              style={{ fontSize: 12, lineHeight: 16, fontWeight: '600', color: t.tinta, backgroundColor: t.fondo, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2, overflow: 'hidden' }}>
                              {x.titulo}
                            </Text>
                          );
                        })}
                        {suyos.length > POR_DIA ? <Text style={{ fontSize: 12, lineHeight: 16, fontWeight: '600', color: color.primario }}>y {suyos.length - POR_DIA + 1} más</Text> : null}
                      </>
                    ) : (
                      <View style={{ flexDirection: 'row', gap: 3 }}>
                        {suyos.slice(0, 4).map((x) => (
                          <View key={x.id} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: x.fecha < hoy ? ATRASADO.punto : TONO[x.clase].punto }} />
                        ))}
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      }
      derecha={
        <>
          <Lista titulo={dia ? formatoLargo(dia) : `Todo ${MESES[m - 1].toLowerCase()}`}>
            {motivoDelDia ? (
              <Fila>
                <TextoSuave>No corren los plazos judiciales: {motivoDelDia.charAt(0).toLowerCase() + motivoDelDia.slice(1)}.</TextoSuave>
              </Fila>
            ) : null}
            {lista.map((x) => (
              <Fila key={x.id} onPress={x.abrir ?? undefined}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  {dia ? null : <Text style={{ fontSize: 14, fontWeight: '700', color: x.fecha < hoy ? color.peligro : color.texto }}>{formatoDiaSemana(x.fecha)}</Text>}
                  <Etiqueta texto={x.fecha < hoy ? 'Atrasado' : TONO[x.clase].nombre} tono={x.fecha < hoy ? 'peligro' : x.clase === 'vence' ? 'urgente' : x.clase === 'audiencia' ? 'primario' : 'neutro'} />
                </View>
                <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{x.titulo}</Text>
                {x.detalle ? <TextoSuave chico>{x.detalle}</TextoSuave> : null}
              </Fila>
            ))}
            {lista.length === 0 ? (
              <Fila>
                <TextoSuave>Nada agendado.</TextoSuave>
              </Fila>
            ) : null}
          </Lista>
          {dia ? (
            <Tarjeta style={{ gap: 4 }}>
              <Boton
                titulo="Agendar algo este día"
                icono="sumar"
                variante="secundario"
                chico
                onPress={() => router.push({ pathname: '/agregar-vencimiento', params: { fecha: dia, nueva: marcaDeEntrada() } })}
              />
              <Boton titulo="Ver todo el mes" variante="suave" chico onPress={() => setDia(null)} />
            </Tarjeta>
          ) : null}
          <TextoSuave chico>
            En gris, los días en que no corren los plazos judiciales de tu provincia. Cada vencimiento se calcula con el calendario de la provincia de su expediente.
          </TextoSuave>
        </>
      }
    />
  );
}
