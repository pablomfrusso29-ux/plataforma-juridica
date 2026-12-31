// La cuenta del cliente sin salir de la lista: qué se acordó, qué debe y
// registrar un cobro. El detalle completo sigue en «Honorarios y tiempo».
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { FormCobro, montos } from '@/components/Honorarios';
import { Icono } from '@/components/Icono';
import { color } from '@/components/tema';
import { Aviso, Boton, Cargando } from '@/components/ui';
import { honorariosDeCliente } from '@/lib/datos';
import { formatoCorto, hoyISO } from '@/lib/fechas';
import { describirAcuerdo, formatoMonto, mesDe, nombreMes, resumenDelMes, vigenteEnMes } from '@/lib/honorarios';
import { mensajeDeSaldo } from '@/lib/recibos';
import { useCarga } from '@/lib/useCarga';

import { MensajeDePago } from './MensajeDePago';
import { ReciboDeCobro } from './ReciboDeCobro';

type Quien = { id: string; nombre: string; documento: string | null; telefono: string | null };

export function CuentaCorriente({ cliente, onCerrar, onCobro }: { cliente: Quien; onCerrar: () => void; onCobro: () => void }) {
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onCerrar}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: 'rgba(15, 23, 42, 0.65)' }}>
        {/* Tocar afuera cierra; el lector de pantalla usa el botón. */}
        <Pressable accessible={false} aria-hidden tabIndex={-1} onPress={onCerrar} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
        <View role="dialog" aria-modal aria-label={`Cuenta de ${cliente.nombre}`} style={{ width: '100%', maxWidth: 480, maxHeight: '100%', borderRadius: 16, overflow: 'hidden', backgroundColor: color.superficie }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 20, paddingRight: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.borde }}>
            <Icono nombre="honorarios" tam={20} tinta={color.primario} />
            <Text accessibilityRole="header" style={{ flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.texto }}>
              Cuenta corriente
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onCerrar} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icono nombre="cerrar" tam={22} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20, gap: 14 }}>
            <Cuenta cliente={cliente} onCobro={onCobro} />
            <Boton
              titulo="Ver honorarios y tiempo"
              variante="secundario"
              onPress={() => {
                onCerrar();
                router.push({ pathname: '/clientes/[clienteId]/honorarios', params: { clienteId: cliente.id } });
              }}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Cuenta({ cliente, onCobro }: { cliente: Quien; onCobro: () => void }) {
  const { datos, error, recargar } = useCarga(() => honorariosDeCliente(cliente.id), cliente.id);
  const [recordando, setRecordando] = useState(false);
  if (error) return <Aviso texto={`No se pudo cargar la cuenta: ${error}`} />;
  if (!datos) return <Cargando />;

  const mes = mesDe(hoyISO());
  const r = resumenDelMes({ mes, ...datos });
  const vigentes = datos.acuerdos.filter((a) => vigenteEnMes(a, mes));
  const ultimo = [...datos.cobros].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const debe = Object.fromEntries(Object.entries(r.saldo).filter(([, n]) => n > 0));
  const hayDeuda = Object.keys(debe).length > 0;
  const recordatorio = mensajeDeSaldo(debe);
  return (
    <>
      <View style={{ gap: 8, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: color.borde, backgroundColor: color.superficieSuave }}>
        <Dato rotulo="Cliente" valor={cliente.nombre} />
        <Dato rotulo="Acuerdo" valor={vigentes.length ? vigentes.map(describirAcuerdo).join('\n') : 'Sin acuerdo cargado'} />
        <Dato rotulo={`Cobrado en ${nombreMes(mes).split(' ')[0]}`} valor={montos(r.cobrado)} />
        <Dato rotulo="Saldo pendiente" valor={hayDeuda ? montos(debe) : montos({})} tinta={hayDeuda ? color.peligro : color.ok} />
        <Dato rotulo="Último cobro" valor={ultimo ? [formatoMonto(ultimo.monto, ultimo.moneda), formatoCorto(ultimo.fecha), ultimo.medio].filter(Boolean).join(' · ') : 'Ninguno'} />
      </View>
      {r.alertas.map((a) => (
        <Aviso key={a} texto={a} />
      ))}
      {ultimo && !recordando ? <ReciboDeCobro key={ultimo.id} cobro={ultimo} cliente={cliente} /> : null}
      {recordatorio && recordando ? <MensajeDePago cliente={cliente} inicial={recordatorio} onCerrar={() => setRecordando(false)} /> : null}
      {recordatorio && !recordando ? <Boton titulo="Recordarle el saldo" icono="whatsapp" variante="exito" onPress={() => setRecordando(true)} /> : null}
      <FormCobro
        boton
        clienteId={cliente.id}
        acuerdos={datos.acuerdos}
        onGuardado={() => {
          recargar();
          onCobro();
        }}
      />
    </>
  );
}

function Dato({ rotulo, valor, tinta = color.texto }: { rotulo: string; valor: string; tinta?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Text style={{ width: 130, fontSize: 13, lineHeight: 19, color: color.textoSuave }}>{rotulo}</Text>
      <Text selectable style={{ flex: 1, fontSize: 13, lineHeight: 19, fontWeight: '700', color: tinta }}>
        {valor}
      </Text>
    </View>
  );
}
