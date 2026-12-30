// Los cuatro números de arriba. Cada uno lleva a la lista de lo que cuenta.
import { Pressable, Text, useWindowDimensions, View, type DimensionValue } from 'react-native';

import { montos } from '@/components/Honorarios';
import { Icono, type NombreIcono } from '@/components/Icono';
import { color, radio, rotuloChico, sombra } from '@/components/tema';
import type { Cartera } from '@/lib/asuntos';

type Destino = 'abonados' | 'abiertos' | 'debe' | 'documentos';

const n = (x: number) => x.toLocaleString('es-AR');

export function Numeros({
  c,
  conHonorarios,
  importes,
  onIr,
}: {
  c: Cartera;
  /** Falso mientras no se sabe cómo paga cada cliente: un cero sería mentira. */
  conHonorarios: boolean;
  /** Si los importes están a la vista. */
  importes: boolean;
  onIr: (d: Destino) => void;
}) {
  const { width } = useWindowDimensions();
  // En el celular van de a dos: uno debajo del otro ocupan toda la pantalla y tapan la lista.
  const celular = width < 600;
  const base: DimensionValue = width >= 1024 ? '23%' : celular ? '45%' : '48%';
  const deben = c.abonados - c.abonadosAlDia;
  const otras = c.porVia.extrajudicial + c.porVia.administrativo;
  const tarjetas: { id: Destino; icono: NombreIcono; fondo: string; tinta: string; rotulo: string; valor: string; detalle: string; tono?: string; tonoValor?: string }[] = [
    {
      id: 'abonados',
      icono: 'administrativo',
      fondo: color.primarioSuave,
      tinta: color.primarioVivo,
      rotulo: 'Abonos mensuales',
      valor: conHonorarios ? n(c.abonados) : '–',
      detalle: !conHonorarios ? 'Sin datos' : !c.abonados ? 'Ningún cliente con abono' : `${n(c.abonadosAlDia)} al día${deben ? ` · ${n(deben)} con saldo` : ''}`,
      tono: conHonorarios && c.abonados > 0 && !deben ? color.ok : undefined,
    },
    {
      id: 'abiertos',
      icono: 'carpeta',
      fondo: color.primarioSuave,
      tinta: color.primarioVivo,
      rotulo: 'Asuntos en curso',
      valor: n(c.abiertos),
      detalle: [`${n(c.porVia.judicial)} ${c.porVia.judicial === 1 ? 'judicial' : 'judiciales'}`, `${n(otras)} ${celular ? 'más' : 'extrajud. o admin.'}`, c.porVia.sin_via > 0 && `${n(c.porVia.sin_via)} sin definir`].filter(Boolean).join(' · '),
    },
    {
      id: 'debe',
      icono: 'honorarios',
      fondo: '#FFFBEB',
      tinta: color.urgenteFuerte,
      rotulo: celular ? 'Saldo a cobrar' : 'Saldo pendiente de cobro',
      valor: !conHonorarios ? '–' : importes ? montos(c.saldo) : c.conSaldo ? '$ ••••' : '$ 0',
      detalle: !conHonorarios ? 'Sin datos' : c.conSaldo === 1 ? '1 cliente con saldo' : `${n(c.conSaldo)} clientes con saldo`,
      tonoValor: c.conSaldo ? color.urgente : undefined,
    },
    {
      id: 'documentos',
      icono: 'documento',
      fondo: color.okFondo,
      tinta: color.okFuerte,
      rotulo: 'Faltan documentos',
      valor: c.sinDocumentos === 1 ? '1 asunto' : `${n(c.sinDocumentos)} asuntos`,
      detalle: 'Por conseguir',
    },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: celular ? 8 : 12 }}>
      {tarjetas.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="button"
          accessibilityHint="Muestra la lista"
          onPress={() => onIr(t.id)}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: base,
            minWidth: 0,
            flexDirection: 'row',
            alignItems: celular ? 'flex-start' : 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingHorizontal: celular ? 12 : 16,
            paddingVertical: celular ? 10 : 14,
            borderRadius: radio.medio,
            borderWidth: 1,
            borderColor: hovered ? color.primarioBorde : color.borde,
            backgroundColor: pressed ? color.primarioSuave : color.superficie,
            ...sombra,
          })}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={rotuloChico}>{t.rotulo}</Text>
            <Text style={{ fontSize: 20, lineHeight: 27, fontWeight: '700', color: t.tonoValor ?? color.texto }}>{t.valor}</Text>
            <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: t.tono ? '600' : '400', color: t.tono ?? color.textoSuave }}>{t.detalle}</Text>
          </View>
          {celular ? null : (
            <View style={{ width: 40, height: 40, borderRadius: radio.chico, alignItems: 'center', justifyContent: 'center', backgroundColor: t.fondo }}>
              <Icono nombre={t.icono} tam={20} tinta={t.tinta} />
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}
