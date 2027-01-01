// Los escritos del caso, en «Actuar»: arriba los vigentes, con lo que reclama
// cada uno y la hora; los que reemplazó uno más nuevo quedan aparte y en gris.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { BotonSuave } from '@/components/secciones';
import { color } from '@/components/tema';
import { estilos, useEscritorio } from '@/components/ui';
import { fechaDeInstante, formatoCorto } from '@/lib/fechas';
import { enMinuscula } from '@/lib/guia-del-paso';
import { escritosALaVista, reclamosDe } from '@/lib/reclamos';
import { buscarRedaccion } from '@/lib/redaccion';
import type { EscritoProblema } from '@/lib/tipos';

import { Caja } from './piezas';

const hora = (instante: string) => new Date(instante).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });

function nombreDe(e: EscritoProblema): string {
  const reclamos = reclamosDe(e);
  return reclamos.length ? `${buscarRedaccion(e.tipo)?.titulo ?? 'Escrito'}: ${reclamos.map(enMinuscula).join(', ')}` : e.titulo;
}

export function Borradores({ escritos, elegido, onElegir }: { /** Del más nuevo al más viejo. */ escritos: EscritoProblema[]; elegido: string | null; onElegir: (id: string) => void }) {
  const ancha = useEscritorio();
  const [abiertos, setAbiertos] = useState(false);
  if (escritos.length < 2) return null;
  const vigentes = escritosALaVista(escritos, null);
  const viejos = escritos.filter((e) => !vigentes.includes(e));
  // Si se está mirando uno anterior, no puede quedar escondido.
  const verViejos = abiertos || viejos.some((e) => e.id === elegido);

  const tarjeta = (e: EscritoProblema, viejo: boolean) => {
    const activo = e.id === elegido;
    const estado = e.presentado_el ? `Presentado el ${formatoCorto(e.presentado_el)}` : viejo ? 'Reemplazado' : 'Vigente';
    return (
      <Pressable
        key={e.id}
        accessibilityRole="tab"
        aria-selected={activo}
        onPress={() => onElegir(e.id)}
        style={[estilos.opcion, viejo && { backgroundColor: color.neutroSuave, borderColor: color.borde }, activo && estilos.opcionActiva, { flexGrow: 1, flexBasis: ancha ? 300 : '100%', maxWidth: '100%', alignItems: 'flex-start', gap: 2, paddingVertical: 10 }]}>
        <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: viejo ? '400' : '700', color: activo ? color.primario : viejo ? color.textoSuave : color.texto }}>{nombreDe(e)}</Text>
        <Text style={{ fontSize: 13, lineHeight: 18, color: color.textoSuave }}>
          {estado}
          {e.presentado_el ? '' : ` · ${formatoCorto(fechaDeInstante(e.created_at))}, ${hora(e.created_at)}`}
          {activo ? ' · Lo estás viendo' : ''}
        </Text>
      </Pressable>
    );
  };
  const grupo = (lista: EscritoProblema[], viejo: boolean) => (
    <View accessibilityRole="tablist" accessibilityLabel={viejo ? 'Escritos anteriores' : 'Escritos vigentes'} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {lista.map((e) => tarjeta(e, viejo))}
    </View>
  );
  return (
    <Caja titulo={vigentes.length === 1 ? 'El escrito vigente' : `Los ${vigentes.length} escritos vigentes`}>
      {grupo(vigentes, false)}
      {viejos.length > 0 ? (
        <BotonSuave texto={verViejos ? 'Ocultar los anteriores' : viejos.length === 1 ? 'Ver 1 anterior, ya reemplazado' : `Ver ${viejos.length} anteriores, ya reemplazados`} onPress={() => setAbiertos(!verViejos)} />
      ) : null}
      {verViejos && viejos.length > 0 ? grupo(viejos, true) : null}
    </Caja>
  );
}
