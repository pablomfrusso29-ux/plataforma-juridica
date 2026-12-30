// Antes del escrito: lo que se contradice, lo que nadie confirmó y lo que puede
// perjudicar. No usa IA y no frena: lo que queda sin decidir va marcado en el
// escrito, sin afirmarlo ni negarlo.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Item } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Boton, Campo, Etiqueta, Selector, TextoSuave, estilos } from '@/components/ui';

import { COMPLETAR, type MotivoDeRevision, type PuntoDeRevision } from '../../../supabase/functions/_shared/revision';

import { Caja, Parrafo, Renglon } from './piezas';

const MOTIVO: Record<MotivoDeRevision, string> = {
  contradiccion: 'Se contradicen',
  sin_confirmar: 'Sin confirmar',
  duda: 'Para mirar',
  perjudica: 'Puede perjudicar al cliente',
};
const OTRA = 'otra';

export function Revision({ puntos, onDecidir }: { puntos: PuntoDeRevision[]; onDecidir: (punto: PuntoDeRevision, valor: string | null) => Promise<unknown> }) {
  const faltan = puntos.filter((p) => !p.elegida).length;
  if (puntos.length === 0) return null;
  return (
    <Caja
      titulo={faltan ? 'Antes del escrito, decidí esto' : 'Lo que decidiste para el escrito'}
      detalle={
        faltan
          ? `${faltan === 1 ? 'Falta decidir 1 punto' : `Faltan decidir ${faltan} puntos`}. Podés seguir igual: el escrito los deja marcados, sin afirmarlos ni negarlos.`
          : 'El escrito sigue esto. Lo podés cambiar.'
      }
      tono={faltan ? 'elegido' : undefined}>
      {puntos.map((p) => (
        <Punto key={p.clave} p={p} onDecidir={(v) => onDecidir(p, v)} />
      ))}
    </Caja>
  );
}

function Punto({ p, onDecidir }: { p: PuntoDeRevision; onDecidir: (valor: string | null) => Promise<unknown> }) {
  const [cambiando, setCambiando] = useState(false);
  const [escribe, setEscribe] = useState(false);
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function decidir(valor: string | null) {
    setGuardando(true);
    await onDecidir(valor);
    setGuardando(false);
    setCambiando(false);
    setEscribe(false);
    setTexto('');
  }

  const titulo = <Text style={{ fontSize: 16, lineHeight: 23, fontWeight: '700', color: color.texto }}>{p.titulo}</Text>;
  if (p.elegida && !cambiando) {
    return (
      <Item>
        {titulo}
        <Renglon tono={p.elegida === COMPLETAR ? 'amarillo' : 'verde'} texto={p.elegida === COMPLETAR ? 'En el escrito queda una marca para completar.' : `En el escrito: ${p.elegida}`} />
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Cambiar" accesible={`Cambiar: ${p.titulo}`} variante="texto" chico onPress={() => setCambiando(true)} />
        </View>
      </Item>
    );
  }
  return (
    <Item>
      <View style={{ gap: 8 }}>
        <Etiqueta texto={MOTIVO[p.motivo]} tono={p.motivo === 'perjudica' ? 'peligro' : 'urgente'} />
        {titulo}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {p.versiones.map((v, i) => (
            <View key={i} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220, gap: 2, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde, backgroundColor: color.fondo }}>
              <TextoSuave chico>{v.de}</TextoSuave>
              <Parrafo>{v.dice}</Parrafo>
            </View>
          ))}
        </View>
        <Selector
          etiqueta="¿Qué ponemos en el escrito?"
          opciones={[...p.opciones.map((o) => ({ valor: `=${o}`, etiqueta: o })), { valor: OTRA, etiqueta: 'Escribir otra cosa' }, { valor: COMPLETAR, etiqueta: 'Dejarlo para completar' }]}
          valor={escribe ? OTRA : p.elegida === COMPLETAR ? COMPLETAR : p.elegida ? (p.opciones.includes(p.elegida) ? `=${p.elegida}` : OTRA) : null}
          onCambio={(v) => {
            if (!v || guardando) return;
            if (v === OTRA) setEscribe(true);
            else decidir(v === COMPLETAR ? COMPLETAR : v.slice(1));
          }}
        />
        {escribe ? (
          <>
            <Campo etiqueta="Qué va en el escrito" accessibilityLabel={`Qué va en el escrito: ${p.titulo}`} value={texto} onChangeText={setTexto} multiline maxLength={1000} style={{ minHeight: 48 }} />
            <View style={estilos.fila}>
              <Boton titulo="Guardar" chico cargando={guardando} deshabilitado={!texto.trim()} onPress={() => decidir(texto)} />
            </View>
          </>
        ) : null}
        {guardando && !escribe ? <TextoSuave>Guardando…</TextoSuave> : null}
      </View>
    </Item>
  );
}
