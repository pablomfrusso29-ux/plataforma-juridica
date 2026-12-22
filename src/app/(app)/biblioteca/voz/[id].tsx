import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { InsigniaTipo } from '@/components/InsigniaTipo';
import { ChipVoz } from '@/components/SelectorVoces';
import { color, fuenteTitulo } from '@/components/tema';
import { Aviso, Cargando, ControlSegmentado, Etiqueta, Pantalla, PantallaConFijo, Tarjeta, TextoSuave, estilos } from '@/components/ui';
import {
  fuentesDeVoz,
  NOMBRE_CLASE,
  ORDEN_CLASE,
  type Clase,
  type FuenteDeVoz,
} from '@/lib/biblioteca';
import { formatoCorto } from '@/lib/fechas';
import { useCarga } from '@/lib/useCarga';
import { obtenerVoz, useVoces, vozPorNombre, type Voz } from '@/lib/voces';

/** Pantalla de una voz del tesauro: lo que hay en la biblioteca, en cuatro clases. */
export default function PantallaVoz() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vozId = Number(id);
  const { datos, error, cargando } = useCarga(
    async () => {
      const [voz, fuentes] = await Promise.all([obtenerVoz(vozId), fuentesDeVoz(vozId)]);
      return { voz, fuentes };
    },
    id,
  );
  const [clase, setClase] = useState<Clase>('normativa');

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos?.voz) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'Esta voz no está en el tesauro.'} />
      </Pantalla>
    );
  }

  const { voz, fuentes } = datos;
  const porClase = (c: Clase) => fuentes.filter((f) => f.clase === c);
  const lista = porClase(clase);

  return (
    <PantallaConFijo
      arriba={false}
      antes={
        <>
          <Stack.Screen options={{ title: voz.nombre }} />
          <Encabezado voz={voz} />
        </>
      }
      fijo={
        <ControlSegmentado<Clase>
          opciones={ORDEN_CLASE.map((c) => ({ valor: c, etiqueta: NOMBRE_CLASE[c], cantidad: String(porClase(c).length) }))}
          valor={clase}
          onCambio={setClase}
        />
      }>
      {lista.length === 0 ? (
        <Tarjeta>
          <TextoSuave>
            {clase === 'precedentes'
              ? 'No hay precedentes con esta voz. Las resoluciones plenarias están en revisión y todavía no se muestran.'
              : `No hay ${NOMBRE_CLASE[clase].toLowerCase()} con esta voz todavía.`}
          </TextoSuave>
        </Tarjeta>
      ) : (
        lista.map((f) => <TarjetaFuente key={f.clave} f={f} />)
      )}
    </PantallaConFijo>
  );
}

function Encabezado({ voz }: { voz: Voz }) {
  const { voces } = useVoces();
  const superior = voz.padre_id ? voces.find((v) => v.id === voz.padre_id) : null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: fuenteTitulo, fontSize: 24, fontWeight: '600', color: color.texto }}>{voz.nombre}</Text>
      <TextoSuave chico>{[voz.codigo, voz.materia].filter(Boolean).join(' · ')}</TextoSuave>
      {voz.nota_alcance ? (
        <Text style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>{voz.nota_alcance}</Text>
      ) : null}
      {voz.sinonimos.length > 0 ? <TextoSuave>También: {voz.sinonimos.join(', ')}</TextoSuave> : null}
      {superior ? (
        <View style={[estilos.fila, { alignItems: 'center' }]}>
          <TextoSuave chico>Voz superior</TextoSuave>
          <ChipVoz voz={superior.nombre} vozId={superior.id} />
        </View>
      ) : null}
      {voz.relacionadas.length > 0 ? (
        <View style={{ gap: 6 }}>
          <TextoSuave chico>Voces relacionadas</TextoSuave>
          <View style={estilos.fila}>
            {voz.relacionadas.map((nombre) => {
              const rel = vozPorNombre(voces, nombre);
              return <ChipVoz key={nombre} voz={rel?.nombre ?? nombre} vozId={rel?.id} />;
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function TarjetaFuente({ f }: { f: FuenteDeVoz }) {
  return (
    <Tarjeta onPress={() => (f.enlace ? void Linking.openURL(f.enlace) : router.push(f.destino))}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <InsigniaTipo tipo={f.tipo} chica />
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: color.texto }}>{f.titulo}</Text>
      </View>
      <TextoSuave chico>{[f.organo, f.fecha && formatoCorto(f.fecha)].filter(Boolean).join(' · ')}</TextoSuave>
      {f.regla ? (
        <Text numberOfLines={3} style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
          {f.regla}
        </Text>
      ) : null}
      {f.sugerida ? (
        <View style={{ flexDirection: 'row' }}>
          <Etiqueta texto="Voz sugerida, sin revisar" />
        </View>
      ) : null}
      {f.otrasVoces.length > 0 ? (
        <View style={estilos.fila}>
          {f.otrasVoces.slice(0, 4).map((v) => (
            <ChipVoz key={v.id} voz={v.nombre} vozId={v.id} sugerida={v.sugerida} />
          ))}
          {f.otrasVoces.length > 4 ? <TextoSuave chico>y {f.otrasVoces.length - 4} más</TextoSuave> : null}
        </View>
      ) : null}
    </Tarjeta>
  );
}
