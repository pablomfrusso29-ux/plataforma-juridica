// Los plazos que fija una cédula o un proveído: el abogado confirma cada uno y
// se agendan todos juntos. Lo usan «Llegó una cédula» y «Pegar proveído».
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { Recorrido } from '@/components/Recorrido';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Casilla, Rotulo, Selector, Subtitulo, Tarjeta, TextoSuave } from '@/components/ui';
import type { Proceso } from '@/lib/cedula/flujo';
import { planDePlazos, type PlanDePlazos } from '@/lib/cedula/plan-de-plazos';
import {
  AVISO_TODAVIA_NO_CONTESTA,
  esDeControl,
  paraConfirmar,
  parteDe,
  resolverPlazo,
  todaviaNoContesta,
  type ParteDelPlazo,
  type PlazoAgendable,
  type PlazoLeido,
  type RespuestaPlazo,
} from '@/lib/cedula/plazos-leidos';
import { diasEntre, formatoCorto, formatoDiaSemana, leerFecha } from '@/lib/fechas';
import { fechaLarga, type Regimen } from '@/lib/plazos';
import type { RolParte } from '@/lib/tipos';

const PARTES: { valor: ParteDelPlazo; etiqueta: string }[] = [
  { valor: 'mia', etiqueta: 'Mi parte' },
  { valor: 'contraria', etiqueta: 'La contraria' },
  { valor: 'otro', etiqueta: 'Otro' },
];

type Escrito = { queHacer: string; parte: ParteDelPlazo; dias: string; desde: string; fecha: string; decision: RespuestaPlazo['decision'] };

