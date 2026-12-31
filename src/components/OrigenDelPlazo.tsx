import { Linking, Pressable, Text, View } from 'react-native';

import { Recorrido } from '@/components/Recorrido';
import { color } from '@/components/tema';
import { Aviso, Etiqueta, Rotulo, Tarjeta, TextoSuave } from '@/components/ui';
import { formatoCorto } from '@/lib/fechas';
import { fechaLarga, NOMBRE_TIPO_DIAS, verboPlazo, type Fuente, type Regimen, type ReglaRegimen, type ResultadoPlazo } from '@/lib/plazos';

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Cuándo vence un plazo y de dónde sale: la norma de cada paso, los avisos y la cuenta día por día. */
export function OrigenDelPlazo({
  resultado: r,
  regimen,
  regla,
  fuente = regla?.fuente ?? null,
  norma,
}: {
  resultado: ResultadoPlazo;
  regimen: Regimen;
  /** Null si los días los puso el abogado. */
  regla: ReglaRegimen | null;
  /** La norma del plazo cuando no se sabe cuál de varias reglas iguales se usó. */
  fuente?: Fuente | null;
  /** La norma que escribió el abogado. */
  norma?: string | null;
}) {
  return (
    <>
      <Tarjeta urgente style={{ gap: 8 }}>
        <Rotulo>{verboPlazo(regla)} el</Rotulo>
        <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: color.urgente }}>{capital(fechaLarga(r.vencimiento))}</Text>
        {regla?.alCumplirse ? <TextoSuave>Desde el día hábil siguiente: {regla.alCumplirse}</TextoSuave> : null}
        {r.gracia && !regla?.obligado ? (
          <TextoSuave>
            Plazo de gracia: {fechaLarga(r.gracia.fecha)}, {r.gracia.detalle} ({r.gracia.fuente.norma}).
          </TextoSuave>
        ) : null}
      </Tarjeta>
      <Tarjeta style={{ gap: 10 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: color.texto }}>De dónde sale la fecha</Text>
        <LineaNorma texto={`Se cuenta desde el ${formatoCorto(r.notificacion)}${regla ? `: ${regla.desde}` : ''}`} />
        <LineaNorma texto={`${r.dias} ${NOMBRE_TIPO_DIAS[r.tipoDias]}`} fuente={fuente} normaLibre={norma || 'Sin norma cargada'} />
        <LineaNorma
          texto={
            r.tipoDias === 'corridos'
              ? 'Cómputo desde el día siguiente al de inicio, contando todos los días'
              : 'Cómputo desde el día siguiente al de inicio, sin días inhábiles'
          }
          fuente={r.tipoDias === 'corridos' && fuente ? fuente : regimen.computo}
        />
        {regla?.obligado ? null : <LineaNorma texto="Plazo de gracia" fuente={regimen.gracia} />}
        {regla?.nota ? <TextoSuave chico>{regla.nota}</TextoSuave> : null}
        <Recorrido resultado={r} />
      </Tarjeta>
      {r.avisos.map((a) => (
        <Aviso key={a} texto={a} />
      ))}
    </>
  );
}

function LineaNorma({ texto, fuente, normaLibre }: { texto: string; fuente?: Fuente | null; normaLibre?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{texto}</Text>
      {fuente ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(fuente.url)}>
            <Text style={{ fontSize: 14, color: color.primario, textDecorationLine: 'underline' }}>{fuente.norma}</Text>
          </Pressable>
          {fuente.oficial ? null : <Etiqueta texto="Copia no oficial: cotejar" tono="urgente" />}
        </View>
      ) : normaLibre ? (
        <Text style={{ fontSize: 14, color: color.textoSuave }}>{normaLibre}</Text>
      ) : null}
    </View>
  );
}
