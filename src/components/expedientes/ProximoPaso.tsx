// Qué sigue en un juicio, a quién se espera y los botones para resolverlo. Se ve
// igual en «Expedientes» y en la ficha del expediente.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { color, rotuloChico } from '@/components/tema';
import { Aviso, Boton, Etiqueta, TextoSuave } from '@/components/ui';
import { juiciosEnSeguimiento } from '@/lib/datos';
import { formatoCorto, hoyISO } from '@/lib/fechas';
import { filaDe, NOMBRE_PASO, seReitera, textoReiteraciones, type FilaDeSeguimiento } from '@/lib/seguimiento';
import { useCarga } from '@/lib/useCarga';

import { DialogoDeJuicio, type Dialogo } from './Dialogos';
import { irAlEscrito } from './ir';

const TONO = { analisis: 'neutro', hacer: 'primario', cliente: 'urgente', tercero: 'urgente', juzgado: 'neutro', hecho: 'ok' } as const;

export function ProximoPaso({
  fila,
  onDialogo,
  enFicha,
}: {
  fila: FilaDeSeguimiento;
  onDialogo: (d: Dialogo) => void;
  /** Va debajo del vencimiento, que ya está a la vista: lo anotado es la tarea previa. */
  enFicha?: boolean;
}) {
  const { juicio: j, proximo, venceCerca } = fila;
  const estado = j.paso_estado ?? null;
  const enCurso = !!j.paso && !!estado && estado !== 'hecho';
  const hoy = hoyISO();
  const de = estado === 'cliente' ? j.casos.clientes?.nombre : estado === 'tercero' ? j.paso_de : null;
  return (
    <View style={{ gap: 8 }}>
      {estado ? <Etiqueta texto={NOMBRE_PASO[estado]} tono={TONO[estado]} /> : null}
      {j.paso ? (
        <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '600', color: enCurso ? color.texto : color.textoSuave }}>{j.paso}</Text>
      ) : (
        <TextoSuave>{enFicha ? 'Podés anotar qué falta antes: pedir un legajo, hablar con el cliente.' : 'Todavía no definiste qué sigue.'}</TextoSuave>
      )}
      {estado === 'hecho' ? <TextoSuave chico>Falta definir qué sigue.</TextoSuave> : null}
      {de ? <TextoSuave chico>Se espera a: {de}</TextoSuave> : null}
      {enCurso && seReitera(estado) ? <TextoSuave chico>{textoReiteraciones(j)}</TextoSuave> : null}
      {proximo && !enFicha ? (
        <Etiqueta
          icono="hoy"
          tono={venceCerca ? 'peligro' : 'neutro'}
          texto={`${proximo.fecha < hoy ? 'Venció' : proximo.fecha === hoy ? 'Vence hoy' : 'Vence'}${proximo.fecha === hoy ? '' : ` el ${formatoCorto(proximo.fecha)}`}: ${proximo.titulo}`}
        />
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {enCurso && seReitera(estado) ? <Boton titulo="Reiterar" icono="reiterar" chico onPress={() => onDialogo('reiterar')} /> : null}
        {enCurso && estado === 'juzgado' ? <Boton titulo="Pronto despacho" icono="documento" chico variante="secundario" onPress={() => irAlEscrito(j, 'pronto-despacho')} /> : null}
        {enCurso ? <Boton titulo="Marcar hecho" icono="hecho" variante="secundario" chico onPress={() => onDialogo('hecho')} /> : null}
        <Boton titulo={enCurso ? 'Cambiar' : enFicha ? 'Definir tarea previa' : 'Definir qué sigue'} variante={enCurso ? 'suave' : 'secundario'} chico onPress={() => onDialogo('sigue')} />
      </View>
    </View>
  );
}

/** Al pie de la tarjeta de vencimientos de la ficha. `clave` cambia cuando la ficha guarda algo. */
export function TareaPrevia({ expedienteId, clave, onCambio }: { expedienteId: string; clave: string; onCambio: () => Promise<unknown> }) {
  const { datos, error, recargar } = useCarga(() => juiciosEnSeguimiento(expedienteId), `${expedienteId} ${clave}`);
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  if (error) return <Aviso texto={error} />;
  const uno = datos?.[0];
  if (!uno) return null;
  const fila = filaDe(uno, hoyISO());
  return (
    <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 12 }}>
      <Text style={rotuloChico}>Tarea previa</Text>
      <ProximoPaso fila={fila} onDialogo={setDialogo} enFicha />
      {dialogo ? <DialogoDeJuicio cual={dialogo} fila={fila} onCerrar={() => setDialogo(null)} onListo={() => Promise.all([recargar(), onCambio()])} /> : null}
    </View>
  );
}
