// La tarjeta «Próximo paso a seguir» de la ficha: el vencimiento más cercano con
// el escrito que lo cumple, los demás y la tarea previa.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';

import { FilaVencimiento, Seccion } from '@/components/secciones';
import { color, sombra } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, TextoSuave } from '@/components/ui';
import { textoDelSeguimiento } from '@/lib/seguimiento-plazos';
import type { EscritosDeLaFicha } from '@/lib/datos';
import { conCautelarIA, MODELO_CAUTELAR } from '@/lib/cautelares';
import { CON_IA } from '@/lib/escritos/modelos';
import { diasEntre, formatoCorto, hoyISO, marcaDeEntrada } from '@/lib/fechas';
import { AVISO_COPIA, controlDeContestacion, modeloDelVencimiento, type VencimientoUnido } from '@/lib/ficha-expediente';
import { tienePlazos } from '@/lib/plazos';
import { DIAS_CERCA } from '@/lib/seguimiento';
import type { Expediente, Movimiento } from '@/lib/tipos';
import { origenDelVencimiento } from '@/lib/vencimientos';

import { TareaPrevia } from './ProximoPaso';

type Props = {
  expediente: Expediente;
  clienteId: string;
  vencimientos: VencimientoUnido[];
  movimientos: Movimiento[];
  /** Null si no se pudo leer: el botón sigue, sin el estado del borrador. */
  hechos: EscritosDeLaFicha | null;
  onMarcar: (v: VencimientoUnido, cumplido: boolean) => void;
  onBorrar: (v: VencimientoUnido) => Promise<void>;
  onAnalizar: () => Promise<void>;
  onCambio: () => Promise<unknown>;
};

export function AccionPrioritaria(props: Props) {
  const { expediente: exp, vencimientos, movimientos, onMarcar, onBorrar } = props;
  const [verCumplidos, setVerCumplidos] = useState(false);
  const pendientes = vencimientos.filter((v) => !v.cumplido);
  const cumplidos = vencimientos.filter((v) => v.cumplido);
  const [primero, ...resto] = pendientes;
  const fila = (v: VencimientoUnido) => <FilaVencimiento key={v.id} v={v} detalle={enAnalisis(v)} onMarcar={(c) => onMarcar(v, c)} onBorrar={() => onBorrar(v)} />;
  return (
    <Seccion
      sobre="Acción prioritaria y vencimientos"
      titulo="Próximo paso a seguir"
      urgente={!!primero && primero.fecha <= hoyISO()}
      accion={
        <Boton
          titulo="Agregar vencimiento"
          icono="sumar"
          variante="secundario"
          chico
          onPress={() => router.push({ pathname: '/agregar-vencimiento', params: { caso: exp.caso_id, expediente: exp.id, nueva: marcaDeEntrada() } })}
        />
      }>
      {primero ? <Destacado key={primero.id} {...props} v={primero} /> : <TextoSuave>{cumplidos.length ? 'No quedan vencimientos pendientes.' : 'Sin vencimientos cargados.'}</TextoSuave>}
      {resto.map(fila)}
      {cumplidos.length ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo={verCumplidos ? 'Ocultar los cumplidos' : `Ver los cumplidos (${cumplidos.length})`} variante="texto" chico onPress={() => setVerCumplidos(!verCumplidos)} />
        </View>
      ) : null}
      {verCumplidos ? cumplidos.map(fila) : null}
      {exp.tipo === 'judicial' && exp.estado === 'activo' ? (
        <TareaPrevia
          expedienteId={exp.id}
          clave={JSON.stringify([movimientos.map((m) => [m.id, m.impulsa]), vencimientos.map((v) => [v.id, v.cumplido, v.fecha])])}
          onCambio={props.onCambio}
        />
      ) : null}
    </Seccion>
  );
}

const enAnalisis = (v: VencimientoUnido) => (v.copias.length ? AVISO_COPIA : null);

function cuando(fecha: string): string {
  const dif = diasEntre(hoyISO(), fecha);
  if (dif === 0) return 'Vence hoy';
  if (dif < 0) return `Venció el ${formatoCorto(fecha)}`;
  return `Vence el ${formatoCorto(fecha)}, ${dif === 1 ? 'mañana' : `en ${dif} días`}`;
}

function Destacado({ v, expediente: exp, movimientos, clienteId, hechos, onMarcar, onBorrar, onAnalizar }: Props & { v: VencimientoUnido }) {
  const dif = diasEntre(hoyISO(), v.fecha);
  const cerca = dif <= DIAS_CERCA;
  const origen = tienePlazos(exp.jurisdiccion) ? origenDelVencimiento(v, exp, exp.jurisdiccion, movimientos.find((m) => m.id === v.movimiento_id)?.fecha ?? null) : null;
  // Solo si la cuenta da este día: una fecha corregida a mano no se explica con ella.
  const conFeria = origen?.resultado?.vencimiento === v.fecha && origen.resultado.recorrido.some((d) => d.numero === null && /feria/i.test(d.motivo ?? ''));
  const control = controlDeContestacion(exp, v);
  return (
    <View
      style={{
        gap: 12,
        padding: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderLeftWidth: 4,
        borderColor: cerca ? color.urgenteBorde : color.primarioBorde,
        borderLeftColor: cerca ? color.urgenteFuerte : color.primario,
        backgroundColor: cerca ? '#FFFBEB' : color.primarioSuave,
        ...sombra,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <Switch value={v.cumplido} onValueChange={(c) => onMarcar(v, c)} accessibilityLabel={`Cumplido: ${v.titulo}`} />
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Muestra de dónde sale la fecha y deja corregirla"
          onPress={() => router.push({ pathname: '/vencimiento', params: { id: v.id } })}
          style={({ pressed }) => [{ flex: 1, gap: 3 }, pressed && { opacity: 0.6 }]}>
          <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>{v.titulo}</Text>
          <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: cerca ? color.urgente : color.primario }}>
            {cuando(v.fecha)}
            {conFeria ? ' (sin contar la feria)' : ''}
          </Text>
          {textoDelSeguimiento(v) ? <TextoSuave chico>{textoDelSeguimiento(v)}</TextoSuave> : null}
          {v.norma ? <TextoSuave chico>Fundamento: {v.norma}</TextoSuave> : null}
          {v.copias.map((c) => (
            <TextoSuave key={c.id} chico>
              El análisis del caso lo anotó como «{c.titulo}». Es el mismo plazo: al marcarlo quedan cumplidos los dos.
            </TextoSuave>
          ))}
        </Pressable>
      </View>
      {control ? <Aviso texto={control} /> : null}
      <Escrito v={v} exp={exp} clienteId={clienteId} hechos={hechos} regla={origen?.regla?.id ?? null} notificado={origen?.inicio ?? null} onAnalizar={onAnalizar} />
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: -8, marginBottom: -8 }}>
        <BotonBorrar titulo={v.copias.length ? 'Borrar solo el del expediente' : 'Borrar vencimiento'} onConfirmar={() => onBorrar(v)} />
      </View>
    </View>
  );
}