export function usePlazosLeidos({
  plazos: leidos,
  rol,
  proceso,
  regimen,
  notificacion,
  hoy,
  puedeFaltar = false,
}: {
  plazos: PlazoLeido[];
  /** El papel del cliente en el juicio. */
  rol: RolParte | null;
  proceso: Proceso;
  /** Null si la app no tiene los plazos de esa provincia. */
  regimen: Regimen | null;
  /** Desde cuándo corren los que dependen de esta notificación. */
  notificacion: string | null;
  hoy: string;
  /** Puede que todavía no lo hayan notificado. */
  puedeFaltar?: boolean;
}) {
  const [escrito, setEscrito] = useState<Record<string, Partial<Escrito>>>({});
  const [sinTareas, setSinTareas] = useState<string[]>([]);
  const [agregados, setAgregados] = useState<PlazoLeido[]>([]);
  /** Se leyó de nuevo con otro archivo: lo contestado era sobre los plazos de antes. */
  const reiniciar = () => setEscrito((x) => Object.fromEntries(Object.entries(x).filter(([id]) => id.startsWith('mio-'))));
  const lista = [...paraConfirmar(leidos), ...agregados];

  const valores = (p: PlazoLeido): Omit<Escrito, 'parte'> & { parte: ParteDelPlazo | null } => ({
    queHacer: p.queHacer,
    parte: parteDe(p, rol),
    dias: p.dias ? String(p.dias) : '',
    desde: '',
    fecha: p.fecha ? formatoCorto(p.fecha) : '',
    decision: null,
    ...escrito[p.id],
  });
  const filas = lista.map((p) => {
    const v = valores(p);
    const respuesta: RespuestaPlazo = {
      queHacer: v.queHacer,
      parte: v.parte,
      dias: v.dias.trim() ? Number(v.dias) : null,
      desde: v.desde.trim() ? leerFecha(v.desde) : null,
      fecha: leerFecha(v.fecha),
      decision: v.decision,
    };
    const malEscrita = v.decision === 'agendar' && ((v.desde.trim() && !leerFecha(v.desde)) || (!v.dias.trim() && v.fecha.trim() && !leerFecha(v.fecha)));
    const contexto = { regimen, notificacion, hoy };
    return {
      p,
      v,
      r: malEscrita ? { falta: `La fecha de «${v.queHacer.trim()}» no es válida. Usá dd/mm/aaaa.` } : resolverPlazo(p, respuesta, contexto),
      // Antes de confirmar ya se ve cuándo vencería.
      previa: resolverPlazo(p, { ...respuesta, queHacer: respuesta.queHacer || 'x', parte: respuesta.parte ?? 'otro', decision: 'agendar' }, contexto),
    };
  });
  const cambiar = (id: string, c: Partial<Escrito>) => setEscrito((x) => ({ ...x, [id]: { ...x[id], ...c } }));

  const agendables: PlazoAgendable[] = filas.flatMap(({ r }) => (r && 'plazo' in r ? [r.plazo] : []));
  const plan: PlanDePlazos = planDePlazos(agendables, filas.flatMap(({ r }) => (r && 'tarea' in r ? [r.tarea] : [])), { proceso, regimen, hoy });
  // Falta la misma fecha para varios: se dice una vez.
  const faltantes = [...new Set(filas.flatMap(({ r }) => (r && 'falta' in r ? [r.falta] : [])))];
  const deControl = lista.filter(esDeControl).length;

  const formulario = (
    <Tarjeta style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <Subtitulo>{lista.length === 1 ? 'Un plazo para confirmar' : `${lista.length} plazos para confirmar`}</Subtitulo>
        <TextoSuave chico>Compará cada uno con la frase de donde sale. Se agendan todos juntos.</TextoSuave>
      </View>
      {deControl > 0 ? (
        <Aviso texto={deControl === 1 ? 'El texto nombra un plazo más que la IA no explicó. Está al final: fijate si es otro.' : `El texto nombra ${deControl} plazos más que la IA no explicó. Están al final: fijate si son otros.`} />
      ) : null}
      {todaviaNoContesta(leidos) ? <Aviso tono="primario" texto={AVISO_TODAVIA_NO_CONTESTA} /> : null}
      {filas.map(({ p, v, previa }, i) => (
        <View key={p.id} style={{ gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: color.borde, paddingTop: i ? 16 : 0 }}>
          {p.queHacer ? (
            <View style={{ gap: 2 }}>
              <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{p.queHacer}</Text>
              <TextoSuave chico>
                {[p.dias ? `${p.dias} días${p.corridos ? ' corridos' : ''}` : (p.comoLoDice ?? (p.fecha ? null : 'Plazo sin interpretar')), p.normaCitada, p.quien && `Lo cumple ${p.quien}`].filter(Boolean).join(' · ')}
              </TextoSuave>
            </View>
          ) : (
            <Campo etiqueta="¿Qué hay que hacer?" value={v.queHacer} onChangeText={(t) => cambiar(p.id, { queHacer: t })} maxLength={160} placeholder="Ej.: Contestar el traslado" />
          )}
          {p.texto ? <Text style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave, fontStyle: 'italic' }}>«{p.texto}»</Text> : null}
          {v.decision === 'no' ? null : (
            <>
              {!parteDe(p, rol) || escrito[p.id]?.parte ? <Selector etiqueta="¿Quién lo cumple?" opciones={PARTES} valor={v.parte} onCambio={(x) => x && cambiar(p.id, { parte: x })} /> : <TextoSuave chico>{v.parte === 'mia' ? 'Es de tu parte.' : 'No es de tu parte: queda en tu agenda para controlarlo.'}</TextoSuave>}
              {p.dias ? null : <Campo etiqueta="Cuántos días da (si se cuenta en días)" value={v.dias} onChangeText={(t) => cambiar(p.id, { dias: t })} keyboardType="number-pad" />}
              {v.dias.trim() ? null : <Campo etiqueta={p.comoLoDice ? `Dice ${p.comoLoDice}: ¿qué día vence?` : 'Qué día es'} value={v.fecha} onChangeText={(t) => cambiar(p.id, { fecha: t })} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />}
              {p.desdeEsta || !v.dias.trim() ? null : (
                <View style={{ gap: 8, alignItems: 'flex-start' }}>
                  <View style={{ alignSelf: 'stretch' }}>
                    <Campo etiqueta={`¿Desde cuándo corre?${p.desdeQue ? ` El día ${/^(que|en|del?)\s/i.test(p.desdeQue) ? 'en ' : 'de '}${p.desdeQue.replace(/^en\s/i, '')}` : ''}`} value={v.desde} onChangeText={(t) => cambiar(p.id, { desde: t })} placeholder="dd/mm/aaaa" keyboardType="numbers-and-punctuation" />
                  </View>
                  {notificacion && !v.desde ? <Boton titulo="El mismo día que esta notificación" variante="secundario" chico onPress={() => cambiar(p.id, { desde: formatoCorto(notificacion) })} /> : null}
                </View>
              )}
              {previa && 'plazo' in previa ? <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Vence el {fechaLarga(previa.plazo.fecha)}</Text> : null}
            </>
          )}
          <Selector
            etiqueta={esDeControl(p) ? '¿Es otro plazo?' : '¿Va a la agenda?'}
            opciones={[
              { valor: 'agendar' as const, etiqueta: 'Sí, agendar' },
              ...(p.desdeEsta && !puedeFaltar ? [] : [{ valor: 'despues' as const, etiqueta: 'Todavía no sé la fecha' }]),
              { valor: 'no' as const, etiqueta: 'No' },
            ]}
            valor={v.decision}
            onCambio={(x) => cambiar(p.id, { decision: x })}
          />
        </View>
      ))}
      <View style={{ flexDirection: 'row' }}>
        <Boton
          titulo="Agregar otro plazo"
          variante="suave"
          chico
          onPress={() => setAgregados((x) => [...x, { id: `mio-${x.length}`, texto: '', queHacer: '', dias: null, corridos: false, comoLoDice: null, fecha: null, obligado: null, quien: '', normaCitada: '', desdeEsta: true, desdeQue: '', reglaId: null }])}
        />
      </View>
    </Tarjeta>
  );

  const tareas = plan.tareas.filter((t) => !sinTareas.includes(t.titulo));
  const resumen = plan.vencimientos.length || plan.tareas.length ? (
    <>
      {plan.vencimientos.length ? (
        <Tarjeta urgente style={{ gap: 12 }}>
          <Subtitulo>Lo que se agenda</Subtitulo>
          {plan.vencimientos.map((x, i) => {
            const faltan = diasEntre(hoy, x.fecha);
            return (
              <View key={x.id} style={{ gap: 2, borderTopWidth: i ? 1 : 0, borderTopColor: color.borde, paddingTop: i ? 12 : 0 }}>
                <Rotulo>{x.titulo}</Rotulo>
                <Text style={{ fontSize: i ? 16 : 20, lineHeight: i ? 22 : 26, fontWeight: '700', color: i ? color.texto : color.urgente }}>{fechaLarga(x.fecha)}</Text>
                <TextoSuave chico>
                  {faltan < 0 ? 'Ya venció' : faltan === 0 ? 'Es hoy' : faltan === 1 ? 'Es mañana' : `Faltan ${faltan} días corridos`}. {x.cuenta}
                  {x.desde ? ` Se contó desde el ${formatoCorto(x.desde)}.` : ''}
                </TextoSuave>
                {x.regla ? (
                  <Text accessibilityRole="link" onPress={() => Linking.openURL(x.regla!.fuente.url)} style={{ fontSize: 14, color: color.primario, textDecorationLine: 'underline' }}>
                    {x.regla.fuente.norma}
                  </Text>
                ) : x.norma ? (
                  <TextoSuave chico>{x.norma.split('. Cómputo')[0]}.</TextoSuave>
                ) : null}
                {x.parte === 'mia' && x.resultado?.gracia && x.regla?.id !== 'ca-expedientes-administrativos' ? (
                  <TextoSuave chico>
                    Plazo de gracia: {fechaLarga(x.resultado.gracia.fecha)}, {x.resultado.gracia.detalle} ({x.resultado.gracia.fuente.norma}).
                  </TextoSuave>
                ) : null}
                {x.avisos.map((a) => (
                  <TextoSuave key={a} chico>{a}</TextoSuave>
                ))}
                {x.resultado ? <Recorrido resultado={x.resultado} /> : null}
              </View>
            );
          })}
        </Tarjeta>
      ) : null}
      {[...new Set(plan.vencimientos.flatMap((x) => x.resultado?.avisos ?? []))].map((a) => (
        <Aviso key={a} texto={a} tono="primario" />
      ))}
      {plan.tareas.length ? (
        <Tarjeta style={{ gap: 4 }}>
          <Subtitulo>Tareas</Subtitulo>
          {plan.tareas.map((t) => (
            <Casilla
              key={t.titulo}
              texto={`${t.titulo} · ${formatoDiaSemana(t.fecha)}`}
              marcada={!sinTareas.includes(t.titulo)}
              onCambio={() => setSinTareas((x) => (x.includes(t.titulo) ? x.filter((y) => y !== t.titulo) : [...x, t.titulo]))}
            />
          ))}
        </Tarjeta>
      ) : null}
    </>
  ) : null;

  return {
    formulario,
    resumen,
    faltantes,
    tareas,
    reiniciar,
    escrito: plan.escrito,
    vencimientos: plan.vencimientos.map(({ titulo, fecha, plazo_dias, tipo_dias, norma, desde }) => ({ titulo, fecha, plazo_dias, tipo_dias, norma, desde })),
  };
}
