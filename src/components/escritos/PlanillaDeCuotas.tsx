// La planilla de cuotas impagas: un mes por renglón, con el saldo y la suma a la vista.
import { Pressable, Text, TextInput, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { color, radio, toque } from '@/components/tema';
import { Boton, TextoSuave } from '@/components/ui';
import { escribirMonto } from '@/lib/escritos/bloques';
import { escribirFilas, filaSiguiente, leerCuota, leerFilas, liquidar, type FilaCuota } from '@/lib/escritos/liquidacion';

const VACIA: FilaCuota = { mes: '', cuota: '', pagado: '' };
const COLUMNAS = [
  { clave: 'mes', titulo: 'Mes', ejemplo: 'mm/aaaa', ancho: 1 },
  { clave: 'cuota', titulo: 'Cuota ($)', ejemplo: '', ancho: 1 },
  { clave: 'pagado', titulo: 'Pagado ($)', ejemplo: '0', ancho: 1 },
] as const;

export function PlanillaDeCuotas({ etiqueta, ayuda, valor, onCambio }: { etiqueta: string; ayuda?: string; valor: string; onCambio: (v: string) => void }) {
  const guardadas = leerFilas(valor);
  const filas = guardadas.length ? guardadas : [VACIA];
  const { capital } = liquidar(valor);
  const cambiar = (i: number, clave: keyof FilaCuota, t: string) => onCambio(escribirFilas(filas.map((f, j) => (j === i ? { ...f, [clave]: t } : f))));

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{etiqueta}</Text>
      {ayuda ? <TextoSuave chico>{ayuda}</TextoSuave> : null}
      <View style={{ flexDirection: 'row', gap: 6, paddingRight: toque }}>
        {COLUMNAS.map((c) => (
          <Text key={c.clave} style={{ flex: c.ancho, fontSize: 14, color: color.textoSuave }}>
            {c.titulo}
          </Text>
        ))}
      </View>
      {filas.map((f, i) => {
        const cuenta = leerCuota(f);
        return (
          <View key={i} style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {COLUMNAS.map((c) => (
                <TextInput
                  key={c.clave}
                  accessibilityLabel={`${c.titulo}, renglón ${i + 1}`}
                  value={f[c.clave]}
                  onChangeText={(t) => cambiar(i, c.clave, t)}
                  placeholder={c.ejemplo}
                  placeholderTextColor={color.textoAyuda}
                  keyboardType="numbers-and-punctuation"
                  style={{
                    flex: c.ancho,
                    minWidth: 0,
                    minHeight: toque,
                    paddingHorizontal: 8,
                    borderWidth: 1,
                    borderColor: color.bordeFuerte,
                    borderRadius: radio.chico,
                    fontSize: 16,
                    color: color.texto,
                    backgroundColor: color.superficie,
                  }}
                />
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Quitar el renglón ${i + 1}`}
                onPress={() => onCambio(escribirFilas(filas.filter((_, j) => j !== i)))}
                style={{ width: toque - 6, minHeight: toque, alignItems: 'center', justifyContent: 'center' }}>
                <Icono nombre="cerrar" tam={18} />
              </Pressable>
            </View>
            {cuenta ? <TextoSuave chico>Saldo: {escribirMonto(cuenta.saldo)}</TextoSuave> : null}
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <Boton titulo="Agregar mes" variante="secundario" chico onPress={() => onCambio(escribirFilas([...filas, filaSiguiente(filas)]))} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>Suman {escribirMonto(capital)}</Text>
      </View>
    </View>
  );
}