const CON_IA_TITULO: Record<string, string> = { aclaratoria: 'Redactar la aclaratoria con IA', reposicion: 'Redactar la reposición con IA' };

/** El botón cambia según el vencimiento y lo que ya está hecho; lleva a los escritos que la app ya sabe armar. */
function Escrito({
  v,
  exp,
  clienteId,
  hechos,
  regla,
  notificado,
  onAnalizar,
}: {
  v: VencimientoUnido;
  exp: Expediente;
  clienteId: string;
  hechos: EscritosDeLaFicha | null;
  regla: string | null;
  notificado: string | null;
  onAnalizar: () => Promise<void>;
}) {
  const [yendo, setYendo] = useState(false);
  const modelo = modeloDelVencimiento(v.titulo, exp.tipo);
  if (!modelo) return null;
  const esContestacion = modelo === 'contesta-demanda';
  const ruta = { clienteId, casoId: exp.caso_id, id: exp.id };
  const abrir = (escritoId: string, mas: Record<string, string> = {}) =>
    router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]', params: { ...ruta, escritoId, ...mas } });
  // Sin la regla, el escrito sale con la marca para completar la norma y no con la de otro trámite.
  const nuevo = () => abrir('nuevo', { modelo, regla: regla ?? 'a-mano', ...(notificado ? { notificado } : {}) });
  const enElAnalisis = (consultaId: string, mas: Record<string, string>) =>
    router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId, ...mas } }, { withAnchor: true });

  const conAnalisis = esContestacion ? hechos?.contestacion : null;
  const borrador = hechos?.escritos.find((e) => e.modelo === modelo && !e.presentado_el);
  const presentado = conAnalisis?.presentado_el ?? (esContestacion ? hechos?.escritos.find((e) => e.modelo === modelo && e.presentado_el)?.presentado_el : null);
  const abrirAnalisis = () => conAnalisis && enElAnalisis(conAnalisis.consultaId, { paso: '5', problemaId: conAnalisis.problema_id, escritoId: conAnalisis.id });

  let estado = 'Sin borrador';
  let botones = <Boton titulo={CON_IA.includes(modelo) ? CON_IA_TITULO[modelo] : 'Armar el escrito'} icono={CON_IA.includes(modelo) ? 'ia' : 'documento'} chico onPress={nuevo} />;
  if (presentado) {
    estado = `Escrito presentado el ${formatoCorto(presentado)}. Si con eso cumpliste, marcalo`;
    botones = conAnalisis ? <Boton titulo="Ver el escrito" icono="documento" variante="secundario" chico onPress={abrirAnalisis} /> : <></>;
  } else if (conAnalisis) {
    estado = conAnalisis.estado === 'generando' ? 'La IA está redactando el borrador' : 'Borrador pendiente de revisión';
    botones = <Boton titulo="Abrir el borrador" icono="documento" chico onPress={abrirAnalisis} />;
  } else if (borrador) {
    estado = 'Borrador pendiente de revisión';
    botones = <Boton titulo="Abrir el borrador" icono="documento" chico onPress={() => abrir(borrador.id)} />;
  } else if (modelo === MODELO_CAUTELAR && conCautelarIA(exp)) {
    botones = (
      <>
        <Boton
          titulo="Contestar la cautelar con IA"
          icono="ia"
          chico
          onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/cautelar', params: { ...ruta, ...(notificado ? { notificado } : {}) } })}
        />
        <Boton titulo="Usar la plantilla" variante="secundario" chico onPress={nuevo} />
      </>
    );
  } else if (esContestacion) {
    const a = hechos?.analisis;
    estado = a?.listo ? 'Sin borrador. El análisis del caso ya está listo' : 'Sin borrador. Para redactarla, la IA primero analiza el caso con la demanda';
    botones = (
      <>
        <Boton
          titulo="Contestar la demanda con IA"
          icono="ia"
          chico
          cargando={yendo}
          onPress={async () => {
            if (a?.listo) return enElAnalisis(a.consultaId, { paso: '4', problemaId: a.problemaId });
            setYendo(true);
            await onAnalizar();
            setYendo(false);
          }}
        />
        <Boton titulo="Usar la plantilla" variante="secundario" chico onPress={nuevo} />
      </>
    );
  }
  return (
    <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: color.borde }}>
      {hechos ? <TextoSuave chico>Estado: {estado}.</TextoSuave> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{botones}</View>
    </View>
  );
}
