import { Text, View } from 'react-native';

import { Icono, type NombreIcono } from '@/components/Icono';
import { color, colorVia } from '@/components/tema';
import type { ItemBiblioteca } from '@/lib/biblioteca';
import { NOMBRE_CORTO } from '@/lib/gruposNormas';
import { seccionDe, type Seccion } from '@/lib/ordenBiblioteca';
import { usadaEn } from '@/lib/usosBiblioteca';

const TONOS = {
  jurisdiccion: { fondo: colorVia.judicial.fondo, tinta: colorVia.judicial.tinta },
  tipo: { fondo: color.neutroSuave, tinta: color.neutroTexto },
  ok: { fondo: color.okSuave, tinta: color.ok },
  aviso: { fondo: color.urgenteSuave, tinta: color.urgente },
  uso: { fondo: colorVia.administrativo.fondo, tinta: colorVia.administrativo.tinta },
};

/** Etiqueta chica en mayúsculas, con un color para cada cosa que dice. */
export function Insignia({ texto, tono, icono }: { texto: string; tono: keyof typeof TONOS; icono?: NombreIcono }) {
  const { fondo, tinta } = TONOS[tono];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: fondo }}>
      {icono ? <Icono nombre={icono} tam={12} tinta={tinta} /> : null}
      <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: 11, lineHeight: 15, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3, color: tinta }}>
        {texto}
      </Text>
    </View>
  );
}

const EN_SINGULAR: Partial<Record<Seccion, string>> = {
  constituciones: 'Constitución',
  codigos: 'Código',
  leyes: 'Ley',
  decretos: 'Decreto',
  fallos: 'Fallo',
  dictamenes: 'Dictamen',
  plenarias: 'Resolución plenaria',
  doctrina: 'Doctrina',
  citadas: 'Norma citada',
};

/**
 * De dónde es, qué es, si está cotejada y en cuántos casos se usa.
 * `cotejada` va sin valor cuando no hay nada que decir: marcar «Sin cotejar»
 * en miles de fuentes que nadie usó taparía las que sí hay que revisar.
 */
export function InsigniasDeFuente({
  f,
  cotejada,
  casos = 0,
}: {
  f: Pick<ItemBiblioteca, 'id' | 'tipo' | 'titulo' | 'categoria' | 'lugar'>;
  cotejada?: boolean;
  casos?: number;
}) {
  const lugar = f.lugar === 'nacion' ? 'Nación' : f.lugar === 'internacional' ? 'Internacional' : f.lugar && NOMBRE_CORTO[f.lugar];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
      {lugar ? <Insignia texto={lugar} tono="jurisdiccion" /> : null}
      <Insignia texto={EN_SINGULAR[seccionDe(f)] ?? f.categoria} tono="tipo" />
      {cotejada === undefined ? null : cotejada ? (
        <Insignia texto="Cotejada" tono="ok" icono="hecho" />
      ) : (
        <Insignia texto="Sin cotejar" tono="aviso" icono="alerta" />
      )}
      {casos > 0 ? (
        <View style={{ marginLeft: 'auto', maxWidth: '100%' }}>
          <Insignia texto={usadaEn(casos)} tono="uso" />
        </View>
      ) : null}
    </View>
  );
}
