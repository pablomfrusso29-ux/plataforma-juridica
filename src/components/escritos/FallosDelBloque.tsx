// Los fallos con las voces de un bloque, para leerlos y marcar cuáles se citan.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';

import { BotonSuave } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, TextoSuave } from '@/components/ui';
import type { Bloque } from '@/lib/escritos/bloques';
import { deOtraProvincia, VOCES_POR_BLOQUE, type Cita, type FalloDelBloque } from '@/lib/escritos/fallos-del-bloque';
import { fallosDelBloque } from '@/lib/fallos';

const TANDA = 8;

export function FallosDelBloque({
  modelo,
  bloque: b,
  citas,
  onCitas,
  onCerrar,
}: {
  modelo: string;
  bloque: Bloque;
  /** Las de este bloque. */
  citas: Cita[];
  onCitas: (citas: Cita[]) => void;
  onCerrar: () => void;
}) {
  const [fallos, setFallos] = useState<FalloDelBloque[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cuantos, setCuantos] = useState(TANDA);
  const { voces } = VOCES_POR_BLOQUE[modelo][b.id];

  useEffect(() => {
    let vigente = true;
    fallosDelBloque(VOCES_POR_BLOQUE[modelo][b.id])
      .then((f) => vigente && setFallos(f))
      .catch((e) => vigente && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      vigente = false;
    };
  }, [modelo, b.id]);

  const elegidos = [...new Map(b.fallos.map((f) => [f.id, f])).values()];
  const resto = (fallos ?? []).filter((f) => !elegidos.some((e) => e.id === f.id));

  const fila = (id: string, cita: string, detalle: string | null, lugar: string | null) => {
    const marcada = citas.find((c) => c.id === id);
    return (
      <View key={id} style={{ gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.linea }}>
        {lugar ? <Text style={{ fontSize: 14, fontWeight: '600', color: deOtraProvincia(lugar) ? color.urgente : color.ok }}>{deOtraProvincia(lugar) ? `${lugar}. De otra jurisdicción: orienta, no obliga.` : lugar}</Text> : null}
        <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>{cita}</Text>
        {detalle ? <TextoSuave>{detalle.length > 260 ? `${detalle.slice(0, 260).trimEnd()}…` : detalle}</TextoSuave> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
          <Boton
            titulo={marcada ? 'Quitar del escrito' : 'Citar en el escrito'}
            accesible={`${marcada ? 'Quitar del escrito' : 'Citar en el escrito'}: ${cita}`}
            variante="secundario"
            chico
            onPress={() => onCitas(marcada ? citas.filter((c) => c.id !== id) : [...citas, { bloque: b.id, id, cita, dice: '' }])}
          />
          <BotonSuave
            texto="Leer el fallo"
            onPress={() => {
              onCerrar();
              router.push({ pathname: '/biblioteca/fallos/[id]', params: { id } });
            }}
          />
        </View>
        {marcada ? (
          <Campo
            etiqueta="Qué dice el fallo sobre esto (opcional)"
            ayuda="Escribilo vos después de leerlo. Va antes de la cita."
            multiline
            value={marcada.dice}
            onChangeText={(dice) => onCitas(citas.map((c) => (c.id === id ? { ...c, dice } : c)))}
          />
        ) : null}
      </View>
    );
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: 'rgba(13,26,44,0.55)' }}>
        <View
          accessibilityViewIsModal
          style={{ width: '100%', maxWidth: 680, maxHeight: '90%', gap: 12, padding: 20, borderRadius: radio.medio, backgroundColor: color.superficie }}>
          <Text accessibilityRole="header" style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
            Fallos para «{b.titulo}»
          </Text>
          <TextoSuave>{`Voces: ${voces.join(', ')}. La app los relacionó por la voz y falta validarlo: leé cada fallo antes de citarlo.`}</TextoSuave>
          <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">
            {elegidos.map((f) => fila(f.id, fallos?.find((x) => x.id === f.id)?.cita ?? f.cita, f.dice, null))}
            {error ? <Aviso texto={error} /> : null}
            {!fallos && !error ? <Cargando /> : null}
            {resto.slice(0, cuantos).map((f) => fila(f.id, f.cita, f.tema || f.resumen_oficial || f.voces_oficiales, f.jurisdiccion))}
            {fallos && resto.length === 0 ? <TextoSuave>{elegidos.length ? 'No hay más fallos con estas voces.' : 'Todavía no hay fallos con estas voces.'}</TextoSuave> : null}
            {resto.length > cuantos ? (
              <Boton titulo={`Ver más (${resto.length - cuantos})`} variante="secundario" chico onPress={() => setCuantos(cuantos + TANDA)} />
            ) : null}
          </ScrollView>
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Listo" chico onPress={onCerrar} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
