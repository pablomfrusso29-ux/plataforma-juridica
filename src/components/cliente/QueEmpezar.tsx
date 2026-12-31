// «¿Qué vas a empezar?»: lo que mandó el cliente por WhatsApp, un caso o un
// contrato. En la computadora es un cuadro; en el celular sube desde abajo.
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icono, type NombreIcono } from '@/components/Icono';
import { color, colorVia, radio } from '@/components/tema';
import { Aviso, Boton, Etiqueta, useEscritorio } from '@/components/ui';
import { empezarCaso } from '@/lib/empezar-caso';

export function QueEmpezar({ clienteId, onCerrar }: { clienteId: string; onCerrar: () => void }) {
  const ancha = useEscritorio();
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal transparent animationType={ancha ? 'fade' : 'slide'} visible onRequestClose={onCerrar}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: ancha ? 'center' : 'flex-end', padding: ancha ? 16 : 0, paddingTop: 40, backgroundColor: 'rgba(15, 23, 42, 0.65)' }}>
        {/* Tocar afuera cierra; el lector de pantalla usa el botón. */}
        <Pressable accessible={false} aria-hidden tabIndex={-1} onPress={onCerrar} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
        <View
          role="dialog"
          aria-modal
          aria-label="¿Qué vas a empezar?"
          style={{ width: '100%', maxWidth: ancha ? 560 : undefined, maxHeight: '100%', overflow: 'hidden', backgroundColor: color.superficie, borderTopLeftRadius: 16, borderTopRightRadius: 16, ...(ancha && { borderRadius: 16 }) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.borde }}>
            <Text accessibilityRole="header" style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>
              ¿Qué vas a empezar?
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onCerrar} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icono nombre="cerrar" tam={22} />
            </Pressable>
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20, paddingBottom: 20 + (ancha ? 0 : bottom) }}>
            <OpcionesParaEmpezar clienteId={clienteId} onElegir={onCerrar} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function OpcionesParaEmpezar({ clienteId, onElegir, reemplazar }: { clienteId: string; onElegir?: () => void; /** Al volver no se pasa de nuevo por acá. */ reemplazar?: boolean }) {
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cargar = (para?: 'contrato') => {
    onElegir?.();
    const destino = { pathname: '/clientes/[clienteId]/lo-que-mando', params: { clienteId, ...(para && { para }) } } as const;
    if (reemplazar) router.replace(destino);
    else router.push(destino);
  };
  async function unCaso() {
    setAbriendo(true);
    setError(null);
    try {
      await empezarCaso(clienteId, null, reemplazar);
      onElegir?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setAbriendo(false);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 10, padding: 16, borderRadius: radio.medio, borderWidth: 1, borderColor: color.okBorde, backgroundColor: color.okFondo }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icono nombre="whatsapp" tam={20} tinta={color.okFuerte} />
          <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>¿Te mandó algo por WhatsApp?</Text>
        </View>
        <Text style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave }}>Un audio, una foto o un PDF. La app lo lee, te dice qué pide y seguís desde ahí.</Text>
        <Boton titulo="Cargar lo que te mandó" icono="adjunto" onPress={() => cargar()} />
      </View>
      <Text style={{ fontSize: 14, fontWeight: '600', color: color.textoSuave, marginTop: 4 }}>O elegí vos</Text>
      <Opcion icono="carpeta" titulo={abriendo ? 'Abriendo…' : 'Un caso'} detalle="Un problema para resolver. Empieza por la entrevista." deshabilitada={abriendo} onPress={unCaso} />
      <Opcion icono="contratos" contrato titulo="Revisar un contrato" detalle="Ves cada cláusula con su riesgo y qué proponer." deshabilitada={abriendo} onPress={() => cargar('contrato')} />
      <Opcion icono="contratos" contrato titulo="Hacer un contrato" detalle="Todavía no está disponible." pronto />
      {error ? <Aviso texto={error} /> : null}
    </View>
  );
}

function Opcion({ icono, titulo, detalle, contrato, pronto, deshabilitada, onPress }: { icono: NombreIcono; titulo: string; detalle: string; contrato?: boolean; pronto?: boolean; deshabilitada?: boolean; onPress?: () => void }) {
  const t = contrato ? colorVia.contratos : { fondo: color.primarioSuave, tinta: color.primario };
  const inactiva = pronto || deshabilitada;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactiva }}
      disabled={inactiva}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: radio.medio,
        borderWidth: 1,
        borderColor: pronto ? color.borde : color.bordeFuerte,
        backgroundColor: pronto ? color.superficieSuave : pressed ? color.primarioSuave : color.superficie,
      })}>
      <View style={{ width: 40, height: 40, borderRadius: radio.chico, alignItems: 'center', justifyContent: 'center', backgroundColor: pronto ? color.neutroSuave : t.fondo }}>
        <Icono nombre={icono} tam={21} tinta={pronto ? color.textoAyuda : t.tinta} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: pronto ? color.textoSuave : color.texto }}>{titulo}</Text>
        <Text style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave }}>{detalle}</Text>
      </View>
      {pronto ? <Etiqueta texto="Pronto" /> : <Icono nombre="cerrado" tam={18} tinta={color.textoAyuda} />}
    </Pressable>
  );
}
